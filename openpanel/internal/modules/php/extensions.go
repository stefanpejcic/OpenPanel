package php

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"time"

	"github.com/google/uuid"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/handover"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/webserver"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// extensions catalog from docker-php-extension-installer, cached 24h

const (
	extensionsTableFile = "/etc/openpanel/php/extensions_table.json"
	extensionsTableURL  = "https://raw.githubusercontent.com/mlocati/docker-php-extension-installer/master/README.md"
	extensionsTableTTL  = 24 * time.Hour
)

var extensionsTableHeaderVersionRE = regexp.MustCompile(`PHP\s+([\d.]+)`)
var extensionsTableNameFooterRE = regexp.MustCompile(`\[.*$`)

func splitMarkdownTableRow(line string) []string {
	trimmed := strings.Trim(strings.TrimSpace(line), "|")
	parts := strings.Split(trimmed, "|")
	for i := range parts {
		parts[i] = strings.TrimSpace(parts[i])
	}
	return parts
}

// parseExtensionsTable parses the extension-installer README's markdown support table into {extension_name: {"8.3": true, ...}}
func parseExtensionsTable(body string) map[string]map[string]bool {
	lines := strings.Split(body, "\n")
	headerIdx := -1
	for i, line := range lines {
		if strings.HasPrefix(strings.TrimSpace(line), "| Extension |") && strings.Contains(line, "PHP") {
			headerIdx = i
			break
		}
	}
	if headerIdx == -1 {
		return nil
	}

	headerCells := splitMarkdownTableRow(lines[headerIdx])
	versions := make([]string, len(headerCells))
	for i := 1; i < len(headerCells); i++ {
		if m := extensionsTableHeaderVersionRE.FindStringSubmatch(headerCells[i]); m != nil {
			versions[i] = m[1]
		}
	}

	table := map[string]map[string]bool{}
	for i := headerIdx + 2; i < len(lines); i++ {
		if !strings.HasPrefix(strings.TrimSpace(lines[i]), "|") {
			break
		}
		cells := splitMarkdownTableRow(lines[i])
		if len(cells) != len(headerCells) {
			continue
		}
		name := strings.TrimSpace(extensionsTableNameFooterRE.ReplaceAllString(cells[0], ""))
		if name == "" {
			continue
		}
		perVersion := map[string]bool{}
		for idx := 1; idx < len(cells); idx++ {
			if versions[idx] == "" {
				continue
			}
			perVersion[versions[idx]] = strings.Contains(cells[idx], "&check;")
		}
		table[name] = perVersion
	}
	return table
}

func readExtensionsTableCache() (map[string]map[string]bool, bool) {
	content, err := tenantfs.ReadFile(extensionsTableFile)
	if err != nil {
		return nil, false
	}
	var data map[string]map[string]bool
	if json.Unmarshal(content, &data) != nil {
		return nil, false
	}
	return data, true
}

func fetchAvailableExtensionsTable(ctx context.Context) map[string]map[string]bool {
	if info, err := tenantfs.Stat(extensionsTableFile); err == nil && time.Since(info.ModTime()) < extensionsTableTTL {
		if data, ok := readExtensionsTableCache(); ok {
			return data
		}
	}

	table := func() map[string]map[string]bool {
		client := &http.Client{Timeout: 5 * time.Second}
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, extensionsTableURL, nil)
		if err != nil {
			return nil
		}
		resp, err := client.Do(req)
		if err != nil {
			return nil
		}
		defer resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			return nil
		}
		body, err := io.ReadAll(resp.Body)
		if err != nil {
			return nil
		}
		return parseExtensionsTable(string(body))
	}()

	if table == nil {
		if data, ok := readExtensionsTableCache(); ok {
			return data
		}
		return map[string]map[string]bool{}
	}

	_ = tenantfs.MkdirAll(filepath.Dir(extensionsTableFile), 0o755)
	if b, err := json.Marshal(table); err == nil {
		_ = tenantfs.WriteFile(extensionsTableFile, b, 0o644)
	}
	return table
}

func extensionsSupportedForVersion(ctx context.Context, version string) []string {
	table := fetchAvailableExtensionsTable(ctx)
	var names []string
	for name, versions := range table {
		if versions[version] {
			names = append(names, name)
		}
	}
	sort.Strings(names)
	return names
}

// inspecting and toggling extensions inside the container

const confDPath = "/usr/local/etc/php/conf.d"

var extConfNameRE = regexp.MustCompile(`(?i)docker-php-ext-([a-z0-9_]+)`)

// ensurePHPServiceRunning starts the PHP service if needed, checking success via exit code plus a live IsServiceRunning recheck rather than sniffing command output, since a successful `up -d` prints no reliable marker word
func ensurePHPServiceRunning(ctx context.Context, userContext, service string) (ok bool, errMessage string) {
	if docker.IsServiceRunning(ctx, userContext, service) {
		return true, ""
	}
	result := docker.StartOrStopContainer(ctx, userContext, service, "activate", "run")
	if !result.Success || !docker.IsServiceRunning(ctx, userContext, service) {
		return false, result.Message
	}
	return true, ""
}

// getActiveAndDisabledExtensions inspects the running PHP container to determine which extensions are active (loaded by `php -m`) versus disabled (conf.d file renamed to *.disabled)
func getActiveAndDisabledExtensions(ctx context.Context, userContext, service string) (active, disabled map[string]bool) {
	// one exec for both lists, each one costs a new process in the container
	argv := podmanmanager.PodmanArgv(userContext, "exec", service, "sh", "-c", extensionsScript)
	out, _ := runShort(ctx, userContext, argv)
	mods, confs, _ := strings.Cut(out, imageExtensionsMark)
	return parseModules(mods), parseDisabled(confs)
}

func parseModules(out string) map[string]bool {
	active := map[string]bool{}
	for _, line := range strings.Split(out, "\n") {
		line = strings.TrimSpace(line)
		if line != "" && !strings.HasPrefix(line, "[") {
			active[strings.ToLower(line)] = true
		}
	}
	return active
}

func parseDisabled(out string) map[string]bool {
	disabled := map[string]bool{}
	for _, fname := range strings.Split(out, "\n") {
		if fname = strings.TrimSpace(fname); strings.HasSuffix(fname, ".disabled") {
			disabled[confFileExtension(fname)] = true
		}
	}
	return disabled
}

const imageExtensionsMark = "@@conf.d@@"

// extensionsScript lists the loaded extensions, then the files that turn them on or off
const extensionsScript = "php -m; echo '" + imageExtensionsMark + "'; ls -1 " + confDPath + "/ 2>/dev/null; true"

// imageExtensions reads the extensions of a PHP version that has no container from its image, that's what a start would give:
// installed and switched off extensions live in the container and go away with it. Starting the service only to list them waited
// for every other start of the account, over 30s during app installs. ok is false when there is a container or no local image
func imageExtensions(ctx context.Context, userContext, service string) (active, disabled map[string]bool, ok bool) {
	if docker.GetContainerStatus(ctx, userContext, service).State != "not_found" {
		return nil, nil, false
	}
	image := docker.ComposeImage(ctx, userContext, service)
	if image == "" {
		return nil, nil, false
	}
	cctx, cancel := context.WithTimeout(ctx, 20*time.Second)
	defer cancel()
	out, err := podmanmanager.Command(cctx, userContext, podmanmanager.PodmanArgv(userContext, "run", "--rm", "--pull=never", "--network=none",
		"--entrypoint", "sh", image, "-c", extensionsScript)).Output()
	if err != nil {
		return nil, nil, false
	}
	return parseImageExtensions(string(out))
}

func parseImageExtensions(out string) (active, disabled map[string]bool, ok bool) {
	mods, confs, found := strings.Cut(out, imageExtensionsMark)
	active = parseModules(mods)
	if !found || len(active) == 0 {
		return nil, nil, false
	}
	return active, parseDisabled(confs), true
}

func runShort(ctx context.Context, userContext string, argv []string) (string, error) {
	cctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	out, err := podmanmanager.Command(cctx, userContext, argv).Output()
	return string(out), err
}

func findExtensionConfFile(ctx context.Context, userContext, service, extension string, wantDisabled bool) string {
	suffix := ".ini"
	if wantDisabled {
		suffix = ".ini.disabled"
	}
	argv := podmanmanager.PodmanArgv(userContext, "exec", service, "sh", "-c", "ls -1 "+confDPath+"/ 2>/dev/null")
	out, _ := runShort(ctx, userContext, argv)
	for _, fname := range strings.Split(out, "\n") {
		if strings.HasSuffix(fname, suffix) && confFileExtension(fname) == strings.ToLower(extension) {
			return fname
		}
	}
	return ""
}

var confFilePriorityRE = regexp.MustCompile(`^\d+-`)

// confFileExtension is the extension a conf.d file loads, matching by substring used to pick pdo_mysql's file for pdo
func confFileExtension(fname string) string {
	base := strings.TrimSuffix(strings.TrimSuffix(fname, ".disabled"), ".ini")
	if m := extConfNameRE.FindStringSubmatch(base); m != nil {
		return strings.ToLower(m[1])
	}
	return strings.ToLower(confFilePriorityRE.ReplaceAllString(base, ""))
}

// toggleExtension enables or disables an extension by renaming its conf.d file to (or from) a .disabled suffix inside the PHP container
func toggleExtension(ctx context.Context, userContext, service, extension string, enable bool) (ok bool, errMessage string) {
	var src, dst string
	if enable {
		src = findExtensionConfFile(ctx, userContext, service, extension, true)
		if src == "" {
			return false, "Extension is not installed, or is already enabled."
		}
		dst = strings.TrimSuffix(src, ".disabled")
	} else {
		src = findExtensionConfFile(ctx, userContext, service, extension, false)
		if src == "" {
			return false, "Extension is not installed, or is already disabled."
		}
		dst = src + ".disabled"
	}

	cctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	argv := podmanmanager.PodmanArgv(userContext, "exec", service, "mv", confDPath+"/"+src, confDPath+"/"+dst)
	cmd := podmanmanager.Command(cctx, userContext, argv)
	var stderr strings.Builder
	cmd.Stderr = &stderr
	if err := cmd.Run(); err != nil {
		return false, strings.TrimSpace(stderr.String())
	}
	return true, ""
}

// signalPHPFPMReload sends USR2 to the php-fpm master so ini changes apply without recreating the container
func signalPHPFPMReload(ctx context.Context, userContext, service string) bool {
	script := `for d in /proc/[0-9]*; do case "$(tr '\0' ' ' < $d/cmdline 2>/dev/null)" in "php-fpm: master"*) kill -USR2 ${d#/proc/} && exit 0;; esac; done; exit 1`
	argv := podmanmanager.PodmanArgv(userContext, "exec", service, "sh", "-c", script)
	_, err := runShort(ctx, userContext, argv)
	return err == nil
}

// reloadPHPFPM reloads php-fpm, falls back to a restart if that fails
func reloadPHPFPM(ctx context.Context, userContext, service string) {
	if !signalPHPFPMReload(ctx, userContext, service) {
		docker.ComposeContainer(ctx, userContext, service, "restart")
	}
}

// ensureXZ installs xz in the php-fpm container if it's missing, phpaddmod unpacks the php source .tar.xz and the shinsenter images don't ship it
func ensureXZ(ctx context.Context, userContext, service string) {
	cctx, cancel := context.WithTimeout(ctx, 3*time.Minute)
	defer cancel()
	script := "command -v xz >/dev/null 2>&1 || { if command -v apt-get >/dev/null 2>&1; then apt-get update -qq && apt-get install -y -qq xz-utils; elif command -v apk >/dev/null 2>&1; then apk add --no-cache xz; fi; }"
	argv := podmanmanager.PodmanArgv(userContext, "exec", "--user", "root", service, "sh", "-c", script)
	_ = podmanmanager.Command(cctx, userContext, argv).Run()
}

// EnsureExtensionInstalled makes sure an extension is on before another installer needs it like OJS and ftp, active is a no-op, disabled gets enabled, missing runs phpaddmod, restarts block
func EnsureExtensionInstalled(ctx context.Context, userContext, service, extension string) error {
	webServer := webserver.GetEnvFileValue(userContext, "WEB_SERVER")
	if strings.Contains(strings.ToLower(webServer), "litespeed") {
		return ensureLitespeedExtensionInstalled(ctx, userContext, service, extension)
	}

	active, _ := getActiveAndDisabledExtensions(ctx, userContext, service)
	if active[strings.ToLower(extension)] {
		return nil
	}

	if disabledConf := findExtensionConfFile(ctx, userContext, service, extension, true); disabledConf != "" {
		if ok, errMsg := toggleExtension(ctx, userContext, service, extension, true); !ok {
			return fmt.Errorf("enabling PHP extension %q: %s", extension, errMsg)
		}
	} else {
		ensureXZ(ctx, userContext, service)
		installCtx, cancel := context.WithTimeout(ctx, 10*time.Minute)
		defer cancel()
		argv := podmanmanager.PodmanArgv(userContext, "exec", service, "phpaddmod", extension)
		cmd := podmanmanager.Command(installCtx, userContext, argv)
		var stderr strings.Builder
		cmd.Stderr = &stderr
		if err := cmd.Run(); err != nil {
			msg := strings.TrimSpace(stderr.String())
			if installCtx.Err() == context.DeadlineExceeded {
				msg = "installation timed out"
			} else if msg == "" {
				msg = err.Error()
			}
			return fmt.Errorf("installing PHP extension %q: %s", extension, msg)
		}
	}

	docker.ComposeContainer(ctx, userContext, service, "restart")
	const attempts = 15
	for i := 0; i < attempts; i++ {
		time.Sleep(2 * time.Second)
		if docker.IsServiceRunning(ctx, userContext, service) {
			return nil
		}
	}
	return fmt.Errorf("PHP-FPM service %q did not come back up after installing %q", service, extension)
}

// per version history of extensions the user installed at least once

const extensionsHistoryFilename = "installed.json"

func extensionsHistoryDir(userContext, version string) string {
	return "/home/" + userContext + "/php.extensions/" + version
}

func extensionsHistoryFile(userContext, version string) string {
	return filepath.Join(extensionsHistoryDir(userContext, version), extensionsHistoryFilename)
}

func loadExtensionsHistory(userContext, version string) []string {
	content, err := tenantfs.ReadFile(extensionsHistoryFile(userContext, version))
	if err != nil {
		return nil
	}
	var data struct {
		Extensions []string `json:"extensions"`
	}
	if json.Unmarshal(content, &data) != nil {
		return nil
	}
	seen := map[string]bool{}
	var names []string
	for _, n := range data.Extensions {
		l := strings.ToLower(n)
		if !seen[l] {
			seen[l] = true
			names = append(names, l)
		}
	}
	sort.Strings(names)
	return names
}

func saveExtensionsHistory(userContext, version string, names []string) []string {
	dir := extensionsHistoryDir(userContext, version)
	_ = tenantfs.MkdirAll(dir, 0o755)

	merged := map[string]bool{}
	for _, n := range loadExtensionsHistory(userContext, version) {
		merged[n] = true
	}
	for _, n := range names {
		n = strings.ToLower(strings.TrimSpace(n))
		if n != "" {
			merged[n] = true
		}
	}
	sortedNames := make([]string, 0, len(merged))
	for n := range merged {
		sortedNames = append(sortedNames, n)
	}
	sort.Strings(sortedNames)

	path := extensionsHistoryFile(userContext, version)
	tmp := path + ".tmp"
	if b, err := json.Marshal(map[string][]string{"extensions": sortedNames}); err == nil {
		if tenantfs.WriteFile(tmp, b, 0o644) == nil {
			_ = tenantfs.Rename(tmp, path)
		}
	}
	return sortedNames
}

func isInstallRunningInContainer(ctx context.Context, userContext, service string) bool {
	argv := podmanmanager.PodmanArgv(userContext, "exec", service, "sh", "-c",
		"ps aux | grep -E 'phpaddmod|install-php-extensions|apt-get install' | grep -v grep")
	out, _ := runShort(ctx, userContext, argv)
	return strings.TrimSpace(out) != ""
}

// background phpaddmod installs with saved state, same pattern as filemanager/wget.go

const installStateDir = "/tmp/php_extension_installs"

type installState struct {
	Status          string   `json:"status"`
	Message         string   `json:"message"`
	Extensions      []string `json:"extensions"`
	Version         string   `json:"version"`
	Context         string   `json:"context"`
	CurrentUsername string   `json:"current_username"`
	Service         string   `json:"service"`
	Logged          bool     `json:"logged"`
}

func installStateFilePath(installID string) (string, error) {
	if err := tenantfs.MkdirAll(installStateDir, 0o755); err != nil {
		return "", err
	}
	return filepath.Join(installStateDir, installID+".json"), nil
}

func saveInstallState(installID string, s installState) error {
	path, err := installStateFilePath(installID)
	if err != nil {
		return err
	}
	data, err := json.Marshal(s)
	if err != nil {
		return err
	}
	tmp := path + ".tmp"
	if err := tenantfs.WriteFile(tmp, data, 0o644); err != nil {
		return err
	}
	return tenantfs.Rename(tmp, path)
}

func loadInstallState(installID string) (installState, bool) {
	// ids are uuids we hand out, anything else never names a state file
	if _, err := uuid.Parse(installID); err != nil {
		return installState{}, false
	}
	path, err := installStateFilePath(installID)
	if err != nil {
		return installState{}, false
	}
	data, err := tenantfs.ReadFile(path)
	if err != nil {
		return installState{}, false
	}
	var s installState
	if json.Unmarshal(data, &s) != nil {
		return installState{}, false
	}
	return s, true
}

// runExtensionInstall runs the extension install in its own goroutine so it outlives the triggering request
func runExtensionInstall(installID string) {
	info, ok := loadInstallState(installID)
	if !ok {
		return
	}

	info.Status = "installing"
	info.Message = "Installing " + strings.Join(info.Extensions, ", ") + "..."
	_ = saveInstallState(installID, info)

	webServer := webserver.GetEnvFileValue(info.Context, "WEB_SERVER")
	var argv []string
	if strings.Contains(strings.ToLower(webServer), "litespeed") {
		argv = installLitespeedExtensionsArgv(info.Context, info.Service, info.Version, info.Extensions)
	} else {
		ensureXZ(context.Background(), info.Context, info.Service)
		argv = append(podmanmanager.PodmanArgv(info.Context, "exec", info.Service, "phpaddmod"), info.Extensions...)
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Minute)
	defer cancel()
	cmd := podmanmanager.Command(ctx, info.Context, argv)
	var stderr strings.Builder
	cmd.Stderr = &stderr
	runErr := cmd.Run()

	cur, _ := loadInstallState(installID)
	if runErr == nil {
		cur.Status = "restarting"
		cur.Message = "Extensions installed, restarting PHP-FPM to apply changes..."
		_ = saveInstallState(installID, cur)

		// php restarts first and synchronously so the webserver reload resolves the php container while it's up
		_ = podmanmanager.Command(ctx, info.Context, podmanmanager.PodmanArgv(info.Context, "restart", info.Service)).Run()
		if ws := strings.ToLower(strings.TrimSpace(webServer)); ws == "nginx" || ws == "openresty" {
			_ = webserver.ReloadWebserver(ctx, info.Context, ws)
		}
		saveExtensionsHistory(info.Context, info.Version, info.Extensions)

		cur.Status = "done"
		cur.Message = "Extensions installed: " + strings.Join(info.Extensions, ", ")
		_ = saveInstallState(installID, cur)
		return
	}

	msg := strings.TrimSpace(stderr.String())
	if ctx.Err() == context.DeadlineExceeded {
		msg = "Installation timed out."
	} else if msg == "" {
		msg = "Installation failed."
	}
	cur.Status = "error"
	cur.Message = msg
	_ = saveInstallState(installID, cur)
}

// routes

var extensionNameRE = regexp.MustCompile(`^[a-zA-Z0-9_-]+$`)

// ExtensionRow is one row of extensions.html's table.
type ExtensionRow struct {
	Name  string `json:"name"`
	State string `json:"state"` // "active" | "disabled" | "not_installed"
	// Managed extensions are mounted by OpenPanel itself and can't be installed or toggled from this page
	Managed bool `json:"managed,omitempty"`
}

// ioncubeExtension is mounted into the PHP containers by OpenPanel (compose volumes), never installed with phpaddmod
const ioncubeExtension = "ioncube_loader"

// ioncubeProvided reports whether the compose service for this PHP container mounts the ionCube loader
func ioncubeProvided(userContext, service string) bool {
	composeData, err := docker.LoadCompose(userContext)
	if err != nil {
		return false
	}
	services, _ := composeData["services"].(map[string]any)
	svc, _ := services[service].(map[string]any)
	vols, _ := svc["volumes"].([]any)
	for _, v := range vols {
		if str, ok := v.(string); ok && strings.Contains(str, "ioncube") {
			return true
		}
	}
	return false
}

// ioncubeLoaded looks for ionCube in `php -m`, where it's listed as "ionCube Loader"
func ioncubeLoaded(active map[string]bool) bool {
	return active["ioncube loader"] || active[ioncubeExtension]
}

// withIoncube marks the ionCube row as managed, and adds it when the catalog doesn't list it for this version
func withIoncube(rows []ExtensionRow, provided, loaded bool) []ExtensionRow {
	if !provided {
		return rows
	}
	state := "disabled"
	if loaded {
		state = "active"
	}
	for i := range rows {
		if strings.EqualFold(rows[i].Name, ioncubeExtension) {
			rows[i].State, rows[i].Managed = state, true
			return rows
		}
	}
	return append(rows, ExtensionRow{Name: ioncubeExtension, State: state, Managed: true})
}

// phpExtensionsService resolves which container PHP extension management for "version" acts on: "php-fpm-<version>" normally, or the single LiteSpeed/OpenLiteSpeed webserver container when that's this account's webserver
func phpExtensionsService(userContext, version string) (service string, isLitespeed bool) {
	webServer := webserver.GetEnvFileValue(userContext, "WEB_SERVER")
	if strings.Contains(strings.ToLower(webServer), "litespeed") {
		return webServer, true
	}
	return "php-fpm-" + version, false
}

// handlePHPExtensionsSelect renders the PHP-version picker for the extensions page
func handlePHPExtensionsSelect(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	_, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	installedVersions := FetchPHPVersions(ctx, a, userContext)
	renderPHPExtensionsSelectPage(a, w, r, installedVersions)
}

// handlePHPExtensions renders the extensions table for one PHP version and handles the enable/disable POST from it
func handlePHPExtensions(a *appctx.App, w http.ResponseWriter, r *http.Request, versionSeg string) {
	ctx := r.Context()
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	version := phpVersionFromSegment(versionSeg)
	if !usableVersion(ctx, a, userContext, version) {
		web.FlashRedirect(a, w, r, "error", "Invalid or unavailable PHP version.", "/php/extensions")
		return
	}
	service, isLitespeed := phpExtensionsService(userContext, version)
	if ok, errMsg := ensurePHPServiceRunning(ctx, userContext, service); !ok {
		web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "Failed to start PHP %(version)s: %(error)s", "version", version, "error", errMsg), "/php/extensions")
		return
	}

	if r.Method == http.MethodPost {
		_ = r.ParseForm()
		extension := strings.TrimSpace(r.Form.Get("extension"))
		enable := r.Form.Get("enable") == "1"

		if !extensionNameRE.MatchString(extension) {
			web.FlashRedirect(a, w, r, "error", "Invalid extension name.", "/php/php"+version+"/extensions")
			return
		}
		if strings.EqualFold(extension, ioncubeExtension) {
			web.FlashRedirect(a, w, r, "error", "ionCube Loader is provided by OpenPanel and can't be enabled or disabled here.", "/php/php"+version+"/extensions")
			return
		}

		var ok bool
		var errMsg string
		if isLitespeed {
			ok, errMsg = toggleLitespeedExtension(ctx, userContext, service, version, extension, enable)
		} else {
			ok, errMsg = toggleExtension(ctx, userContext, service, extension, enable)
		}
		if ok {
			if isLitespeed {
				docker.ComposeContainer(ctx, userContext, service, "restart")
			} else {
				reloadPHPFPM(ctx, userContext, service)
			}
			actionWord := "disabled"
			if enable {
				actionWord = "enabled"
			}
			ipAddress := reqip.ClientIP(r)
			_ = logger.RecordUserAction(a.Config, currentUsername, fmt.Sprintf("%s PHP extension %s for PHP %s", actionWord, extension, version), ipAddress)
			web.Flash(a, w, r, "success", web.Tr(a, r, "Extension %(extension)s %(action_word)s, PHP %(version)s reloaded to apply changes.", "extension", extension, "action_word", actionWord, "version", version))
		} else {
			web.Flash(a, w, r, "error", web.Tr(a, r, "Could not change extension %(extension)s: %(error)s", "extension", extension, "error", errMsg))
		}
		http.Redirect(w, r, "/php/php"+version+"/extensions", http.StatusFound)
		return
	}

	var extensions []ExtensionRow
	if isLitespeed {
		extensions = litespeedExtensionRows(ctx, userContext, service, version)
		for i := range extensions {
			if strings.EqualFold(extensions[i].Name, ioncubeExtension) {
				extensions[i].Managed = true
			}
		}
	} else {
		active, disabled := getActiveAndDisabledExtensions(ctx, userContext, service)
		supportedNames := extensionsSupportedForVersion(ctx, version)
		extensions = make([]ExtensionRow, 0, len(supportedNames))
		for _, name := range supportedNames {
			lname := strings.ToLower(name)
			state := "not_installed"
			if active[lname] {
				state = "active"
			} else if disabled[lname] {
				state = "disabled"
			}
			if lname == ioncubeExtension {
				continue
			}
			extensions = append(extensions, ExtensionRow{Name: name, State: state})
		}
		extensions = withIoncube(extensions, ioncubeProvided(userContext, service), ioncubeLoaded(active))
	}

	if r.URL.Query().Get("output") == "json" {
		web.WriteJSON(w, http.StatusOK, map[string]any{"extensions": extensions, "service": service})
		return
	}

	history := loadExtensionsHistory(userContext, version)
	currentNames := map[string]bool{}
	for _, e := range extensions {
		if e.State == "active" || e.State == "disabled" {
			currentNames[strings.ToLower(e.Name)] = true
		}
	}
	var recentlyRemoved []string
	for _, name := range history {
		if !currentNames[name] {
			recentlyRemoved = append(recentlyRemoved, name)
		}
	}
	sort.Strings(recentlyRemoved)

	renderPHPExtensionsPage(a, w, r, version, extensions, history, recentlyRemoved)
}

// handlePHPAvailableExtensions returns the full extensions catalog for one PHP version, flagging which are already installed
func handlePHPAvailableExtensions(a *appctx.App, w http.ResponseWriter, r *http.Request, versionSeg string) {
	ctx := r.Context()
	_, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	version := phpVersionFromSegment(versionSeg)
	if !usableVersion(ctx, a, userContext, version) {
		writeJSONError(w, http.StatusBadRequest, web.Tr(a, r, "Invalid or unavailable PHP version."))
		return
	}
	service, isLitespeed := phpExtensionsService(userContext, version)

	type availableExt struct {
		Name      string `json:"name"`
		Installed bool   `json:"installed"`
	}

	var extensions []availableExt
	var cachedUntil any
	if isLitespeed {
		supportedNames := litespeedExtensionsSupportedForVersion(ctx, userContext, service, version)
		installed := getLitespeedInstalledPackages(ctx, userContext, service, version)
		extensions = make([]availableExt, 0, len(supportedNames))
		for _, name := range supportedNames {
			if strings.EqualFold(name, ioncubeExtension) {
				continue
			}
			extensions = append(extensions, availableExt{Name: name, Installed: installed[strings.ToLower(name)]})
		}
	} else {
		active, disabled := getActiveAndDisabledExtensions(ctx, userContext, service)
		supportedNames := extensionsSupportedForVersion(ctx, version)
		extensions = make([]availableExt, 0, len(supportedNames))
		for _, name := range supportedNames {
			lname := strings.ToLower(name)
			if lname == ioncubeExtension {
				continue
			}
			extensions = append(extensions, availableExt{Name: name, Installed: active[lname] || disabled[lname]})
		}
		if info, statErr := tenantfs.Stat(extensionsTableFile); statErr == nil {
			cachedUntil = info.ModTime().Add(extensionsTableTTL).Unix()
		}
	}

	web.WriteJSON(w, http.StatusOK, map[string]any{"extensions": extensions, "service": service, "cached_until": cachedUntil})
}

// handlePHPExtensionsHistory gets or appends to the per-version install history of extensions this user has installed at least once
func handlePHPExtensionsHistory(a *appctx.App, w http.ResponseWriter, r *http.Request, versionSeg string) {
	_, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	version := phpVersionFromSegment(versionSeg)
	// the history lives under a folder named after the version
	if !usableVersion(r.Context(), a, userContext, version) {
		writeJSONError(w, http.StatusBadRequest, web.Tr(a, r, "Invalid or unavailable PHP version."))
		return
	}

	if r.Method == http.MethodPost {
		_ = r.ParseForm()
		raw := r.Form["extensions[]"]
		if len(raw) == 0 {
			raw = r.Form["extensions"]
		}
		var names []string
		for _, e := range raw {
			e = strings.TrimSpace(e)
			if extensionNameRE.MatchString(e) {
				names = append(names, e)
			}
		}
		if len(names) == 0 {
			writeJSONError(w, http.StatusBadRequest, web.Tr(a, r, "No valid extensions given."))
			return
		}
		web.WriteJSON(w, http.StatusOK, map[string]any{"extensions": saveExtensionsHistory(userContext, version, names)})
		return
	}

	web.WriteJSON(w, http.StatusOK, map[string]any{"extensions": loadExtensionsHistory(userContext, version)})
}

// handlePHPInstallExtensions queues an asynchronous install of one or more PHP extensions for a version, returning an install ID for polling
func handlePHPInstallExtensions(a *appctx.App, w http.ResponseWriter, r *http.Request, versionSeg string) {
	ctx := r.Context()
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	version := phpVersionFromSegment(versionSeg)
	if !usableVersion(ctx, a, userContext, version) {
		writeJSONError(w, http.StatusBadRequest, web.Tr(a, r, "Invalid or unavailable PHP version."))
		return
	}

	_ = r.ParseMultipartForm(1 << 20)
	raw := r.Form["extensions[]"]
	if len(raw) == 0 {
		raw = r.Form["extensions"]
	}
	var extensions []string
	for _, e := range raw {
		e = strings.TrimSpace(e)
		if extensionNameRE.MatchString(e) && !strings.EqualFold(e, ioncubeExtension) {
			extensions = append(extensions, e)
		}
	}
	if len(extensions) == 0 {
		writeJSONError(w, http.StatusBadRequest, web.Tr(a, r, "No valid extensions selected."))
		return
	}

	service, _ := phpExtensionsService(userContext, version)
	if ok, errMsg := ensurePHPServiceRunning(ctx, userContext, service); !ok {
		writeJSONError(w, http.StatusInternalServerError, web.Tr(a, r, "Failed to start PHP %(version)s: %(error)s", "version", version, "error", errMsg))
		return
	}

	installID := uuid.NewString()
	info := installState{
		Status: "queued", Message: "Install queued...", Extensions: extensions,
		Version: version, Context: userContext, CurrentUsername: currentUsername, Service: service,
	}
	if err := saveInstallState(installID, info); err != nil {
		writeJSONError(w, http.StatusInternalServerError, web.Tr(a, r, "Internal server error."))
		return
	}

	handover.Go(func() { runExtensionInstall(installID) })

	web.WriteJSON(w, http.StatusOK, map[string]any{"install_id": installID})
}

// handlePHPInstallExtensionsStatus reports the progress of a queued extension install, logging the user action once it completes
func handlePHPInstallExtensionsStatus(a *appctx.App, w http.ResponseWriter, r *http.Request, versionSeg string) {
	ctx := r.Context()
	_, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	version := phpVersionFromSegment(versionSeg)
	if !usableVersion(ctx, a, userContext, version) {
		writeJSONError(w, http.StatusBadRequest, web.Tr(a, r, "Invalid or unavailable PHP version."))
		return
	}
	service, _ := phpExtensionsService(userContext, version)
	installID := r.URL.Query().Get("install_id")

	containerBusy := isInstallRunningInContainer(ctx, userContext, service)
	info, ok := loadInstallState(installID)
	// another account's install is treated as unknown
	if ok && info.Context != userContext {
		ok = false
	}

	if ok {
		if info.Status == "done" && !info.Logged {
			ipAddress := reqip.ClientIP(r)
			_ = logger.RecordUserAction(a.Config, info.CurrentUsername, fmt.Sprintf("installed PHP extensions %s for PHP %s", strings.Join(info.Extensions, ", "), info.Version), ipAddress)
			info.Logged = true
			_ = saveInstallState(installID, info)
		}
		web.WriteJSON(w, http.StatusOK, map[string]any{
			"status": info.Status, "message": info.Message, "extensions": info.Extensions, "container_busy": containerBusy,
		})
		return
	}

	status := "idle"
	if containerBusy {
		status = "busy"
	}
	web.WriteJSON(w, http.StatusOK, map[string]any{"status": status, "container_busy": containerBusy})
}
