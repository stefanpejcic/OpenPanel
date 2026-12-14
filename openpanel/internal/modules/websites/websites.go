// Package websites implements the /sites listing page, the /website CMS-type dispatcher, and the side JSON endpoints (safebrowsing, PageSpeed, WP vulnerability scan, pm2 package installs, WP info, and the distinct /wordpress/wp-cli/<action> passthrough used by the site-manager UI). Mautic is not a supported CMS type.
package websites

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/mysqlmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/webserver"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/php"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// splitDomainAndFolder splits a "domain/subfolder" path parameter into its domain and (possibly empty) folder parts, on the first slash.
func splitDomainAndFolder(param string) (domain, folder string) {
	if idx := strings.Index(param, "/"); idx != -1 {
		return param[:idx], param[idx+1:]
	}
	return param, ""
}

// isSafeWebsiteSubpath reports whether folder is free of path-traversal segments and unsafe characters - used to gate the optional "/subpath" suffix on a website param before it's forwarded to opencli, since the domain part alone being owned by the caller doesn't make an attacker-appended "../../etc" suffix safe
func isSafeWebsiteSubpath(folder string) bool {
	if folder == "" {
		return true
	}
	if !websiteParamRE.MatchString(folder) {
		return false
	}
	for _, segment := range strings.Split(folder, "/") {
		if segment == ".." {
			return false
		}
	}
	return true
}

// ---------------------- FAVICON ---------------------- //

// handleFavicon redirects to a domain's favicon, either through a configured favicon service or Google's fallback.
func handleFavicon(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	userID, _, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	domain := r.PathValue("domain")
	apexDomain, _ := splitDomainAndFolder(domain)

	if !a.CheckDomainBelongsToUser(r.Context(), userID, apexDomain) {
		http.Error(w, "You do not own this domain.", http.StatusForbidden)
		return
	}

	faviconsSetting := a.Config.Get("favicons", "")
	var target string
	if faviconsSetting != "" && faviconsSetting != "local" {
		target = faviconsSetting + domain
	} else {
		target = "https://www.google.com/s2/favicons?domain=" + domain
	}
	http.Redirect(w, r, target, http.StatusFound)
}

// ---------------------- DATABASE SIZE ---------------------- //

var dbNameSafeRE = regexp.MustCompile(`^[a-zA-Z0-9_]+$`)

// configDBNameRE and tablePrefixSafeRE gate values read back from a site's config file before they go into SQL run with the account's mysql root login
var (
	configDBNameRE    = regexp.MustCompile(`^[A-Za-z0-9_$][A-Za-z0-9_$.-]*$`)
	tablePrefixSafeRE = regexp.MustCompile(`^[A-Za-z0-9_]+$`)
)

// wpDocrootInContainer maps a docroot onto the path the php container sees, wp-cli runs in there so the host volume path never existed for it
func wpDocrootInContainer(docroot string) (string, bool) {
	folder := strings.TrimPrefix(strings.TrimPrefix(docroot, "/"), "var/www/html/")
	if strings.Contains(folder, "..") {
		return "", false
	}
	return filepath.Join("/var/www/html", folder), true
}

// wpDBSizeFromOutput takes the size from a `wp db size --human-readable` row like "dbname	852 KB", keeping the unit
func wpDBSizeFromOutput(row string) (string, bool) {
	columns := strings.Fields(row)
	if len(columns) < 2 {
		return "", false
	}
	return strings.Join(columns[1:], " "), true
}

// handleDatabaseSize reports either a WordPress install's on-disk size (via `wp db size`) or a raw database's size, depending on which query parameter was supplied.
func handleDatabaseSize(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	domain := r.URL.Query().Get("domain")
	docroot := r.URL.Query().Get("docroot")
	database := r.URL.Query().Get("database")

	switch {
	case docroot != "" && domain != "":
		if !a.CheckDomainBelongsToUser(ctx, userID, domain) {
			http.Error(w, "You do not own this domain.", http.StatusForbidden)
			return
		}
		docrootInContainer, ok := wpDocrootInContainer(docroot)
		if !ok {
			web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": "Invalid folder path."})
			return
		}

		phpVersion := php.GetPHPVForDomain(ctx, a, userContext, domain)
		webServer := webserver.GetEnvFileValue(userContext, "WEB_SERVER")
		phpContainer := "php-fpm-" + phpVersion
		if strings.Contains(strings.ToLower(webServer), "litespeed") {
			phpContainer = webServer
		}

		wpBase := podmanmanager.BuildWPCLIBaseCommand(userContext, phpContainer)
		argv := append(append([]string{}, wpBase...), "db", "size", "--human-readable", "--path="+docrootInContainer, "--allow-root")
		out, runErr := podmanmanager.Command(ctx, userContext, argv).Output()
		if runErr != nil {
			web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": string(out)})
			return
		}
		lines := strings.Split(strings.TrimSpace(string(out)), "\n")
		if len(lines) < 2 {
			web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Unable to retrieve size")})
			return
		}
		size, ok := wpDBSizeFromOutput(lines[1])
		if !ok {
			web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": "Unexpected output format"})
			return
		}
		web.WriteJSON(w, http.StatusOK, map[string]string{"size": size})

	case database != "":
		if !dbNameSafeRE.MatchString(database) {
			web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "Invalid database name.")})
			return
		}
		rows, execErr := mysqlmanager.Exec(ctx, userContext,
			"SELECT ROUND(SUM(data_length + index_length) / 1024 / 1024, 2) FROM information_schema.TABLES WHERE table_schema = \""+database+"\"", "")
		if execErr != nil {
			web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": execErr.Error()})
			return
		}
		if len(rows) == 0 || rows[0][0] == nil {
			web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Unable to retrieve size")})
			return
		}
		web.WriteJSON(w, http.StatusOK, map[string]string{"size": toStringCell(rows[0][0]) + " MB"})

	default:
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "Invalid request. Please specify a domain or database name.")})
	}
}

// ---------------------- SAFE BROWSING ---------------------- //

// safeBrowsingData is a cached Google Safe Browsing lookup, shared by the UI's JSON route and the API's GET /api/sites/{domain}/safebrowsing.
func safeBrowsingData(ctx context.Context, a *appctx.App, domain string) (map[string]any, error) {
	return cache.Memoize(ctx, a.Cache, "google_safebrowsing_data:"+domain, 12*time.Hour, func() (map[string]any, error) {
		const apiKey = "AIzaSyBwv4iHQcYGTHOjqg9D4tcLW0TvqWHDbBc"
		urlToCheck := "http://" + domain
		endpoint := "https://safebrowsing.googleapis.com/v4/threatMatches:find?key=" + apiKey

		payload := map[string]any{
			"client": map[string]string{"clientId": "OpenPanel", "clientVersion": "1.7.2"},
			"threatInfo": map[string]any{
				"threatTypes":      []string{"MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE", "POTENTIALLY_HARMFUL_APPLICATION"},
				"platformTypes":    []string{"ANY_PLATFORM"},
				"threatEntryTypes": []string{"URL"},
				"threatEntries":    []map[string]string{{"url": urlToCheck}},
			},
		}
		body, _ := json.Marshal(payload)

		req, reqErr := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, strings.NewReader(string(body)))
		if reqErr != nil {
			return nil, reqErr
		}
		req.Header.Set("Content-Type", "application/json")
		resp, doErr := http.DefaultClient.Do(req)
		if doErr != nil {
			return nil, doErr
		}
		defer resp.Body.Close()

		var result map[string]any
		if decErr := json.NewDecoder(resp.Body).Decode(&result); decErr != nil {
			return nil, decErr
		}

		if matches, ok := result["matches"]; ok {
			return map[string]any{"status": "danger", "url": urlToCheck, "threats": matches}, nil
		}
		return map[string]any{"status": "safe", "url": urlToCheck, "threats": []any{}}, nil
	})
}

// handleGoogleSafeBrowsing returns the cached Safe Browsing verdict for a domain the caller owns.
func handleGoogleSafeBrowsing(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	domain := r.PathValue("domain")

	if !a.CheckDomainBelongsToUser(ctx, userID, domain) {
		http.Error(w, "You do not own this domain.", http.StatusForbidden)
		return
	}

	result, err := safeBrowsingData(ctx, a, domain)
	if err != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": "Failed to contact Google Safe Browsing API", "details": err.Error()})
		return
	}
	web.WriteJSON(w, http.StatusOK, result)
}

// ---------------------- PAGE SPEED ---------------------- //

var websiteParamRE = regexp.MustCompile(`^[a-zA-Z0-9./-]+$`)

// handlePageSpeed serves the cached PageSpeed report on GET, or triggers a fresh scan on POST.
func handlePageSpeed(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	websiteParam := r.PathValue("domain")
	domain, _ := splitDomainAndFolder(websiteParam)

	if !a.CheckDomainBelongsToUser(ctx, userID, domain) {
		http.Error(w, "You do not own this domain.", http.StatusForbidden)
		return
	}

	if r.Method == http.MethodPost {
		if !websiteParamRE.MatchString(websiteParam) {
			http.Redirect(w, r, "/sites", http.StatusFound)
			return
		}
		pageSpeedFailures.forget(websiteParam)
		startPageSpeedJob(websiteParam, pageSpeedFilePath(websiteParam))
		_ = logger.RecordUserAction(a.Config, currentUsername, "initiated refresh for PageSpeed data on website "+websiteParam, reqip.ClientIP(r))
		http.Redirect(w, r, "/sites", http.StatusFound)
		return
	}

	filePath := pageSpeedFilePath(websiteParam)

	if content, readErr := tenantfs.ReadFile(filePath); readErr == nil {
		var data map[string]any
		if json.Unmarshal(content, &data) != nil {
			data = map[string]any{"timestamp": nil, "website": domain, "desktop_speed": map[string]any{}, "mobile_speed": map[string]any{}}
		}
		web.WriteJSON(w, http.StatusOK, data)
		return
	}

	if !websiteParamRE.MatchString(websiteParam) {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"message": "Invalid website parameter"})
		return
	}
	// a site google can't reach writes no file, so without this every page view waited ~18s for the same error
	if f, ok := pageSpeedFailures.get(websiteParam); ok {
		web.WriteJSON(w, f.status, map[string]string{"message": f.message})
		return
	}
	// the page polls every 15s while it gets this message, the run itself takes ~20s
	startPageSpeedJob(websiteParam, filePath)
	web.WriteJSON(w, http.StatusOK, map[string]string{"message": web.Tr(a, r, "No data yet, please allow a few minutes for data gathering.")})
}

func pageSpeedFilePath(websiteParam string) string {
	filename := strings.ReplaceAll(strings.ReplaceAll(websiteParam, "://", "_"), "/", "_") + ".json"
	return filepath.Join("/etc/openpanel/openpanel/websites", filename)
}

const pageSpeedRunTimeout = 3 * time.Minute

var pageSpeedRunning sync.Map

// startPageSpeedJob runs opencli in the background, one run per site at a time, and remembers the error when google couldn't load the site
func startPageSpeedJob(websiteParam, filePath string) {
	if _, busy := pageSpeedRunning.LoadOrStore(websiteParam, struct{}{}); busy {
		return
	}
	go func() {
		defer pageSpeedRunning.Delete(websiteParam)
		ctx, cancel := context.WithTimeout(context.Background(), pageSpeedRunTimeout)
		defer cancel()
		out, _ := exec.CommandContext(ctx, "opencli", "websites-pagespeed", websiteParam).CombinedOutput()
		if _, statErr := tenantfs.Stat(filePath); statErr == nil {
			return
		}
		message := strings.TrimSpace(string(out))
		if message == "" {
			message = "Aborting, no PageSpeed data was returned for " + websiteParam
		}
		// always an error status, a 200 with a message keeps the site page polling every 15s
		pageSpeedFailures.set(websiteParam, pageSpeedFailure{status: http.StatusInternalServerError, message: message})
	}()
}

const pageSpeedFailureTTL = time.Hour

type pageSpeedFailure struct {
	status  int
	message string
	at      time.Time
}

type pageSpeedFailureCache struct {
	mu sync.Mutex
	m  map[string]pageSpeedFailure
}

var pageSpeedFailures = &pageSpeedFailureCache{m: map[string]pageSpeedFailure{}}

func (c *pageSpeedFailureCache) get(site string) (pageSpeedFailure, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	f, ok := c.m[site]
	if !ok || time.Since(f.at) > pageSpeedFailureTTL {
		delete(c.m, site)
		return pageSpeedFailure{}, false
	}
	return f, true
}

func (c *pageSpeedFailureCache) set(site string, f pageSpeedFailure) {
	f.at = time.Now()
	c.mu.Lock()
	c.m[site] = f
	c.mu.Unlock()
}

func (c *pageSpeedFailureCache) forget(site string) {
	c.mu.Lock()
	delete(c.m, site)
	c.mu.Unlock()
}

// ---------------------- WP VULNERABILITY ---------------------- //

// handleWPVulnerability serves the cached WordPress vulnerability report on GET (running a scan first if none exists yet), or triggers a fresh scan on POST.
// isLocalRedirect only lets redirect_to point back into the panel, browsers read /\host like //host
func isLocalRedirect(p string) bool {
	return strings.HasPrefix(p, "/") && !strings.HasPrefix(p, "//") && !strings.Contains(p, `\`) && !strings.Contains(p, "://")
}

func handleWPVulnerability(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	websiteParam := r.PathValue("domain")
	domain, folder := splitDomainAndFolder(websiteParam)

	if !a.CheckDomainBelongsToUser(ctx, userID, domain) {
		http.Error(w, "You do not own this domain.", http.StatusForbidden)
		return
	}
	if !isSafeWebsiteSubpath(folder) {
		http.Error(w, "Invalid path.", http.StatusBadRequest)
		return
	}

	filename := strings.ReplaceAll(strings.ReplaceAll(websiteParam, "://", "_"), "/", "_") + ".json"
	filePath := filepath.Join("/etc/openpanel/wordpress/vulnerability", filename)

	if r.Method == http.MethodPost {
		_ = exec.CommandContext(ctx, "opencli", "websites-vulnerability", websiteParam).Run()
		_ = logger.RecordUserAction(a.Config, currentUsername, "initiated refresh for WP vulnerability data on website "+websiteParam, reqip.ClientIP(r))

		if redirectTo := r.FormValue("redirect_to"); isLocalRedirect(redirectTo) {
			http.Redirect(w, r, redirectTo, http.StatusFound)
			return
		}
		http.Redirect(w, r, "/sites", http.StatusFound)
		return
	}

	data := map[string]any{"core_version_": map[string]any{}, "plugin_": map[string]any{}, "theme_": map[string]any{}}
	if content, readErr := tenantfs.ReadFile(filePath); readErr == nil {
		_ = json.Unmarshal(content, &data)
	} else {
		// runs in the foreground, the report file exists once it returns
		_ = exec.CommandContext(ctx, "opencli", "websites-vulnerability", websiteParam).Run()
		if content, readErr2 := tenantfs.ReadFile(filePath); readErr2 == nil {
			_ = json.Unmarshal(content, &data)
		}
	}
	web.WriteJSON(w, http.StatusOK, data)
}

// ---------------------- PM2 PACKAGE INSTALL ---------------------- //

var pm2SafeNameRE = regexp.MustCompile(`^[a-zA-Z0-9_.-]+$`)

// MavenVersion is the Apache Maven release fetched into Java containers, the eclipse-temurin images ship a JDK but no mvn
const MavenVersion = "3.9.11"

// MavenInstallCmd runs the project's ./mvnw if it has one, otherwise fetches Maven once per container and runs mvn install, no $ or quotes so it fits inside the compose template's sh -c "..."
const MavenInstallCmd = "(if [ -f ./mvnw ]; then sh ./mvnw install; else " +
	"(command -v mvn >/dev/null 2>&1 || (mkdir -p /opt/maven && " +
	"curl -fsSL https://archive.apache.org/dist/maven/maven-3/" + MavenVersion + "/binaries/apache-maven-" + MavenVersion + "-bin.tar.gz" +
	" | tar -xz -C /opt/maven --strip-components=1 && ln -sf /opt/maven/bin/mvn /usr/local/bin/mvn)) && mvn install; fi)"

// DotNetPublishCmd builds a .NET project into ./out, the startup file is then out/App.dll; it has to match the compose template literally
const DotNetPublishCmd = "dotnet publish -c Release -o out"

// installPackagesInContainer runs the install command for the given package manager (pip/npm/pnpm/bundle) inside a site's container.
func installPackagesInContainer(a *appctx.App, r *http.Request, userContext, siteName, installType string) (bool, string) {
	if !pm2SafeNameRE.MatchString(siteName) {
		return false, "Invalid container name"
	}

	ctx := r.Context()
	var argv []string
	switch installType {
	case "pip":
		argv = podmanmanager.PodmanArgv(userContext, "exec", siteName, "pip", "install", "-r", "requirements.txt")
	case "pnpm":
		pnpmInstall := podmanmanager.PodmanArgv(userContext, "exec", siteName, "npm", "install", "-g", "pnpm@latest-10")
		if out, err := podmanmanager.Command(ctx, userContext, pnpmInstall).CombinedOutput(); err != nil {
			return false, string(out)
		}
		argv = podmanmanager.PodmanArgv(userContext, "exec", siteName, "pnpm", "install")
	case "npm":
		argv = podmanmanager.PodmanArgv(userContext, "exec", siteName, "npm", "install")
	case "bundle":
		argv = podmanmanager.PodmanArgv(userContext, "exec", siteName, "bundle", "install")
	case "mvn":
		argv = podmanmanager.PodmanArgv(userContext, "exec", siteName, "sh", "-c", MavenInstallCmd)
	case "dotnet":
		argv = podmanmanager.PodmanArgv(userContext, "exec", siteName, "sh", "-c", DotNetPublishCmd)
	default:
		return false, "Unsupported install type"
	}

	out, err := podmanmanager.Command(ctx, userContext, argv).CombinedOutput()
	if err != nil {
		return false, string(out)
	}
	return true, string(out)
}

// handleInstallPackages installs a Python/Node app's declared dependencies inside its container.
func handleInstallPackages(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	siteName := strings.ToLower(r.PathValue("selected_domain"))
	installType := strings.ToLower(r.PathValue("install_type"))

	if installType != "pip" && installType != "npm" && installType != "pnpm" && installType != "bundle" && installType != "mvn" && installType != "dotnet" {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"message": web.Tr(a, r, "Invalid install type. Use 'pip' for Python apps, 'npm' or 'pnpm' for NodeJS, 'bundle' for Ruby, 'mvn' for Java, or 'dotnet' for .NET.")})
		return
	}

	success, output := installPackagesInContainer(a, r, userContext, siteName, installType)
	if success {
		successMsg := "NPM packages installed successfully."
		switch installType {
		case "pip":
			successMsg = "Requirements installed successfully."
		case "bundle":
			successMsg = "Gems installed successfully."
		case "mvn":
			successMsg = "Maven dependencies installed successfully."
		case "dotnet":
			successMsg = "Project published successfully."
		}
		_ = logger.RecordUserAction(a.Config, currentUsername, "executed "+installType+" install for application "+siteName, reqip.ClientIP(r))
		web.WriteJSON(w, http.StatusOK, map[string]string{"message": successMsg, "output": output})
		return
	}
	errorMsg := "An error occurred while installing NPM packages."
	switch installType {
	case "pip":
		errorMsg = "An error occurred while installing requirements."
	case "bundle":
		errorMsg = "An error occurred while installing gems."
	case "mvn":
		errorMsg = "An error occurred while installing Maven dependencies."
	case "dotnet":
		errorMsg = "An error occurred while publishing the project."
	}
	web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"message": errorMsg, "error_output": output})
}

// ---------------------- CMS DB INFO (shared) ---------------------- //

// cmsDBField pairs an info map key with the precompiled regex that extracts it from a CMS config file's text.
type cmsDBField struct {
	key string
	re  *regexp.Regexp
}

// cmsMappedDir maps a site's docroot-relative directory (as stored in the "/var/www/html/..." form every handler in this package uses) to its backing path on the host filesystem.
func cmsMappedDir(userContext, directory string) (string, bool) {
	const wwwPrefix = "/var/www/html/"
	if !strings.HasPrefix(directory, wwwPrefix) {
		return "", false
	}
	return "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/" + strings.TrimPrefix(directory, wwwPrefix), true
}

// applyCMSDBFields runs each field's regex against text, first match wins.
func applyCMSDBFields(text string, fields []cmsDBField) map[string]string {
	info := map[string]string{}
	for _, f := range fields {
		if _, exists := info[f.key]; exists {
			continue
		}
		if m := f.re.FindStringSubmatch(text); m != nil {
			info[f.key] = m[1]
		}
	}
	return info
}

// readCMSConfig reads configPath and evaluates fields against its contents (after an optional preprocess step), producing the same {"error": "..."} / field-map shape every extract<CMS>DatabaseInfo function below returns.
func readCMSConfig(configPath, label string, fields []cmsDBField, preprocess func(string) string) map[string]string {
	content, err := tenantfs.ReadFile(configPath)
	if err != nil {
		return map[string]string{"error": label + " not found"}
	}
	text := string(content)
	if preprocess != nil {
		text = preprocess(text)
	}
	info := applyCMSDBFields(text, fields)
	if len(info) == 0 {
		return map[string]string{"error": "No database information found in " + label}
	}
	return info
}

// ---------------------- WP INFO ---------------------- //

// wpDBFieldSets holds the DB_NAME/DB_USER/DB_PASSWORD/DB_HOST and $table_prefix patterns for wp-config.php, once per quote style - Go's RE2 has no backreferences to tie opening/closing quotes together, so each style is tried separately, single-quote fields win when both are present.
var wpDBFieldSets = [2][]cmsDBField{
	{
		{"database_name", regexp.MustCompile(`define\(\s*'DB_NAME'\s*,\s*'(.+?)'\s*\)`)},
		{"database_user", regexp.MustCompile(`define\(\s*'DB_USER'\s*,\s*'(.+?)'\s*\)`)},
		{"database_password", regexp.MustCompile(`define\(\s*'DB_PASSWORD'\s*,\s*'(.+?)'\s*\)`)},
		{"database_host", regexp.MustCompile(`define\(\s*'DB_HOST'\s*,\s*'(.+?)'\s*\)`)},
		{"database_table_prefix", regexp.MustCompile(`\$table_prefix\s*=\s*'(.+?)'`)},
	},
	{
		{"database_name", regexp.MustCompile(`define\(\s*"DB_NAME"\s*,\s*"(.+?)"\s*\)`)},
		{"database_user", regexp.MustCompile(`define\(\s*"DB_USER"\s*,\s*"(.+?)"\s*\)`)},
		{"database_password", regexp.MustCompile(`define\(\s*"DB_PASSWORD"\s*,\s*"(.+?)"\s*\)`)},
		{"database_host", regexp.MustCompile(`define\(\s*"DB_HOST"\s*,\s*"(.+?)"\s*\)`)},
		{"database_table_prefix", regexp.MustCompile(`\$table_prefix\s*=\s*"(.+?)"`)},
	},
}

// extractDatabaseInfo parses DB_NAME/DB_USER/DB_PASSWORD/DB_HOST and the table prefix out of wp-config.php.
func extractDatabaseInfo(userContext, directory string) map[string]string {
	mappedDir, ok := cmsMappedDir(userContext, directory)
	if !ok {
		return nil
	}
	content, err := tenantfs.ReadFile(filepath.Join(mappedDir, "wp-config.php"))
	if err != nil {
		return map[string]string{"error": "wp-config.php not found"}
	}
	text := string(content)
	info := map[string]string{}
	for _, fieldSet := range wpDBFieldSets {
		for key, val := range applyCMSDBFields(text, fieldSet) {
			if _, exists := info[key]; !exists {
				info[key] = val
			}
		}
	}
	if len(info) == 0 {
		return map[string]string{"error": "No database information found in wp-config.php"}
	}
	return info
}

var wpVersionRE = regexp.MustCompile(`\$wp_version\s*=\s*['"]([^'"]+)['"]`)

// getWPVersion reads the WordPress version out of wp-includes/version.php.
func getWPVersion(userContext, realPath string) string {
	relPath := strings.TrimPrefix(realPath, "/var/www/html/")
	filePath := filepath.Join("/home/"+userContext+"/docker-data/volumes", userContext+"_html_data/_data", relPath)
	content, err := tenantfs.ReadFile(filePath)
	if err != nil {
		return "Unknown"
	}
	if m := wpVersionRE.FindStringSubmatch(string(content)); m != nil {
		return strings.TrimSpace(m[1])
	}
	return "Unknown"
}

// ---------------------- DRUPAL INFO ---------------------- //

var drupalDBFields = []cmsDBField{
	{"database_name", regexp.MustCompile(`'database'\s*=>\s*'([^']*)'`)},
	{"database_user", regexp.MustCompile(`'username'\s*=>\s*'([^']*)'`)},
	{"database_password", regexp.MustCompile(`'password'\s*=>\s*'([^']*)'`)},
	{"database_host", regexp.MustCompile(`'host'\s*=>\s*'([^']*)'`)},
}

// stripPHPStarCommentLines drops every line whose trimmed form starts with '*' - Drupal's stock settings.php has a doc block near the top with placeholder 'database' => 'database_name' style examples that would otherwise match before the real $databases['default'] array drush appends near the end.
func stripPHPStarCommentLines(text string) string {
	var codeLines []string
	for _, line := range strings.Split(text, "\n") {
		if strings.HasPrefix(strings.TrimSpace(line), "*") {
			continue
		}
		codeLines = append(codeLines, line)
	}
	return strings.Join(codeLines, "\n")
}

// extractDrupalDatabaseInfo parses the $databases['default']['default'] array out of settings.php, live-read-from-config same as extractDatabaseInfo does for wp-config.php, so no DB credentials need to be persisted anywhere else.
func extractDrupalDatabaseInfo(userContext, directory string) map[string]string {
	mappedDir, ok := cmsMappedDir(userContext, directory)
	if !ok {
		return nil
	}
	configPath := filepath.Join(mappedDir, "web", "sites", "default", "settings.php")
	return readCMSConfig(configPath, "settings.php", drupalDBFields, stripPHPStarCommentLines)
}

// getDrupalVersion reads drupal/core-recommended's resolved version out of composer.lock, mirroring getWPVersion's live-read-from-disk approach.
func getDrupalVersion(userContext, realPath string) string {
	relPath := strings.TrimPrefix(realPath, "/var/www/html/")
	filePath := filepath.Join("/home/"+userContext+"/docker-data/volumes", userContext+"_html_data/_data", relPath, "composer.lock")
	content, err := tenantfs.ReadFile(filePath)
	if err != nil {
		return "Unknown"
	}
	var lock struct {
		Packages []struct {
			Name    string `json:"name"`
			Version string `json:"version"`
		} `json:"packages"`
	}
	if json.Unmarshal(content, &lock) != nil {
		return "Unknown"
	}
	for _, pkg := range lock.Packages {
		if pkg.Name == "drupal/core-recommended" || pkg.Name == "drupal/core" {
			return pkg.Version
		}
	}
	return "Unknown"
}

// ---------------------- FLARUM INFO ---------------------- //

// flarumDBFields matches config.php's 'database' => [...] array - unlike Drupal's settings.php, Flarum's config.php is a plain generated PHP array with no preceding documentation/placeholder block to strip first.
var flarumDBFields = []cmsDBField{
	{"database_name", regexp.MustCompile(`'database'\s*=>\s*'([^']*)'`)},
	{"database_user", regexp.MustCompile(`'username'\s*=>\s*'([^']*)'`)},
	{"database_password", regexp.MustCompile(`'password'\s*=>\s*'([^']*)'`)},
	{"database_host", regexp.MustCompile(`'host'\s*=>\s*'([^']*)'`)},
}

// extractFlarumDatabaseInfo parses the 'database' array out of config.php - it lives directly at the docroot's base (unlike Drupal's nested sites/default/settings.php), since Flarum's own Paths value object writes it to $paths->base, not $paths->public.
func extractFlarumDatabaseInfo(userContext, directory string) map[string]string {
	mappedDir, ok := cmsMappedDir(userContext, directory)
	if !ok {
		return nil
	}
	configPath := filepath.Join(mappedDir, "config.php")
	return readCMSConfig(configPath, "config.php", flarumDBFields, nil)
}

// getFlarumVersion reads flarum/core's resolved version out of composer.lock, mirroring getDrupalVersion's live-read-from-disk approach.
func getFlarumVersion(userContext, realPath string) string {
	relPath := strings.TrimPrefix(realPath, "/var/www/html/")
	filePath := filepath.Join("/home/"+userContext+"/docker-data/volumes", userContext+"_html_data/_data", relPath, "composer.lock")
	content, err := tenantfs.ReadFile(filePath)
	if err != nil {
		return "Unknown"
	}
	var lock struct {
		Packages []struct {
			Name    string `json:"name"`
			Version string `json:"version"`
		} `json:"packages"`
	}
	if json.Unmarshal(content, &lock) != nil {
		return "Unknown"
	}
	for _, pkg := range lock.Packages {
		if pkg.Name == "flarum/core" {
			return pkg.Version
		}
	}
	return "Unknown"
}

// getDokuwikiVersion reads the installed release string out of the site's VERSION file - dated codenames (e.g. "2026-07-14b"), not semver, written by dokuwiki/install.go and refreshed by dokuwiki/update.go.
func getDokuwikiVersion(userContext, realPath string) string {
	relPath := strings.TrimPrefix(realPath, "/var/www/html/")
	filePath := filepath.Join("/home/"+userContext+"/docker-data/volumes", userContext+"_html_data/_data", relPath, "VERSION")
	content, err := tenantfs.ReadFile(filePath)
	if err != nil {
		return "Unknown"
	}
	return strings.TrimSpace(string(content))
}

// ---------------------- PHPBB INFO ---------------------- //

// phpbbDBFields matches config.php's plain $dbname/$dbuser/$dbpasswd/$dbhost assignments - not a PHP array like Flarum's config.php, but the same shape of "no preceding documentation block to strip first".
var phpbbDBFields = []cmsDBField{
	{"database_name", regexp.MustCompile(`\$dbname\s*=\s*'([^']*)'`)},
	{"database_user", regexp.MustCompile(`\$dbuser\s*=\s*'([^']*)'`)},
	{"database_password", regexp.MustCompile(`\$dbpasswd\s*=\s*'([^']*)'`)},
	{"database_host", regexp.MustCompile(`\$dbhost\s*=\s*'([^']*)'`)},
}

func extractPhpbbDatabaseInfo(userContext, directory string) map[string]string {
	mappedDir, ok := cmsMappedDir(userContext, directory)
	if !ok {
		return nil
	}
	configPath := filepath.Join(mappedDir, "config.php")
	return readCMSConfig(configPath, "config.php", phpbbDBFields, nil)
}

var phpbbVersionRE = regexp.MustCompile(`PHPBB_VERSION',\s*'([^']*)'`)

// getPhpbbVersion reads the installed PHPBB_VERSION constant straight out of includes/constants.php - phpBB writes no separate VERSION file the way DokuWiki does.
func getPhpbbVersion(userContext, realPath string) string {
	relPath := strings.TrimPrefix(realPath, "/var/www/html/")
	filePath := filepath.Join("/home/"+userContext+"/docker-data/volumes", userContext+"_html_data/_data", relPath, "includes", "constants.php")
	content, err := tenantfs.ReadFile(filePath)
	if err != nil {
		return "Unknown"
	}
	if m := phpbbVersionRE.FindSubmatch(content); m != nil {
		return string(m[1])
	}
	return "Unknown"
}

// extractJoomlaDatabaseInfo parses the $host/$user/$password/$db/$dbprefix properties out of configuration.php - much simpler than extractDrupalDatabaseInfo's settings.php scrape, since Joomla's installer writes a plain generated PHP class with no preceding documentation/placeholder block to accidentally match first.
var joomlaDBFields = []cmsDBField{
	{"database_name", regexp.MustCompile(`\$db\s*=\s*'([^']*)'`)},
	{"database_user", regexp.MustCompile(`\$user\s*=\s*'([^']*)'`)},
	{"database_password", regexp.MustCompile(`\$password\s*=\s*'([^']*)'`)},
	{"database_host", regexp.MustCompile(`\$host\s*=\s*'([^']*)'`)},
	{"database_prefix", regexp.MustCompile(`\$dbprefix\s*=\s*'([^']*)'`)},
}

func extractJoomlaDatabaseInfo(userContext, directory string) map[string]string {
	mappedDir, ok := cmsMappedDir(userContext, directory)
	if !ok {
		return nil
	}
	return readCMSConfig(filepath.Join(mappedDir, "configuration.php"), "configuration.php", joomlaDBFields, nil)
}

// getJoomlaVersion reads the MAJOR/MINOR/PATCH version constants out of libraries/src/Version.php, mirroring getDrupalVersion's live-read-from-disk approach.
func getJoomlaVersion(userContext, realPath string) string {
	relPath := strings.TrimPrefix(realPath, "/var/www/html/")
	filePath := filepath.Join("/home/"+userContext+"/docker-data/volumes", userContext+"_html_data/_data", relPath, "libraries", "src", "Version.php")
	content, err := tenantfs.ReadFile(filePath)
	if err != nil {
		return "Unknown"
	}
	text := string(content)
	major := regexp.MustCompile(`MAJOR_VERSION\s*=\s*(\d+)`).FindStringSubmatch(text)
	minor := regexp.MustCompile(`MINOR_VERSION\s*=\s*(\d+)`).FindStringSubmatch(text)
	patch := regexp.MustCompile(`PATCH_VERSION\s*=\s*(\d+)`).FindStringSubmatch(text)
	if major == nil || minor == nil || patch == nil {
		return "Unknown"
	}
	return major[1] + "." + minor[1] + "." + patch[1]
}

// extractOpenCartDatabaseInfo parses the DB_HOSTNAME/DB_USERNAME/DB_PASSWORD/DB_DATABASE/DB_PREFIX constants out of config.php - same plain-define()-list shape as Joomla's configuration.php, no comment-block gotcha to work around.
var openCartDBFields = []cmsDBField{
	{"database_name", regexp.MustCompile(`DB_DATABASE'\s*,\s*'([^']*)'`)},
	{"database_user", regexp.MustCompile(`DB_USERNAME'\s*,\s*'([^']*)'`)},
	{"database_password", regexp.MustCompile(`DB_PASSWORD'\s*,\s*'([^']*)'`)},
	{"database_host", regexp.MustCompile(`DB_HOSTNAME'\s*,\s*'([^']*)'`)},
	{"database_prefix", regexp.MustCompile(`DB_PREFIX'\s*,\s*'([^']*)'`)},
}

func extractOpenCartDatabaseInfo(userContext, directory string) map[string]string {
	mappedDir, ok := cmsMappedDir(userContext, directory)
	if !ok {
		return nil
	}
	return readCMSConfig(filepath.Join(mappedDir, "config.php"), "config.php", openCartDBFields, nil)
}

// getOpenCartVersion reads the VERSION constant out of the top-level index.php, mirroring getJoomlaVersion/getDrupalVersion's live-read-from-disk approach.
func getOpenCartVersion(userContext, realPath string) string {
	relPath := strings.TrimPrefix(realPath, "/var/www/html/")
	filePath := filepath.Join("/home/"+userContext+"/docker-data/volumes", userContext+"_html_data/_data", relPath, "index.php")
	content, err := tenantfs.ReadFile(filePath)
	if err != nil {
		return "Unknown"
	}
	m := regexp.MustCompile(`VERSION'\s*,\s*'([^']*)'`).FindStringSubmatch(string(content))
	if m == nil {
		return "Unknown"
	}
	return m[1]
}

// extractNextcloudDatabaseInfo parses the dbname/dbuser/dbpassword/dbhost/dbtableprefix entries out of config/config.php's `$CONFIG = array(...)` literal.
var nextcloudDBFields = []cmsDBField{
	{"database_name", regexp.MustCompile(`'dbname'\s*=>\s*'([^']*)'`)},
	{"database_user", regexp.MustCompile(`'dbuser'\s*=>\s*'([^']*)'`)},
	{"database_password", regexp.MustCompile(`'dbpassword'\s*=>\s*'([^']*)'`)},
	{"database_host", regexp.MustCompile(`'dbhost'\s*=>\s*'([^']*)'`)},
	{"database_prefix", regexp.MustCompile(`'dbtableprefix'\s*=>\s*'([^']*)'`)},
}

func extractNextcloudDatabaseInfo(userContext, directory string) map[string]string {
	mappedDir, ok := cmsMappedDir(userContext, directory)
	if !ok {
		return nil
	}
	return readCMSConfig(filepath.Join(mappedDir, "config", "config.php"), "config/config.php", nextcloudDBFields, nil)
}

// getNextcloudVersion reads $OC_VersionString out of version.php, mirroring getOpenCartVersion/getJoomlaVersion's live-read-from-disk approach.
func getNextcloudVersion(userContext, realPath string) string {
	relPath := strings.TrimPrefix(realPath, "/var/www/html/")
	filePath := filepath.Join("/home/"+userContext+"/docker-data/volumes", userContext+"_html_data/_data", relPath, "version.php")
	content, err := tenantfs.ReadFile(filePath)
	if err != nil {
		return "Unknown"
	}
	m := regexp.MustCompile(`OC_VersionString\s*=\s*'([^']*)'`).FindStringSubmatch(string(content))
	if m == nil {
		return "Unknown"
	}
	return m[1]
}

// extractPrestashopDatabaseInfo parses the database_name/database_user/database_password/database_host/database_prefix entries out of app/config/parameters.php's `<?php return array('parameters' => array(...))` literal.
var prestashopDBFields = []cmsDBField{
	{"database_name", regexp.MustCompile(`'database_name'\s*=>\s*'([^']*)'`)},
	{"database_user", regexp.MustCompile(`'database_user'\s*=>\s*'([^']*)'`)},
	{"database_password", regexp.MustCompile(`'database_password'\s*=>\s*'([^']*)'`)},
	{"database_host", regexp.MustCompile(`'database_host'\s*=>\s*'([^']*)'`)},
	{"database_prefix", regexp.MustCompile(`'database_prefix'\s*=>\s*'([^']*)'`)},
}

func extractPrestashopDatabaseInfo(userContext, directory string) map[string]string {
	mappedDir, ok := cmsMappedDir(userContext, directory)
	if !ok {
		return nil
	}
	return readCMSConfig(filepath.Join(mappedDir, "app", "config", "parameters.php"), "app/config/parameters.php", prestashopDBFields, nil)
}

// getPrestashopVersion reads the VERSION const out of src/Core/Version.php, mirroring getNextcloudVersion/getOpenCartVersion's live-read-from-disk approach.
func getPrestashopVersion(userContext, realPath string) string {
	relPath := strings.TrimPrefix(realPath, "/var/www/html/")
	filePath := filepath.Join("/home/"+userContext+"/docker-data/volumes", userContext+"_html_data/_data", relPath, "src", "Core", "Version.php")
	content, err := tenantfs.ReadFile(filePath)
	if err != nil {
		return "Unknown"
	}
	m := regexp.MustCompile(`const VERSION\s*=\s*'([^']*)'`).FindStringSubmatch(string(content))
	if m == nil {
		return "Unknown"
	}
	return m[1]
}

// extractMatomoDatabaseInfo parses the dbname/username/password/host/tables_prefix entries out of config/config.ini.php's [database] section - Matomo's own generated config is an INI file, not a PHP array/define() list like every other CMS here, so this matches on `key = "value"` lines instead.
var matomoDBFields = []cmsDBField{
	{"database_name", regexp.MustCompile(`(?m)^dbname\s*=\s*"([^"]*)"`)},
	{"database_user", regexp.MustCompile(`(?m)^username\s*=\s*"([^"]*)"`)},
	{"database_password", regexp.MustCompile(`(?m)^password\s*=\s*"([^"]*)"`)},
	{"database_host", regexp.MustCompile(`(?m)^host\s*=\s*"([^"]*)"`)},
	{"database_prefix", regexp.MustCompile(`(?m)^tables_prefix\s*=\s*"([^"]*)"`)},
}

func extractMatomoDatabaseInfo(userContext, directory string) map[string]string {
	mappedDir, ok := cmsMappedDir(userContext, directory)
	if !ok {
		return nil
	}
	return readCMSConfig(filepath.Join(mappedDir, "config", "config.ini.php"), "config/config.ini.php", matomoDBFields, nil)
}

// getMatomoVersion reads the VERSION const out of core/Version.php, mirroring getPrestashopVersion/getNextcloudVersion's live-read-from-disk approach.
func getMatomoVersion(userContext, realPath string) string {
	relPath := strings.TrimPrefix(realPath, "/var/www/html/")
	filePath := filepath.Join("/home/"+userContext+"/docker-data/volumes", userContext+"_html_data/_data", relPath, "core", "Version.php")
	content, err := tenantfs.ReadFile(filePath)
	if err != nil {
		return "Unknown"
	}
	m := regexp.MustCompile(`VERSION\s*=\s*'([^']*)'`).FindStringSubmatch(string(content))
	if m == nil {
		return "Unknown"
	}
	return m[1]
}

// moodleApprootDir maps a Moodle site's docroot (a symlink to <approot>/public, see internal/modules/moodle) to its backing app-root directory where config.php/admin/lib/ actually live, by reapplying moodle.siteSlug's domain/dot -> underscore substitution to find the sibling "<slug>_moodleapp" directory install.go created, without needing to resolve the symlink.
func moodleApprootDir(userContext, directory string) string {
	const wwwPrefix = "/var/www/html/"
	relPath := strings.TrimPrefix(directory, wwwPrefix)
	slug := strings.ReplaceAll(strings.ReplaceAll(relPath, "/", "_"), ".", "_")
	return "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/" + slug + "_moodleapp"
}

// extractMoodleDatabaseInfo parses the $CFG->dbname/dbuser/dbpass/dbhost/prefix plain-variable assignments out of the approot's config.php - not reachable via the docroot symlink, which only leads to public/config.php, a thin shim, not the real one.
var moodleDBFields = []cmsDBField{
	{"database_name", regexp.MustCompile(`CFG->dbname\s*=\s*'([^']*)'`)},
	{"database_user", regexp.MustCompile(`CFG->dbuser\s*=\s*'([^']*)'`)},
	{"database_password", regexp.MustCompile(`CFG->dbpass\s*=\s*'([^']*)'`)},
	{"database_host", regexp.MustCompile(`CFG->dbhost\s*=\s*'([^']*)'`)},
	{"database_prefix", regexp.MustCompile(`CFG->prefix\s*=\s*'([^']*)'`)},
}

func extractMoodleDatabaseInfo(userContext, directory string) map[string]string {
	const wwwPrefix = "/var/www/html/"
	if !strings.HasPrefix(directory, wwwPrefix) {
		return nil
	}
	configPath := filepath.Join(moodleApprootDir(userContext, directory), "config.php")
	return readCMSConfig(configPath, "config.php", moodleDBFields, nil)
}

// ojsApprootDir maps an OJS site's docroot (a symlink to a sibling "<slug>_ojsapp" dir, see internal/modules/ojs) to that backing app-root directory where config.inc.php lives - duplicated locally from ojs.ojsApprootDir/siteSlug (unexported there) per this codebase's per-module-helper-duplication convention.
func ojsApprootDir(userContext, directory string) string {
	const wwwPrefix = "/var/www/html/"
	relPath := strings.TrimPrefix(directory, wwwPrefix)
	slug := strings.ReplaceAll(strings.ReplaceAll(relPath, "/", "_"), ".", "_")
	return "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/" + slug + "_ojsapp"
}

// ojsDBFields parses the INI-style "key = value" lines under config.inc.php's [database] section, not a PHP $CFG->/$wgDB-style assignment file like every other CMS module - values may or may not be double-quoted depending on how the CLI installer wrote them, so the pattern strips the optional trailing quotes itself.
var ojsDBFields = []cmsDBField{
	{"database_name", regexp.MustCompile(`(?m)^name\s*=\s*"?([^"\r\n]*)"?\s*$`)},
	{"database_user", regexp.MustCompile(`(?m)^username\s*=\s*"?([^"\r\n]*)"?\s*$`)},
	{"database_password", regexp.MustCompile(`(?m)^password\s*=\s*"?([^"\r\n]*)"?\s*$`)},
	{"database_host", regexp.MustCompile(`(?m)^host\s*=\s*"?([^"\r\n]*)"?\s*$`)},
}

func extractOJSDatabaseInfo(userContext, directory string) map[string]string {
	const wwwPrefix = "/var/www/html/"
	if !strings.HasPrefix(directory, wwwPrefix) {
		return nil
	}
	configPath := filepath.Join(ojsApprootDir(userContext, directory), "config.inc.php")
	return readCMSConfig(configPath, "config.inc.php", ojsDBFields, nil)
}

// getMoodleVersion reads $release out of public/version.php, the human-readable "5.2.1+ (Build: 20260807)"-style string every Moodle release ships - $version is the internal numeric build timestamp, not a human version, and version.php lives under public/, unlike config.php.
func getMoodleVersion(userContext, directory string) string {
	content, err := tenantfs.ReadFile(filepath.Join(moodleApprootDir(userContext, directory), "public", "version.php"))
	if err != nil {
		return "Unknown"
	}
	m := regexp.MustCompile(`\$release\s*=\s*'([^']*)'`).FindStringSubmatch(string(content))
	if m == nil {
		return "Unknown"
	}
	return m[1]
}

// extractMediaWikiDatabaseInfo parses the $wgDBname/$wgDBuser/$wgDBpassword/$wgDBserver/$wgDBprefix plain-variable assignments out of the docroot's LocalSettings.php - MediaWiki is installed flat (no approot/public split like Moodle), so this reads directly from directory, mirroring extractJoomlaDatabaseInfo's shape.
var mediaWikiDBFields = []cmsDBField{
	{"database_name", regexp.MustCompile(`\$wgDBname\s*=\s*"([^"]*)"`)},
	{"database_user", regexp.MustCompile(`\$wgDBuser\s*=\s*"([^"]*)"`)},
	{"database_password", regexp.MustCompile(`\$wgDBpassword\s*=\s*"([^"]*)"`)},
	{"database_host", regexp.MustCompile(`\$wgDBserver\s*=\s*"([^"]*)"`)},
	{"database_prefix", regexp.MustCompile(`\$wgDBprefix\s*=\s*"([^"]*)"`)},
}

func extractMediaWikiDatabaseInfo(userContext, directory string) map[string]string {
	mappedDir, ok := cmsMappedDir(userContext, directory)
	if !ok {
		return nil
	}
	return readCMSConfig(filepath.Join(mappedDir, "LocalSettings.php"), "LocalSettings.php", mediaWikiDBFields, nil)
}

// getMediaWikiVersion reads the $wgVersion constant out of includes/Defines.php - every MediaWiki release ships this.
func getMediaWikiVersion(userContext, directory string) string {
	const wwwPrefix = "/var/www/html/"
	mappedDir := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/" + strings.TrimPrefix(directory, wwwPrefix)
	content, err := tenantfs.ReadFile(filepath.Join(mappedDir, "includes", "Defines.php"))
	if err != nil {
		return "Unknown"
	}
	m := regexp.MustCompile(`define\(\s*'MW_VERSION',\s*'([^']*)'\s*\)`).FindStringSubmatch(string(content))
	if m == nil {
		return "Unknown"
	}
	return m[1]
}

// getMySQLVersion resolves the running MySQL/MariaDB version, memoized for 1 hour since it changes only on upgrade; a failed lookup isn't cached, the database container may just not be up yet
func getMySQLVersion(a *appctx.App, r *http.Request, userContext string) string {
	ctx := r.Context()
	version, err := cache.Memoize(ctx, a.Cache, "get_mysql_version_ws:"+userContext, time.Hour, func() (string, error) {
		if v := webserver.GetEnvFileValue(userContext, "MYSQL_VERSION"); v != "" && v != "latest" {
			return v, nil
		}
		mysqlContainer := webserver.GetEnvFileValue(userContext, "MYSQL_TYPE")
		if mysqlContainer == "" {
			return "", errors.New("MYSQL_TYPE isn't set in .env")
		}
		argv := podmanmanager.PodmanArgv(userContext, "exec", mysqlContainer, mysqlContainer, "-V")
		out, err := podmanmanager.Command(ctx, userContext, argv).Output()
		if err != nil {
			return "", fmt.Errorf("%s -V: %w", mysqlContainer, err)
		}
		if v := parseDBVersion(string(out)); v != "" {
			return v, nil
		}
		return "", fmt.Errorf("%s -V printed no version", mysqlContainer)
	})
	if err != nil {
		log.Printf("WEBSITES - database version lookup for %s failed: %v", userContext, err)
		return "Version not found"
	}
	return version
}

// parseDBVersion pulls the server version out of `mysql -V` or `mariadb -V`
func parseDBVersion(out string) string {
	if m := regexp.MustCompile(`\d+\.\d+\.\d+`).FindString(out); m != "" {
		return m
	}
	if m := regexp.MustCompile(`(?i)mariadb from (\d+\.\d+\.\d+)`).FindStringSubmatch(out); m != nil {
		return "MariaDB " + m[1]
	}
	return ""
}

// wpInfoForSite resolves a WordPress site's database credentials, WP version, PHP version, and MySQL version - shared by handleWebsiteWPInfo and apiWPInfo, returns ok=false if the domain's docroot couldn't be found.
func wpInfoForSite(a *appctx.App, r *http.Request, userContext, siteName string) (map[string]any, bool) {
	ctx := r.Context()
	domainNameUsed, folderParam := splitDomainAndFolder(siteName)

	var docroot string
	row := a.DB.QueryRowContext(ctx, "SELECT docroot FROM domains WHERE domain_url = ?", domainNameUsed)
	if scanErr := row.Scan(&docroot); scanErr != nil {
		return nil, false
	}
	if folderParam != "" {
		docroot = docroot + "/" + folderParam
	}

	databaseInfo := extractDatabaseInfo(userContext, docroot)
	wpVersionFile := filepath.Join(docroot, "wp-includes", "version.php")
	wpVersion := getWPVersion(userContext, wpVersionFile)
	phpVersion := php.GetPHPVForDomain(ctx, a, userContext, domainNameUsed)
	mysqlVersion := getMySQLVersion(a, r, userContext)

	return map[string]any{
		"database_info": databaseInfo, "wp_version": wpVersion,
		"php_version": phpVersion, "mysql_version": mysqlVersion,
	}, true
}

// handleWebsiteWPInfo returns a WordPress site's database credentials, WP version, PHP version, and MySQL version for the site-manager info panel.
func handleWebsiteWPInfo(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	siteName := r.PathValue("site_name")
	domainNameUsed, _ := splitDomainAndFolder(siteName)

	if !a.CheckDomainBelongsToUser(ctx, userID, domainNameUsed) {
		http.Error(w, "You do not own this domain.", http.StatusForbidden)
		return
	}

	info, ok := wpInfoForSite(a, r, userContext, siteName)
	if !ok {
		web.FlashRedirect(a, w, r, "error", "Unable to detect docroot for the domain.", "/sites")
		return
	}

	web.WriteJSON(w, http.StatusOK, info)
}

// ---------------------- DISTINCT WP-CLI PASSTHROUGH ---------------------- //
// distinct from the WordPress module's own /wp-cli/<action>: this one is scoped to the site-manager single-page's general/debug/update-preferences UI

var wsAllowedWPCLIActions = map[string]bool{
	"site_info": true, "update_debug": true, "update_site_information": true,
	"update_now": true, "update_update_preferences": true, "debug_info": true, "update_info": true,
}

// these change the site, so the panel UI has to POST them with its CSRF token (the token-auth API keeps GET)
var wsWriteWPCLIActions = map[string]bool{
	"update_debug": true, "update_site_information": true, "update_now": true, "update_update_preferences": true,
}

var wsDocrootSafeRE = regexp.MustCompile(`^[a-zA-Z0-9_/.-]+$`)

// handleWordPressWPCLI dispatches a scoped set of `wp` CLI actions (site info, debug flags, update preferences, ...) for the site-manager single-page UI.
func handleWordPressWPCLI(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	action := r.PathValue("action")
	if !wsAllowedWPCLIActions[action] {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid action"})
		return
	}
	if wsWriteWPCLIActions[action] && r.Method != http.MethodPost && !strings.HasPrefix(r.URL.Path, "/api/") {
		web.WriteJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "Method not allowed"})
		return
	}

	userID, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	// FormValue covers both the query string (API, reads) and the POSTed Debugging/Updates forms
	website := r.FormValue("website")
	if website == "" {
		website = r.FormValue("domain")
	}
	docroot := r.FormValue("docroot")

	if website == "" || docroot == "" {
		web.WriteJSON(w, http.StatusOK, map[string]string{"error": web.Tr(a, r, "Missing required parameters")})
		return
	}

	domainNameUsed, _ := splitDomainAndFolder(website)
	if !a.CheckDomainBelongsToUser(ctx, userID, domainNameUsed) {
		http.Error(w, "You do not own this domain.", http.StatusForbidden)
		return
	}

	if !wsDocrootSafeRE.MatchString(docroot) || strings.Contains(docroot, "..") {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid docroot"})
		return
	}

	webServer := webserver.GetEnvFileValue(userContext, "WEB_SERVER")
	isLitespeed := strings.Contains(strings.ToLower(webServer), "litespeed")
	phpContainer := webServer
	if !isLitespeed {
		phpContainer = "php-fpm-" + php.GetPHPVForDomain(ctx, a, userContext, domainNameUsed)
	}

	wpConfigFileInContainer := docroot + "/wp-config.php"
	wpConfigFile := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/" +
		strings.TrimPrefix(wpConfigFileInContainer, "/var/www/html/")

	wpBase := podmanmanager.BuildWPCLIBaseCommand(userContext, phpContainer)

	switch action {
	case "site_info":
		handleWPCLISiteInfo(a, w, r, userContext, wpConfigFile, docroot, wpBase)
	case "update_debug":
		handleWPCLIUpdateDebug(a, w, r, currentUsername, userContext, docroot, phpContainer, website, isLitespeed)
	case "update_site_information":
		handleWPCLIUpdateSiteInfo(a, w, r, currentUsername, userContext, wpConfigFile, docroot, wpBase, website)
	case "update_now":
		handleWPCLIUpdateNow(a, w, r, currentUsername, userContext, docroot, wpBase)
	case "update_update_preferences":
		handleWPCLIUpdatePreferences(a, w, r, currentUsername, userContext, docroot, phpContainer, isLitespeed)
	case "debug_info":
		handleWPCLIDebugInfo(a, w, r, userContext, wpConfigFile, docroot, wpBase)
	case "update_info":
		handleWPCLIUpdateInfo(a, w, r, userContext, wpConfigFile, docroot, wpBase)
	}
}

// wpGeneralOptions are the wp_options rows the general settings tab shows and saves
var wpGeneralOptions = []string{"siteurl", "home", "blogname", "blogdescription", "admin_email", "users_can_register", "default_ping_status", "blog_public"}

// readWPGeneralOptions reads wpGeneralOptions straight from the site's database, one query instead of a wp-cli boot per option
func readWPGeneralOptions(ctx context.Context, userContext, wpConfig string) (map[string]string, int, string) {
	dbNameMatch := regexp.MustCompile(`define\(\s*['"]DB_NAME['"]\s*,\s*['"]([^'"]+)['"]`).FindStringSubmatch(wpConfig)
	tablePrefixMatch := regexp.MustCompile(`\$table_prefix\s*=\s*['"]([^'"]+)['"]`).FindStringSubmatch(wpConfig)
	if dbNameMatch == nil || tablePrefixMatch == nil {
		return nil, http.StatusInternalServerError, "wp-config parse error"
	}
	dbName, tablePrefix := dbNameMatch[1], tablePrefixMatch[1]
	if !configDBNameRE.MatchString(dbName) || !tablePrefixSafeRE.MatchString(tablePrefix) {
		return nil, http.StatusBadRequest, "wp-config.php has an unsupported DB_NAME or table prefix"
	}

	rows, execErr := mysqlmanager.Exec(ctx, userContext,
		"SELECT option_name, option_value FROM `"+tablePrefix+"options` WHERE option_name IN ('"+strings.Join(wpGeneralOptions, "','")+"')", dbName)
	if execErr != nil {
		return nil, http.StatusInternalServerError, "Failed reading WordPress options: " + execErr.Error()
	}
	options := map[string]string{}
	for _, row := range rows {
		options[toStringCell(row[0])] = toStringCell(row[1])
	}
	return options, http.StatusOK, ""
}

func handleWPCLISiteInfo(a *appctx.App, w http.ResponseWriter, r *http.Request, userContext, wpConfigFile, docroot string, wpBase []string) {
	content, readErr := tenantfs.ReadFile(wpConfigFile)
	if readErr != nil {
		web.WriteJSON(w, http.StatusOK, wpCLIOptionListFallback(a, r, userContext, docroot, wpBase))
		return
	}
	options, status, errMsg := readWPGeneralOptions(r.Context(), userContext, string(content))
	if errMsg != "" {
		web.WriteJSON(w, status, map[string]string{"error": errMsg})
		return
	}
	web.WriteJSON(w, http.StatusOK, map[string]any{
		"success": true, "site_url": options["siteurl"], "home_url": options["home"],
		"site_name": options["blogname"], "tagline": options["blogdescription"], "admin_email": options["admin_email"],
		"registration_enabled": options["users_can_register"] == "1", "seo_indexing_enabled": options["blog_public"] == "1",
		"pingbacks_enabled": options["default_ping_status"] == "open",
	})
}

func wpCLIOptionListFallback(a *appctx.App, r *http.Request, userContext, docroot string, wpBase []string) map[string]any {
	argv := append(append([]string{}, wpBase...), "option", "list", "--format=json", "--path="+docroot, "--skip-themes", "--allow-root")
	out, err := podmanmanager.Command(r.Context(), userContext, argv).Output()
	if err != nil {
		return map[string]any{"error": err.Error()}
	}
	var result any
	_ = json.Unmarshal(out, &result)
	return map[string]any{"result": result}
}

func toStringCell(v any) string {
	switch t := v.(type) {
	case nil:
		return ""
	case string:
		return t
	case []byte:
		return string(t)
	default:
		return ""
	}
}

const wpCLIPHPEnvFlags = "php -d memory_limit=-1 -d open_basedir=none -d disable_functions= -d display_errors=0 -d error_log=/dev/null /usr/local/bin/wp config set"

// debugOptionsFrom reads the Debugging form's checkboxes, an unticked box isn't sent at all so it means off
func debugOptionsFrom(r *http.Request) map[string]string {
	opts := map[string]string{}
	for _, opt := range []string{"WP_DEBUG", "WP_DEBUG_LOG", "WP_DEBUG_DISPLAY", "SCRIPT_DEBUG", "SAVEQUERIES"} {
		opts[opt] = onOff(r.FormValue(opt))
	}
	return opts
}

func handleWPCLIUpdateDebug(a *appctx.App, w http.ResponseWriter, r *http.Request, currentUsername, userContext, docroot, phpContainer, website string, isLitespeed bool) {
	debugOptions := debugOptionsFrom(r)
	wpBaseCmd := wpCLIPHPEnvFlags + " --raw --type=constant --path=" + docroot + " --skip-themes --allow-root"
	var commands []string
	for _, opt := range []string{"WP_DEBUG", "WP_DEBUG_LOG", "WP_DEBUG_DISPLAY", "SCRIPT_DEBUG", "SAVEQUERIES"} {
		commands = append(commands, wpBaseCmd+" "+opt+" "+debugOptions[opt])
	}
	fullCmd := strings.Join(commands, " && ")
	argv := podmanmanager.PodmanArgv(userContext, "exec", phpContainer, "sh", "-c", fullCmd)
	if runErr := podmanmanager.Command(r.Context(), userContext, argv).Run(); runErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": runErr.Error()})
		return
	}
	// fpm only re-reads wp-config.php once a minute otherwise, so the change looked like it did nothing
	if !isLitespeed {
		reloadPHPFPMIn(r.Context(), userContext, phpContainer)
	}
	_ = logger.RecordUserAction(a.Config, currentUsername, "updated debug options for WordPress website "+website, reqip.ClientIP(r))
	web.WriteJSON(w, http.StatusOK, map[string]string{"message": web.Tr(a, r, "Debugging options updated successfully.")})
}

func onOff(v string) string {
	if strings.ToLower(v) == "on" {
		return "true"
	}
	return "false"
}

// siteInfoOptionsFrom reads the Options tab's fields from the POST body, the token-auth API and older pages still send them in the query string
func siteInfoOptionsFrom(r *http.Request) [][2]string {
	_ = r.ParseForm()
	var out [][2]string
	for _, opt := range wpGeneralOptions {
		if _, ok := r.Form[opt]; ok {
			out = append(out, [2]string{opt, r.Form.Get(opt)})
		}
	}
	return out
}

func handleWPCLIUpdateSiteInfo(a *appctx.App, w http.ResponseWriter, r *http.Request, currentUsername, userContext, wpConfigFile, docroot string, wpBase []string, website string) {
	// each wp option update is a podman exec plus a WordPress boot, so only run it for what actually changed, unreadable current values update everything like before
	var current map[string]string
	if content, readErr := tenantfs.ReadFile(wpConfigFile); readErr == nil {
		current, _, _ = readWPGeneralOptions(r.Context(), userContext, string(content))
	}
	for _, kv := range siteInfoOptionsFrom(r) {
		opt, value := kv[0], kv[1]
		if old, ok := current[opt]; ok && old == value {
			continue
		}
		argv := append(append([]string{}, wpBase...), "option", "update", opt, value, "--path="+docroot, "--skip-themes", "--allow-root")
		_ = podmanmanager.Command(r.Context(), userContext, argv).Run()
	}
	_ = logger.RecordUserAction(a.Config, currentUsername, "updated site information for WordPress website "+website, reqip.ClientIP(r))
	web.WriteJSON(w, http.StatusOK, map[string]string{"message": web.Tr(a, r, "General options saved successfully.")})
}

func handleWPCLIUpdateNow(a *appctx.App, w http.ResponseWriter, r *http.Request, currentUsername, userContext, docroot string, wpBase []string) {
	argv := append(append([]string{}, wpBase...), "core", "update", "--path="+docroot, "--skip-themes", "--allow-root")
	_ = logger.RecordUserAction(a.Config, currentUsername, "started core update for WordPress website in "+docroot, reqip.ClientIP(r))
	if runErr := podmanmanager.Command(r.Context(), userContext, argv).Run(); runErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": runErr.Error()})
		return
	}
	web.WriteJSON(w, http.StatusOK, map[string]string{"message": web.Tr(a, r, "WordPress updated successfully")})
}

// updatePrefsFrom reads the Updates form's radio buttons, defaulting to off when one isn't picked
func updatePrefsFrom(r *http.Request) map[string]string {
	get := func(key, def string) string {
		if v := r.FormValue(key); v != "" {
			return v
		}
		return def
	}
	return map[string]string{
		"WP_AUTO_UPDATE_PLUGINS": get("WP_AUTO_UPDATE_PLUGINS", "false"),
		"WP_AUTO_UPDATE_THEMES":  get("WP_AUTO_UPDATE_THEMES", "false"),
		"WP_AUTO_UPDATE_CORE":    get("WP_AUTO_UPDATE_CORE", "false"),
	}
}

func handleWPCLIUpdatePreferences(a *appctx.App, w http.ResponseWriter, r *http.Request, currentUsername, userContext, docroot, phpContainer string, isLitespeed bool) {
	if WPUpdatePrefsLocked(a.Config) {
		web.WriteJSON(w, http.StatusForbidden, map[string]string{"error": WPUpdatePrefsLockedMessage})
		return
	}
	updateOpts := updatePrefsFrom(r)
	allowedValues := map[string]map[string]bool{
		"WP_AUTO_UPDATE_PLUGINS": {"true": true, "false": true},
		"WP_AUTO_UPDATE_THEMES":  {"true": true, "false": true},
		"WP_AUTO_UPDATE_CORE":    {"true": true, "false": true, "minor": true},
	}
	for opt, value := range updateOpts {
		if !allowedValues[opt][value] {
			web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "Invalid value for %(option)s", "option", opt)})
			return
		}
	}

	var commands []string
	for _, opt := range []string{"WP_AUTO_UPDATE_PLUGINS", "WP_AUTO_UPDATE_THEMES", "WP_AUTO_UPDATE_CORE"} {
		value := updateOpts[opt]
		rawFlag := "--raw"
		if opt == "WP_AUTO_UPDATE_CORE" && value == "minor" {
			rawFlag = ""
		}
		wpBaseCmd := wpCLIPHPEnvFlags + " " + rawFlag + " --type=constant --path=" + docroot + " --skip-themes --allow-root"
		commands = append(commands, strings.TrimSpace(wpBaseCmd)+" "+opt+" "+value)
	}
	fullCmd := strings.Join(commands, " && ")
	argv := podmanmanager.PodmanArgv(userContext, "exec", phpContainer, "sh", "-c", fullCmd)
	if runErr := podmanmanager.Command(r.Context(), userContext, argv).Run(); runErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": runErr.Error()})
		return
	}
	if !isLitespeed {
		reloadPHPFPMIn(r.Context(), userContext, phpContainer)
	}
	_ = logger.RecordUserAction(a.Config, currentUsername, "edited auto-update preferences for WordPress website in "+docroot, reqip.ClientIP(r))
	web.WriteJSON(w, http.StatusOK, map[string]string{"message": web.Tr(a, r, "Update preferences saved successfully.")})
}

var defineBoolOrStringRE = regexp.MustCompile(`(?i)define\(\s*['"](?P<name>[^'"]+)['"]\s*,\s*(?P<value>true|false|['"][^'"]+['"])\s*\)\s*;`)

func handleWPCLIDebugInfo(a *appctx.App, w http.ResponseWriter, r *http.Request, userContext, wpConfigFile, docroot string, wpBase []string) {
	debugConstants := map[string]string{"WP_DEBUG": "false", "WP_DEBUG_LOG": "false", "WP_DEBUG_DISPLAY": "false", "SCRIPT_DEBUG": "false", "SAVEQUERIES": "false"}
	content, readErr := tenantfs.ReadFile(wpConfigFile)
	if readErr == nil {
		fillDefinesFromContent(string(content), debugConstants)
	} else {
		fillDefinesFromWPCLIConfigList(r, userContext, docroot, wpBase, debugConstants)
	}
	web.WriteJSON(w, http.StatusOK, debugConstants)
}

func handleWPCLIUpdateInfo(a *appctx.App, w http.ResponseWriter, r *http.Request, userContext, wpConfigFile, docroot string, wpBase []string) {
	updateConstants := map[string]string{"WP_AUTO_UPDATE_PLUGINS": "false", "WP_AUTO_UPDATE_THEMES": "false", "WP_AUTO_UPDATE_CORE": "minor"}
	content, readErr := tenantfs.ReadFile(wpConfigFile)
	if readErr == nil {
		fillDefinesFromContent(string(content), updateConstants)
	} else {
		fillDefinesFromWPCLIConfigList(r, userContext, docroot, wpBase, updateConstants)
	}
	// themes can't use a new page field without breaking on older panels, so they read the lock from here
	updateConstants["locked"] = strconv.FormatBool(WPUpdatePrefsLocked(a.Config))
	web.WriteJSON(w, http.StatusOK, updateConstants)
}

func fillDefinesFromContent(content string, constants map[string]string) {
	for _, m := range defineBoolOrStringRE.FindAllStringSubmatch(content, -1) {
		name := m[1]
		value := strings.ToLower(strings.Trim(m[2], `'"`))
		if _, ok := constants[name]; ok {
			constants[name] = value
		}
	}
}

func fillDefinesFromWPCLIConfigList(r *http.Request, userContext, docroot string, wpBase []string, constants map[string]string) {
	argv := append(append([]string{}, wpBase...), "config", "list", "--format=json", "--path="+docroot, "--skip-themes", "--allow-root")
	out, err := podmanmanager.Command(r.Context(), userContext, argv).Output()
	if err != nil {
		return
	}
	var configData []map[string]any
	if json.Unmarshal(out, &configData) != nil {
		return
	}
	for name := range constants {
		for _, cfg := range configData {
			if cfg["name"] == name {
				constants[name] = strings.ToLower(fmtValue(cfg["value"]))
				break
			}
		}
	}
}

func fmtValue(v any) string {
	switch t := v.(type) {
	case string:
		return t
	case bool:
		return strconv.FormatBool(t)
	case float64:
		return strconv.FormatFloat(t, 'f', -1, 64)
	default:
		return ""
	}
}
