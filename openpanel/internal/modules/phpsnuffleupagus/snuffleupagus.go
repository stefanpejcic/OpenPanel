// Package phpsnuffleupagus lets a user turn the Snuffleupagus PHP extension on per php-fpm version, pick Log only or Block, keep their own rules and see what it caught; on/off and the mode live only in the user's docker-compose.yml mounts, see openpanel-configuration php/snuffleupagus/README.md
package phpsnuffleupagus

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/webserver"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
)

// Feature is the module and feature key
const Feature = "php_snuffleupagus"

// sharedDir is shipped by openpanel-configuration and mounted read-only into every php-fpm service that has it on
var sharedDir = "/etc/openpanel/php/snuffleupagus"

const (
	ModeBlock = "enforce"
	ModeLog   = "simulation"

	soInContainer    = "/usr/local/lib/php/extensions/snuffleupagus.so"
	iniInContainer   = "/usr/local/etc/php/conf.d/zz-snuffleupagus.ini"
	rulesInContainer = "/etc/snuffleupagus"
	userRulesFile    = "user.rules"
	checkRulesFile   = ".check.rules"
	maxRulesSize     = 64 << 10
)

var versionRE = regexp.MustCompile(`^\d+\.\d+$`)

// State is what the page and the API show for one PHP version
type State struct {
	Version   string `json:"version"`
	Supported bool   `json:"supported"`
	Enabled   bool   `json:"enabled"`
	Mode      string `json:"mode,omitempty"` // enforce or simulation
	Running   bool   `json:"running"`
	Loaded    bool   `json:"loaded"`  // php -m lists it, false right after a change until the container is recreated
	Broken    bool   `json:"broken"`  // user.rules has an error, the protection is off until it's fixed
	Pending   bool   `json:"pending"` // on in compose but not loaded in the running container
}

// Supported is a php-fpm version we ship a build for, 8.0 and up
func Supported(version string) bool {
	if !versionRE.MatchString(version) {
		return false
	}
	if major, _ := strconv.Atoi(strings.SplitN(version, ".", 2)[0]); major < 8 {
		return false
	}
	_, err := os.Stat(soPath(version))
	return err == nil
}

// Litespeed accounts run lsphp inside the webserver container, which this doesn't support
func Litespeed(userContext string) bool {
	return strings.Contains(strings.ToLower(webserver.GetEnvFileValue(userContext, "WEB_SERVER")), "litespeed")
}

func soPath(version string) string  { return sharedDir + "/snuffleupagus_lin_" + version + ".so" }
func service(version string) string { return "php-fpm-" + version }

// RulesDir is the user's own rules folder for one version, mounted as /etc/snuffleupagus
func RulesDir(userContext, version string) string {
	return "/home/" + userContext + "/snuffleupagus/" + version
}

func mounts(version, mode string) []string {
	return []string{
		soPath(version) + ":" + soInContainer + ":ro",
		sharedDir + ":" + sharedDir + ":ro",
		sharedDir + "/" + mode + ".ini:" + iniInContainer + ":ro",
		"./snuffleupagus/" + version + ":" + rulesInContainer + ":ro",
	}
}

func isOurMount(v any) bool {
	s, ok := v.(string)
	return ok && (strings.Contains(s, sharedDir) || strings.HasPrefix(s, "./snuffleupagus/"))
}

// modeFromVolumes reads on/off and the mode from a php-fpm service's volumes, the ini mounted into conf.d decides the mode
func modeFromVolumes(vols []any) (enabled bool, mode string) {
	for _, v := range vols {
		s, _ := v.(string)
		if !strings.Contains(s, ":"+iniInContainer) {
			continue
		}
		switch {
		case strings.Contains(s, "/"+ModeBlock+".ini:"):
			return true, ModeBlock
		case strings.Contains(s, "/"+ModeLog+".ini:"):
			return true, ModeLog
		}
	}
	return false, ""
}

// withMounts drops our mounts from vols and, if mode isn't empty, adds them back for that mode
func withMounts(vols []any, version, mode string) []any {
	out := make([]any, 0, len(vols)+4)
	for _, v := range vols {
		if !isOurMount(v) {
			out = append(out, v)
		}
	}
	if mode != "" {
		for _, m := range mounts(version, mode) {
			out = append(out, m)
		}
	}
	return out
}

func serviceVolumes(composeData map[string]any, version string) (svc map[string]any, vols []any, ok bool) {
	services, _ := composeData["services"].(map[string]any)
	svc, ok = services[service(version)].(map[string]any)
	if !ok {
		return nil, nil, false
	}
	vols, _ = svc["volumes"].([]any)
	return svc, vols, true
}

// ComposeState is on/off and the mode straight from docker-compose.yml, cheap enough for lists
func ComposeState(userContext, version string) (enabled bool, mode string) {
	composeData, err := docker.LoadCompose(userContext)
	if err != nil {
		return false, ""
	}
	_, vols, ok := serviceVolumes(composeData, version)
	if !ok {
		return false, ""
	}
	return modeFromVolumes(vols)
}

// EnabledVersions lists the php-fpm versions that have it on, read from docker-compose.yml only
func EnabledVersions(userContext string) []string {
	composeData, err := docker.LoadCompose(userContext)
	if err != nil {
		return nil
	}
	services, _ := composeData["services"].(map[string]any)
	var out []string
	for name, raw := range services {
		v, ok := strings.CutPrefix(name, "php-fpm-")
		svc, _ := raw.(map[string]any)
		if !ok || svc == nil {
			continue
		}
		vols, _ := svc["volumes"].([]any)
		if on, _ := modeFromVolumes(vols); on {
			out = append(out, v)
		}
	}
	sort.Strings(out)
	return out
}

// GetState adds what the running container says to the compose state
func GetState(ctx context.Context, userContext, version string) State {
	st := State{Version: version, Supported: Supported(version)}
	st.Enabled, st.Mode = ComposeState(userContext, version)
	st.Running = docker.IsServiceRunning(ctx, userContext, service(version))
	if !st.Enabled || !st.Running {
		return st
	}
	out := execOut(ctx, userContext, version, "sh", "-c",
		`php -m 2>/dev/null | grep -qix snuffleupagus && echo LOADED; php -r '' 2>&1 | grep -q 'protections are disabled' && echo BROKEN`)
	st.Loaded = strings.Contains(out, "LOADED")
	st.Broken = st.Loaded && strings.Contains(out, "BROKEN")
	st.Pending = !st.Loaded
	return st
}

// SetMode turns the protection off (mode "") or on in a mode, then recreates the service so the mounts apply
func SetMode(ctx context.Context, userContext, version, mode string) error {
	if mode != "" && mode != ModeBlock && mode != ModeLog {
		return errors.New("unknown mode")
	}
	if mode != "" {
		if Litespeed(userContext) {
			return errors.New("Snuffleupagus is only available for PHP-FPM, not for LiteSpeed")
		}
		if !Supported(version) {
			return fmt.Errorf("Snuffleupagus is not available for PHP %s", version)
		}
		if err := ensureUserRules(userContext, version); err != nil {
			return fmt.Errorf("could not create the rules folder: %w", err)
		}
	}

	composeData, err := docker.LoadCompose(userContext)
	if err != nil {
		return errors.New("could not read docker-compose.yml")
	}
	svc, vols, ok := serviceVolumes(composeData, version)
	if !ok {
		return fmt.Errorf("PHP %s is not installed", version)
	}
	svc["volumes"] = withMounts(vols, version, mode)
	if err := docker.SaveCompose(userContext, composeData); err != nil {
		return errors.New("could not save docker-compose.yml")
	}

	// a stopped service picks the mounts up on its next start
	if docker.IsServiceRunning(ctx, userContext, service(version)) {
		saveHits(ctx, userContext, version)
		if res := docker.StartOrStopContainer(ctx, userContext, service(version), "activate", ""); !res.Success {
			return fmt.Errorf("saved, but PHP %s could not be restarted: %s", version, res.Message)
		}
	}
	return nil
}

const userRulesHeader = `# Your own Snuffleupagus rules for PHP %s, loaded before the OpenPanel rules.
# The first rule that matches a call wins, so an .allow() here beats an OpenPanel .drop().
# Use .function("name"), not .function_r(): a regex on the name checks every PHP call and slows your sites down.
# Syntax: https://snuffleupagus.readthedocs.io/config.html
`

func ensureUserRules(userContext, version string) error {
	dir := RulesDir(userContext, version)
	if err := tenantfs.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	p := dir + "/" + userRulesFile
	if _, err := tenantfs.Stat(p); err == nil {
		return nil
	}
	if err := tenantfs.WriteFile(p, []byte(fmt.Sprintf(userRulesHeader, version)), 0o644); err != nil {
		return err
	}
	giveToUser(userContext, "/home/"+userContext+"/snuffleupagus", dir, p)
	return nil
}

// giveToUser chowns what the panel made in the home, so the user can edit it from the File Manager too
func giveToUser(userContext string, paths ...string) {
	uid, err := podmanmanager.GetUID(userContext)
	if err != nil {
		return
	}
	for _, p := range paths {
		_ = tenantfs.Lchown(p, uid, uid)
	}
}

// UserRules is the content of the user's rules file, the default header if there isn't one yet
func UserRules(userContext, version string) string {
	b, err := tenantfs.ReadFile(RulesDir(userContext, version) + "/" + userRulesFile)
	if err != nil {
		return fmt.Sprintf(userRulesHeader, version)
	}
	return string(b)
}

var (
	configErrRE  = regexp.MustCompile(`\[snuffleupagus\]\[[^\]]*\]\[config\]\[[^\]]*\] (.+?)(?: in \S+ on line \d+)?$`)
	checkFileRE  = regexp.MustCompile(regexp.QuoteMeta(rulesInContainer+"/"+checkRulesFile) + `:?`)
	errValidated = errors.New("turn Snuffleupagus on and start PHP first, the rules are checked by the PHP version that runs them")
)

// SaveUserRules checks the rules with the version's own PHP and only then puts them in place and reloads php-fpm, a broken file never reaches the running config; slow lists the rules that make Snuffleupagus check every function call
func SaveUserRules(ctx context.Context, userContext, version, content string) (slow []string, err error) {
	if len(content) > maxRulesSize {
		return nil, fmt.Errorf("the rules are too long, %d KB at most", maxRulesSize>>10)
	}
	content = strings.ReplaceAll(content, "\r\n", "\n")
	if !strings.HasSuffix(content, "\n") {
		content += "\n"
	}
	st := GetState(ctx, userContext, version)
	if !st.Enabled || !st.Running || !st.Loaded {
		return nil, errValidated
	}

	dir := RulesDir(userContext, version)
	check := dir + "/" + checkRulesFile
	if err := tenantfs.WriteFile(check, []byte(content), 0o644); err != nil {
		return nil, errors.New("could not write the rules file")
	}
	defer tenantfs.Remove(check)

	// the container's own conf.d like php-fpm, without it ionCube isn't loaded and a .ret() rule that crashes php-fpm 8.5 passes; allow_broken off so a mistake is fatal and printed
	names, regex := ruleFunctions(content)
	out, code := execOutCode(ctx, userContext, version, append([]string{"php",
		"-d", "sp.allow_broken_configuration=0",
		"-d", "sp.configuration_file=" + rulesInContainer + "/" + checkRulesFile,
		"-r", `echo "RULES_OK\n"; foreach (array_slice($argv, 1) as $f) if ($f !== strtolower($f) || !function_exists($f)) echo "SP_SLOW:$f\n";`, "--"}, names...)...)
	if code >= 128 {
		return nil, &RulesError{Msg: "PHP crashed while loading these rules, saving them would stop PHP for your sites"}
	}
	if !strings.Contains(out, "RULES_OK") {
		return nil, &RulesError{Msg: rulesErrorMessage(out)}
	}
	if regex {
		slow = append(slow, "function_r()")
	}
	for _, l := range strings.Split(out, "\n") {
		if n, ok := strings.CutPrefix(strings.TrimSpace(l), "SP_SLOW:"); ok {
			slow = append(slow, n)
		}
	}

	// rename over it, the folder is what's mounted so the container sees the new file
	if err := tenantfs.Rename(check, dir+"/"+userRulesFile); err != nil {
		return nil, errors.New("could not save the rules file")
	}
	giveToUser(userContext, dir+"/"+userRulesFile)
	reloadFPM(ctx, userContext, version)
	return slow, nil
}

var (
	ruleFunctionRE  = regexp.MustCompile(`\.function\("((?:[^"\\]|\\.)*)"\)`)
	ruleFunctionRRE = regexp.MustCompile(`\.function_r\(`)
)

// ruleFunctions is the name each .function() rule hooks (the last one of an a>b chain), Snuffleupagus checks every call when one of them isn't a built-in function it can find by that exact name; include, require and echo are hooked another way
func ruleFunctions(text string) (names []string, regex bool) {
	seen := map[string]bool{}
	for _, l := range strings.Split(text, "\n") {
		if strings.HasPrefix(strings.TrimSpace(l), "#") {
			continue
		}
		if ruleFunctionRRE.MatchString(l) {
			regex = true
		}
		for _, m := range ruleFunctionRE.FindAllStringSubmatch(l, -1) {
			n := m[1]
			if i := strings.LastIndex(n, ">"); i >= 0 {
				n = n[i+1:]
			}
			switch n {
			case "", "include", "include_once", "require", "require_once", "echo":
				continue
			}
			if !seen[n] {
				seen[n] = true
				names = append(names, n)
			}
		}
	}
	return names, regex
}

// RulesError is a mistake in the user's rules, Msg is Snuffleupagus' own words with our temp path swapped for "line"
type RulesError struct{ Msg string }

func (e *RulesError) Error() string { return e.Msg }

func rulesErrorMessage(out string) string {
	for _, line := range strings.Split(out, "\n") {
		line = strings.TrimSpace(line)
		if m := configErrRE.FindStringSubmatch(line); m != nil && !strings.Contains(m[1], "Invalid configuration") {
			return strings.TrimSpace(checkFileRE.ReplaceAllString(m[1], "line "))
		}
	}
	if s := strings.TrimSpace(out); s != "" {
		return s
	}
	return "the rules could not be checked"
}

// AllowRule is the user.rules line that lets one file call one function, what "Allow this file" adds
func AllowRule(function, file string) (string, error) {
	if !functionNameRE.MatchString(function) || !strings.HasPrefix(file, "/var/www/html/") || strings.ContainsAny(file, "\"\n\\") {
		return "", errors.New("invalid function or file")
	}
	return fmt.Sprintf(`sp.disable_function.function("%s").filename("%s").allow();`, function, file), nil
}

var functionNameRE = regexp.MustCompile(`^[A-Za-z_][A-Za-z0-9_\\:]*$`)

// AllowFile adds an allow rule for a hit to user.rules, through the same check as a manual edit
func AllowFile(ctx context.Context, userContext, version, function, file string) ([]string, error) {
	rule, err := AllowRule(function, file)
	if err != nil {
		return nil, err
	}
	current := UserRules(userContext, version)
	if strings.Contains(current, rule) {
		return nil, nil
	}
	if !strings.HasSuffix(current, "\n") {
		current += "\n"
	}
	return SaveUserRules(ctx, userContext, version, current+rule+"\n")
}

// reloadFPM is a USR2 to the php-fpm master, enough for a user.rules change since the rules folder is a folder mount
func reloadFPM(ctx context.Context, userContext, version string) {
	script := `for d in /proc/[0-9]*; do case "$(tr '\0' ' ' < $d/cmdline 2>/dev/null)" in "php-fpm: master"*) kill -USR2 ${d#/proc/} && exit 0;; esac; done; exit 1`
	if execRun(ctx, userContext, version, "sh", "-c", script) != nil {
		docker.ComposeContainer(ctx, userContext, service(version), "restart")
	}
}

func execOut(ctx context.Context, userContext, version string, args ...string) string {
	cctx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	argv := podmanmanager.PodmanArgv(userContext, append([]string{"exec", service(version)}, args...)...)
	out, _ := podmanmanager.Command(cctx, userContext, argv).CombinedOutput()
	return string(out)
}

// execOutCode is execOut with the exit code, 139 when PHP segfaults
func execOutCode(ctx context.Context, userContext, version string, args ...string) (string, int) {
	cctx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	argv := podmanmanager.PodmanArgv(userContext, append([]string{"exec", service(version)}, args...)...)
	out, err := podmanmanager.Command(cctx, userContext, argv).CombinedOutput()
	code := 0
	var ee *exec.ExitError
	if errors.As(err, &ee) {
		code = ee.ExitCode()
	}
	return string(out), code
}

func execRun(ctx context.Context, userContext, version string, args ...string) error {
	cctx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	argv := podmanmanager.PodmanArgv(userContext, append([]string{"exec", service(version)}, args...)...)
	return podmanmanager.Command(cctx, userContext, argv).Run()
}
