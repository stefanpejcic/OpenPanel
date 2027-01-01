package wordpress

import (
	"context"
	"gist.github.com/stefanpejcic/openpanel/internal/core/siteurl"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/appkit"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/mysqlmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/paths"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/webserver"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/mysql"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/waf"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/websites"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// handleInstallPage renders the form, over the site limit only with a warning
func handleInstallPage(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	r = web.QuickContext(r)
	ctx := r.Context()
	userID, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	injectedData, _ := a.InjectData(ctx, userID)
	planID, _ := injectedData["hosting_plan"].(int)
	plan, _ := a.QueryPlanDetailsByID(ctx, planID)
	websitesLimit := web.AtoiDefault(plan.WebsitesLimit, 0)
	websiteCount, _ := appkit.CountUserWebsites(a, userID)

	if websitesLimit != 0 && websiteCount >= websitesLimit {
		if r.Method == http.MethodPost {
			w.Header().Set("Content-Type", "application/x-ndjson")
			flusher, canFlush := w.(http.Flusher)
			web.WriteNDJSON(w, flusher, canFlush, map[string]any{"error": web.Tr(a, r, "You have reached the maximum number of sites allowed.") + plan.UpgradeMessage()})
			return
		}
		web.Flash(a, w, r, "warning", web.Tr(a, r, "You have reached the maximum number of sites allowed.%(upgrade_message)s", "upgrade_message", plan.UpgradeMessage()))
	} else {
		mysqlVersion := webserver.GetEnvFileValue(userContext, "MYSQL_TYPE")
		if !docker.IsServiceRunning(ctx, userContext, mysqlVersion) {
			docker.StartOrStopContainer(ctx, userContext, mysqlVersion, "activate", "detached")
		}
		if r.Method == http.MethodPost {
			handleInstallStream(a, w, r)
			return
		}
	}

	domains, _ := a.AllDomainsForUser(ctx, userID)
	renderInstallPage(a, w, r, domains)
}

// handleInstallStream drives a WordPress install end to end, streaming NDJSON progress events to the client as each step completes.
func handleInstallStream(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	flusher, canFlush := w.(http.Flusher)
	emit := func(v map[string]any) { web.WriteNDJSON(w, flusher, canFlush, v) }

	ipAddress := reqip.ClientIP(r)
	domainID := r.FormValue("domain_id")

	mysqlVersion := webserver.GetEnvFileValue(userContext, "MYSQL_TYPE")
	webServer := webserver.GetEnvFileValue(userContext, "WEB_SERVER")

	// locked on the target folder, installs into other folders run at the same time and the plan limit counts the sites they will add
	lockTarget := appkit.InstallTargetByID(ctx, a, domainID, strings.ToLower(strings.ReplaceAll(r.FormValue("subdirectory"), " ", "")))
	if lockErr := appkit.BeginInstall(currentUsername, lockTarget, func(running int) error {
		return a.WebsitesLimitErrorPending(ctx, userID, running)
	}); lockErr != nil {
		emit(map[string]any{"error": lockErr.Error()})
		return
	}
	// every early return used to leave the lock behind and block scan/clone for minutes
	defer appkit.RemoveLockFile(currentUsername, lockTarget)

	dom, found, dbErr := appkit.LookupDomainByID(ctx, a, domainID)
	if dbErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "An error occurred fetching docroot for domain from database.")})
		return
	}
	if !found {
		emit(map[string]any{"error": web.Tr(a, r, "Domain not found")})
		return
	}
	selectedDomain := dom.DomainURL
	docroot := dom.Docroot.String
	phpVersion := dom.PHPVersion.String

	if !a.CheckDomainBelongsToUser(ctx, userID, selectedDomain) {
		emit(map[string]any{"error": web.Tr(a, r, "You do not own this domain.")})
		return
	}

	isLitespeed := strings.Contains(strings.ToLower(webServer), "litespeed")
	phpContainer := webServer
	if !isLitespeed {
		phpContainer = "php-fpm-" + phpVersion
	}

	if !docker.IsServiceRunning(ctx, userContext, phpContainer) {
		emit(map[string]any{"status": "Starting PHP container: " + phpContainer})
		docker.StartOrStopContainer(ctx, userContext, phpContainer, "activate", "detached")
	}

	adminEmail := web.FormOr(r, "admin_email", "admin@"+selectedDomain)
	websiteName := web.FormOr(r, "website_name", "My Blog")
	siteDescription := web.FormOr(r, "site_description", "My WordPress Blog")
	adminUsername := r.FormValue("admin_username")
	adminPassword := r.FormValue("admin_password")
	wordpressVersion := web.FormOr(r, "wordpress_version", "latest")
	subdirectory, subErr := paths.CleanSubdir(strings.ReplaceAll(strings.ToLower(r.FormValue("subdirectory")), " ", ""))
	if subErr != nil {
		emit(map[string]any{"error": subErr.Error()})
		return
	}
	// wp core install needs both, the wizard always sends them
	if strings.TrimSpace(adminUsername) == "" || adminPassword == "" {
		emit(map[string]any{"error": web.Tr(a, r, "Admin username and password are required.")})
		return
	}
	if msg := cmsapp.ValidateInstallForm(r.FormValue, cmsapp.PasswordStrength(a)); msg != "" {
		emit(map[string]any{"error": msg})
		return
	}
	dbName := strings.ToLower(r.FormValue("db_name"))
	if dbName == "" {
		dbName = generateRandomString(6)
	}
	dbUser := strings.ToLower(r.FormValue("db_user"))
	if dbUser == "" {
		dbUser = generateRandomString(6)
	}
	dbName = mysqlmanager.WithPrefix(a.Config, userContext, dbName)
	dbUser = mysqlmanager.WithPrefix(a.Config, userContext, dbUser)
	dbPassword := r.FormValue("db_password")
	if dbPassword == "" {
		dbPassword = generateRandomString(16)
	}
	prefix := r.FormValue("db_prefix")
	if prefix == "" {
		prefix = "wp_"
	}
	if !strings.HasSuffix(prefix, "_") {
		prefix += "_"
	}
	if msg := validateInstallInputs(wordpressVersion, dbName, dbUser, prefix); msg != "" {
		emit(map[string]any{"error": msg})
		return
	}
	// checked before anything is created so a gone profile doesn't leave a half-done site
	wpSet := strings.TrimSpace(r.FormValue("wp_set"))
	var wpProfile WPProfile
	if wpSet != "" && wpSet != wpSetNone {
		var ok bool
		if wpProfile, ok = loadWPProfile(wpSet); !ok {
			emit(map[string]any{"error": web.Tr(a, r, "The selected plugins and themes set no longer exists.")})
			return
		}
	}

	installPath := docroot
	if subdirectory != "" {
		installPath = docroot + "/" + subdirectory
		selectedDomain = selectedDomain + "/" + subdirectory
	}

	htmlVolume := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/"
	docrootWithoutWWW := strings.TrimPrefix(strings.TrimPrefix(installPath, "/var/www/html/"), "/")
	hostOSPath := filepath.Join(htmlVolume, docrootWithoutWWW)

	for _, fileName := range []string{".htaccess", "wp-config.php", "index.php"} {
		if _, statErr := tenantfs.Stat(filepath.Join(hostOSPath, fileName)); statErr == nil {
			emit(map[string]any{"error": web.Tr(a, r, "File %(file_name)s already exists in document root: %(install_path)s", "file_name", fileName, "install_path", installPath)})
			return
		}
	}

	if mkErr := tenantfs.MkdirAll(hostOSPath, 0o755); mkErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Error creating document root: %(error)s", "error", mkErr.Error())})
		return
	}

	archiveName := "wordpress-" + wordpressVersion + ".tar.gz"
	archiveDir := "/etc/openpanel/wordpress/archives"
	archivePath := filepath.Join(archiveDir, archiveName)
	info, statErr := tenantfs.Stat(archivePath)
	if statErr != nil || archiveOutdated(wordpressVersion, info.ModTime(), time.Now()) {
		downloadURL := "https://wordpress.org/" + archiveName
		emit(map[string]any{"status": "Downloading " + downloadURL})
		_ = tenantfs.MkdirAll(archiveDir, 0o755)
		if runErr := downloadArchive(ctx, downloadURL, archivePath); runErr != nil {
			if statErr != nil {
				emit(map[string]any{"error": web.Tr(a, r, "Error downloading WordPress: %(error)s", "error", runErr.Error())})
				return
			}
			emit(map[string]any{"status": "Using existing archive " + archivePath})
		}
	} else {
		emit(map[string]any{"status": "Using existing archive " + archivePath})
	}

	// read from the archive, so a release that can't run or doesn't fit is refused before anything is unpacked
	if facts, factsErr := inspectArchive(archivePath); factsErr == nil {
		checkPHP := phpVersion
		if isLitespeed {
			checkPHP = ""
		}
		freeKB, freeInodes := quotaRoom(userContext)
		if msg := installBlockedReason(a, r, facts, checkPHP, freeKB, freeInodes); msg != "" {
			emit(map[string]any{"error": msg})
			if subdirectory != "" {
				// only goes when it is still empty
				_ = tenantfs.Remove(hostOSPath)
			}
			return
		}
	}

	emit(map[string]any{"status": "Extracting files to " + installPath})
	if runErr := tenantfs.ExtractTar(ctx, archivePath, hostOSPath, 1); runErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Error extracting WordPress archive: %(error)s", "error", runErr.Error())})
		emitCleanupFiles(hostOSPath, emit)
		return
	}

	emit(map[string]any{"status": "Creating .htaccess file for WordPress permalinks"})
	htaccessContent, htErr := loadHtaccess(webServer)
	if htErr != nil {
		emit(map[string]any{"error": htErr.Error()})
		emitCleanupFiles(hostOSPath, emit)
		return
	}
	_ = tenantfs.WriteFile(filepath.Join(hostOSPath, ".htaccess"), []byte(htaccessContent), 0o644)

	emit(map[string]any{"status": "Writing database logins to wp-config.php"})
	wpConfigFile := filepath.Join(hostOSPath, "wp-config.php")
	wpConfigSampleFile := filepath.Join(hostOSPath, "wp-config-sample.php")
	if copyErr := copyFile(wpConfigSampleFile, wpConfigFile); copyErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Error creating wp-config.php: %(error)s", "error", copyErr.Error())})
		emitCleanupFiles(hostOSPath, emit)
		return
	}

	content, _ := tenantfs.ReadFile(wpConfigFile)
	strContent := string(content)
	strContent = strings.Replace(strContent, "database_name_here", dbName, 1)
	strContent = strings.Replace(strContent, "localhost", mysql.AppDBHost(userContext, mysqlVersion), 1)
	strContent = strings.Replace(strContent, "username_here", dbUser, 1)
	strContent = strings.Replace(strContent, "password_here", cmsapp.EscapePHPSingleQuoted(dbPassword), 1)
	strContent = tablePrefixRE.ReplaceAllString(strContent, "${1}"+prefix+"${2}")
	_ = tenantfs.WriteFile(wpConfigFile, []byte(strContent), 0o644)

	emit(map[string]any{"status": "Shuffling WordPress Salts in wp-config.php file"})
	writeSaltsLocally(wpConfigFile)

	muPluginSrc := "/etc/openpanel/wordpress/mu-plugin.php"
	muPluginDestDir := filepath.Join(hostOSPath, "wp-content", "mu-plugins")
	_ = tenantfs.MkdirAll(muPluginDestDir, 0o755)
	if _, statErr := tenantfs.Stat(muPluginSrc); statErr == nil {
		if copyErr := copyFile(muPluginSrc, filepath.Join(muPluginDestDir, "mu-plugin.php")); copyErr == nil {
			forceSSLAdmin(hostOSPath, siteurl.Secure(selectedDomain))
			emit(map[string]any{"status": "Added mu-plugin to force HTTPS for wp-admin behind Varnish."})
		}
	}

	if isLitespeed {
		setFSMethod(wpConfigFile, emit)
	}

	emit(map[string]any{"status": "Setting files permissions and owner to '" + userContext + "'"})
	if uid, uidErr := podmanmanager.GetUID(userContext); uidErr == nil {
		_ = tenantfs.ChownR(hostOSPath, uid, uid)
	}

	if isLitespeed {
		emit(map[string]any{"status": "Fixing file permissions for OpenLiteSpeed"})
		execPrefix := podmanmanager.PodmanArgv(userContext, "exec", phpContainer)
		for _, wpDir := range []string{filepath.Join("wp-content", "upgrade"), filepath.Join("wp-content", "uploads")} {
			_ = podmanmanager.Command(ctx, userContext, append(append([]string{}, execPrefix...), "mkdir", "-p", filepath.Join(installPath, wpDir))).Run()
		}
		_ = podmanmanager.Command(ctx, userContext, append(append([]string{}, execPrefix...), "chown", "-R", "root:nogroup", installPath)).Run()
		_ = podmanmanager.Command(ctx, userContext, append(append([]string{}, execPrefix...), "find", installPath, "-type", "d", "-exec", "chmod", "2775", "{}", "+")).Run()
		_ = podmanmanager.Command(ctx, userContext, append(append([]string{}, execPrefix...), "find", installPath, "-type", "f", "-exec", "chmod", "664", "{}", "+")).Run()
	}

	if waitForWPAvailable(ctx, userContext, phpContainer) {
		emit(map[string]any{"status": "PHP container is running and WP-CLI is functional, starting process.."})
	} else {
		emit(map[string]any{"status": "WP-CLI not available or the " + phpContainer + " container not running."})
		emitCleanupFiles(hostOSPath, emit)
		return
	}

	emit(map[string]any{"status": "Testing database connection.."})
	if !mysql.CheckMySQLInsideContainer(ctx, userContext, true) {
		emit(map[string]any{"status": "Checking " + mysqlVersion + " container status.."})
		if !mysql.CheckMySQLNotTemporary(ctx, userContext, mysqlVersion) {
			emit(map[string]any{"status": "Error: The " + mysqlVersion + " container is either not running or still initializing. Please ensure your plan has sufficient resources to start the service."})
			emitCleanupFiles(hostOSPath, emit)
			return
		}
	} else {
		emit(map[string]any{"status": mysqlVersion + " container is healthy, proceeding with database operations.."})
	}

	if mysql.DatabaseLimitReached(ctx, a, userID, currentUsername, userContext) {
		emit(map[string]any{"error": web.Tr(a, r, "You have reached the maximum number of databases allowed on your plan.") + a.UpgradeMessageForUser(ctx, userID)})
		emitCleanupFiles(hostOSPath, emit)
		return
	}

	emit(map[string]any{"status": "Creating database " + dbName + " and user " + dbUser})
	const dbHost = "%"
	queries := []string{
		"CREATE DATABASE IF NOT EXISTS `" + dbName + "`",
		"CREATE USER IF NOT EXISTS '" + dbUser + "'@'" + dbHost + "' IDENTIFIED BY '" + escapeMySQLString(dbPassword) + "'",
		"GRANT ALL PRIVILEGES ON `" + dbName + "`.* TO '" + dbUser + "'@'%'",
		"FLUSH PRIVILEGES",
	}
	var dbCreateErr error
	for _, q := range queries {
		if _, execErr := mysqlmanager.Exec(ctx, userContext, q, ""); execErr != nil {
			dbCreateErr = execErr
			break
		}
	}
	if dbCreateErr != nil {
		appkit.InvalidateMySQLCaches(ctx, a, userContext, currentUsername)
		emit(map[string]any{"error": web.Tr(a, r, "Error creating MySQL database and user: %(error)s", "error", dbCreateErr.Error())})
		emitCleanupFiles(hostOSPath, emit)
		emitCleanupDatabase(ctx, userContext, mysqlVersion, dbName, dbUser, dbHost, emit)
		return
	}
	appkit.InvalidateMySQLCaches(ctx, a, userContext, currentUsername)

	emit(map[string]any{"status": "Importing WordPress tables in the database"})
	wpBaseCmd := podmanmanager.BuildWPCLIBaseCommand(userContext, phpContainer)
	installArgv := append(append([]string{}, wpBaseCmd...), "core", "install",
		"--url="+siteurl.Of(selectedDomain), "--title="+websiteName, "--admin_user="+adminUsername,
		"--admin_password="+adminPassword, "--admin_email="+adminEmail, "--path="+installPath, "--allow-root")

	// a just created database or php container can take a few seconds, retried every 2s instead of one retry after 10s
	out, runErr := podmanmanager.Command(ctx, userContext, installArgv).CombinedOutput()
	for attempt := 0; runErr != nil && attempt < 5; attempt++ {
		time.Sleep(2 * time.Second)
		out, runErr = podmanmanager.Command(ctx, userContext, installArgv).CombinedOutput()
	}
	if runErr != nil {
		reason := runErr.Error()
		if line := wpErrorLine(string(out)); line != "" {
			reason = line
		}
		emit(map[string]any{"error": web.Tr(a, r, "Error running wp core install: %(error)s", "error", reason)})
		emitCleanupFiles(hostOSPath, emit)
		emitCleanupDatabase(ctx, userContext, mysqlVersion, dbName, dbUser, dbHost, emit)
		return
	}

	var wpEvalParts []string
	if isLitespeed {
		wpEvalParts = append(wpEvalParts, "wp_rewrite_structure( '/%postname%/' );")
		emit(map[string]any{"status": "Setting pretty permalinks for WordPress"})
	}
	if siteDescription != "" {
		// escaping only quotes let a trailing backslash break out of the PHP string
		escaped := cmsapp.EscapePHPSingleQuoted(siteDescription)
		wpEvalParts = append(wpEvalParts, "update_option( 'blogdescription', '"+escaped+"' );")
		emit(map[string]any{"status": "Setting site tagline to '" + siteDescription + "'"})
	}
	if len(wpEvalParts) > 0 {
		evalArgv := append(append([]string{}, wpBaseCmd...), "eval", strings.Join(wpEvalParts, "; "), "--path="+installPath, "--allow-root")
		_ = podmanmanager.Command(ctx, userContext, evalArgv).Run()
	}

	addHighPerformanceKeys(a, r, userContext, dbName, prefix, emit)

	emit(map[string]any{"status": "Enabling auto-login from SiteManager"})

	emit(map[string]any{"status": "Checking for server-wide or user provided themes and plugins sets to be installed"})
	switch {
	case wpSet == wpSetNone:
		emit(map[string]any{"status": "Skipping plugins and themes sets, clean install was selected"})
	case wpProfile.Slug != "":
		emit(map[string]any{"status": "Using the '" + wpProfile.Name + "' plugins and themes set"})
		installSetItems(ctx, userContext, wpBaseCmd, installPath, wpProfile.Plugins, "plugin", emit)
		installSetItems(ctx, userContext, wpBaseCmd, installPath, wpProfile.Themes, "theme", emit)
	default:
		systemWidePlugins := "/etc/openpanel/wordpress/sets/plugins.txt"
		systemWideThemes := "/etc/openpanel/wordpress/sets/themes.txt"
		userPlugins := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/wpcli_plugins.txt"
		userThemes := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/wpcli_themes.txt"

		pluginFile := systemWidePlugins
		if _, statErr := tenantfs.Stat(userPlugins); statErr == nil {
			pluginFile = userPlugins
		}
		themeFile := systemWideThemes
		if _, statErr := tenantfs.Stat(userThemes); statErr == nil {
			themeFile = userThemes
		}
		processInstallSet(ctx, userContext, wpBaseCmd, installPath, pluginFile, "plugin", emit)
		processInstallSet(ctx, userContext, wpBaseCmd, installPath, themeFile, "theme", emit)
	}
	applyUpdateDefaults(ctx, userContext, wpBaseCmd, installPath, websites.WPUpdateDefaultArgs(a.Config), emit)

	emit(map[string]any{"status": "Saving website information to SiteManager"})
	if _, insertErr := a.DB.ExecContext(ctx,
		"INSERT INTO sites (site_name, domain_id, admin_email, version, type) VALUES (?, ?, ?, ?, ?)",
		selectedDomain, domainID, adminEmail, installedWordPressVersion(hostOSPath, wordpressVersion), "wordpress"); insertErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "WordPress installed, but error occurred while saving data to WP Manager: %(error)s", "error", insertErr.Error())})
		return
	}
	_ = a.Cache.Delete(ctx, "get_user_websites:"+strconv.Itoa(userID))
	websites.TriggerScreenshotGeneration(a, selectedDomain)
	waf.EnableProfileForNewSite(a, selectedDomain, "wordpress")

	if isLitespeed {
		emit(map[string]any{"status": "Reloading " + phpContainer + " to apply rewrite rules from .htaccess file"})
		_ = webserver.ReloadWebserver(ctx, userContext, phpContainer)
	}

	_ = logger.RecordUserAction(a.Config, currentUsername, "installed WordPress on domain "+selectedDomain, ipAddress)
	// page stays put and shows these, so no flash here or it'd pop up again on the next page
	emit(map[string]any{
		"status":         "WordPress installation completed!",
		"domain":         selectedDomain,
		"site_url":       siteurl.Of(selectedDomain),
		"admin_url":      siteurl.Of(selectedDomain) + "/wp-admin",
		"admin_username": adminUsername,
		"admin_email":    adminEmail,
		"db_name":        dbName,
		"db_user":        dbUser,
	})
}

var tablePrefixRE = regexp.MustCompile(`(\$table_prefix\s*=\s*')[^']*(';)`)

func escapeMySQLString(value string) string {
	value = strings.ReplaceAll(value, `\`, `\\`)
	value = strings.ReplaceAll(value, `'`, `\'`)
	return value
}

// wordpressVersionRE keeps the version a plain release name, it ends up in the archive path so a "/" or ".." would pick any .tar.gz on the host
var wordpressVersionRE = regexp.MustCompile(`^(latest|[0-9]+(\.[0-9]+)*(-[A-Za-z0-9]+)?)$`)

// validateInstallInputs returns an error message for install form values that get spliced into paths, SQL or wp-config.php
func validateInstallInputs(version, dbName, dbUser, prefix string) string {
	switch {
	case !wordpressVersionRE.MatchString(version):
		return "Invalid WordPress version."
	case !validateDB(dbName):
		return "Invalid database name: only letters, numbers and underscores are allowed."
	case !validateDB(dbUser):
		return "Invalid database user: only letters, numbers and underscores are allowed."
	case !tablePrefixSafeRE.MatchString(prefix):
		return "Invalid table prefix: only letters, numbers and underscores are allowed."
	}
	return ""
}

// installBlockedReason says why this release can't be installed (old PHP, no space), checked before anything is unpacked
func installBlockedReason(a *appctx.App, r *http.Request, facts archiveFacts, phpVersion string, freeKB, freeInodes int64) string {
	switch installBlock(facts, phpVersion, freeKB, freeInodes) {
	case blockPHP:
		wp := facts.Version
		if wp == "" {
			wp = "this release"
		}
		return web.Tr(a, r, "WordPress %(wordpress)s needs PHP %(required)s or newer and this domain runs PHP %(current)s. Change the PHP version of the domain, or pick an older WordPress release.",
			"wordpress", wp, "required", facts.RequiredPHP, "current", phpVersion)
	case blockDisk:
		return web.Tr(a, r, "Not enough disk space: WordPress needs about %(needed)s MB and the account has %(free)s MB left.",
			"needed", strconv.FormatInt((facts.neededKB()+1023)/1024, 10), "free", strconv.FormatInt(freeKB/1024, 10))
	case blockInodes:
		return web.Tr(a, r, "Not enough inodes: WordPress has %(needed)s files and folders and the account can create %(free)s more.",
			"needed", strconv.FormatInt(facts.Entries, 10), "free", strconv.FormatInt(freeInodes, 10))
	}
	return ""
}

// latestArchiveMaxAge is how long the "latest" archive is reused, a numbered release never changes
const latestArchiveMaxAge = 6 * time.Hour

func archiveOutdated(version string, downloaded, now time.Time) bool {
	return version == "latest" && now.Sub(downloaded) > latestArchiveMaxAge
}

// downloadArchive goes through a temporary file, so a failed or parallel download never leaves half an archive for the next installs
func downloadArchive(ctx context.Context, url, dest string) error {
	tmp, err := os.CreateTemp(filepath.Dir(dest), ".download-*")
	if err != nil {
		return err
	}
	_ = tmp.Close()
	defer os.Remove(tmp.Name())
	if err := exec.CommandContext(ctx, "wget", "-q", "-O", tmp.Name(), url).Run(); err != nil {
		return err
	}
	if err := os.Chmod(tmp.Name(), 0o644); err != nil {
		return err
	}
	// wget can set the release date, archiveOutdated needs the time of the download
	now := time.Now()
	if err := os.Chtimes(tmp.Name(), now, now); err != nil {
		return err
	}
	return os.Rename(tmp.Name(), dest)
}

// wpErrorLine picks the line of wp-cli's output that says what went wrong. Only that line: a PHP stack trace under it can hold the arguments, with the admin password
func wpErrorLine(out string) string {
	for _, line := range strings.Split(out, "\n") {
		line = strings.TrimSpace(line)
		if strings.HasPrefix(line, "Error:") || strings.Contains(line, "Fatal error:") || strings.Contains(line, "Parse error:") {
			if r := []rune(line); len(r) > 300 {
				line = string(r[:300]) + "..."
			}
			return line
		}
	}
	return ""
}

func emitCleanupFiles(hostOSPath string, emit func(map[string]any)) {
	var deleted, failed []string
	for _, item := range wordpressFiles {
		itemPath := filepath.Join(hostOSPath, item)
		info, statErr := tenantfs.Lstat(itemPath)
		if statErr != nil {
			continue
		}
		var rmErr error
		if info.IsDir() {
			rmErr = tenantfs.RemoveAll(itemPath)
		} else {
			rmErr = tenantfs.Remove(itemPath)
		}
		if rmErr != nil {
			failed = append(failed, item+": "+rmErr.Error())
		} else {
			deleted = append(deleted, item)
		}
	}
	if len(deleted) == 0 && len(failed) == 0 {
		emit(map[string]any{"status": "No WordPress files found to delete."})
		return
	}
	msg := map[string]any{"status": "Files cleanup completed."}
	if len(deleted) > 0 {
		msg["deleted"] = deleted
	}
	if len(failed) > 0 {
		msg["failed"] = failed
	}
	emit(msg)
}

func emitCleanupDatabase(ctx context.Context, userContext, mysqlVersion, dbName, dbUser, dbHost string, emit func(map[string]any)) {
	if _, execErr := mysqlmanager.Exec(ctx, userContext, "DROP DATABASE IF EXISTS `"+dbName+"`", ""); execErr != nil {
		emit(map[string]any{"error": "Cleanup: failed to drop database/user: " + execErr.Error()})
		return
	}
	if _, execErr := mysqlmanager.Exec(ctx, userContext, "DROP USER IF EXISTS '"+dbUser+"'@'"+dbHost+"'", ""); execErr != nil {
		emit(map[string]any{"error": "Cleanup: failed to drop database/user: " + execErr.Error()})
		return
	}
	emit(map[string]any{"status": "Cleanup: dropped database `" + dbName + "` and user `" + dbUser + "`"})
}

// loadHtaccess returns the stock .htaccess contents for the given web server type.
func loadHtaccess(webServerType string) (string, error) {
	path := "/etc/openpanel/wordpress/htaccess/apache.htaccess"
	if strings.Contains(strings.ToLower(webServerType), "litespeed") {
		path = "/etc/openpanel/wordpress/htaccess/litespeed.htaccess"
	}
	content, err := tenantfs.ReadFile(path)
	if err != nil {
		return "", err
	}
	return string(content), nil
}

func setFSMethod(wpConfigFile string, emit func(map[string]any)) {
	content, err := tenantfs.ReadFile(wpConfigFile)
	if err != nil {
		emit(map[string]any{"status": "Error specifying FS_METHOD in wp-config.php"})
		return
	}
	if strings.Contains(string(content), "FS_METHOD") {
		return
	}
	const marker = "/* That's all, stop editing! Happy publishing. */"
	idx := strings.Index(string(content), marker)
	if idx == -1 {
		return
	}
	updated := string(content)[:idx] + "define( 'FS_METHOD', 'direct' );\n" + string(content)[idx:]
	if writeErr := tenantfs.WriteFile(wpConfigFile, []byte(updated), 0o644); writeErr != nil {
		emit(map[string]any{"status": "Error specifying FS_METHOD in wp-config.php"})
		return
	}
	emit(map[string]any{"status": "Set FS_METHOD 'direct' in wp-config.php file."})
}

const saltsAlphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()-_ []{}<>~`+=,.;:/?|"

// generateSaltsLocally generates a fresh set of WordPress auth keys/salts locally, without calling the WordPress.org secret-key API.
func generateSaltsLocally() string {
	keys := []string{"AUTH_KEY", "SECURE_AUTH_KEY", "LOGGED_IN_KEY", "NONCE_KEY", "AUTH_SALT", "SECURE_AUTH_SALT", "LOGGED_IN_SALT", "NONCE_SALT"}
	var lines []string
	for _, key := range keys {
		salt := generateRandomStringFromAlphabet(64, saltsAlphabet)
		lines = append(lines, "define( '"+key+"', '"+salt+"' );")
	}
	return strings.Join(lines, "\n")
}

var saltsBlockRE = regexp.MustCompile(`(?s)/\*\*#@\+.*?\*\*#@-\*/`)

// writeSaltsLocally replaces the salts block in wp-config.php with a freshly generated set.
func writeSaltsLocally(wpConfigPath string) {
	newSalts := generateSaltsLocally()
	content, err := tenantfs.ReadFile(wpConfigPath)
	if err != nil {
		return
	}
	_ = tenantfs.WriteFile(wpConfigPath, []byte(withSalts(string(content), newSalts)), 0o644)
}

// withSalts puts the keys in literally, a $ in one is not a regexp group, and closes the comment above them, an open one hides the keys from PHP
func withSalts(config, salts string) string {
	return saltsBlockRE.ReplaceAllLiteralString(config, "/**#@+*/\n"+salts+"\n/**#@-*/")
}

// waitForWPAvailable polls until WP-CLI reports the install is usable inside the container (30s timeout, 5s interval).
func waitForWPAvailable(ctx context.Context, userContext, phpContainer string) bool {
	const timeout = 30 * time.Second
	const interval = 5 * time.Second
	deadline := time.Now().Add(timeout)
	for {
		if isWPAvailableInContainer(ctx, userContext, phpContainer) {
			return true
		}
		if time.Now().After(deadline) {
			return false
		}
		time.Sleep(interval)
	}
}

func isWPAvailableInContainer(ctx context.Context, userContext, phpContainer string) bool {
	argv := append(append([]string{}, podmanmanager.BuildWPCLIBaseCommand(userContext, phpContainer)...), "--info")
	return podmanmanager.Command(ctx, userContext, argv).Run() == nil
}

// processInstallSet installs every plugin/theme slug listed (one per line) in filePath, activating/forcing each.
func processInstallSet(ctx context.Context, userContext string, wpBaseCmd []string, installPath, filePath, wpType string, emit func(map[string]any)) {
	content, err := tenantfs.ReadFile(filePath)
	if err != nil {
		return
	}
	installSetItems(ctx, userContext, wpBaseCmd, installPath, strings.Split(string(content), "\n"), wpType, emit)
}

// applyUpdateDefaults writes the admin's auto-update preferences to the new site's wp-config.php, a failure doesn't fail the install
func applyUpdateDefaults(ctx context.Context, userContext string, wpBaseCmd []string, installPath string, sets [][]string, emit func(map[string]any)) {
	if len(sets) == 0 {
		return
	}
	emit(map[string]any{"status": "Setting automatic update preferences"})
	for _, set := range sets {
		argv := append(append(append([]string{}, wpBaseCmd...), set...), "--skip-plugins", "--skip-themes", "--path="+installPath, "--allow-root")
		if out, runErr := podmanmanager.Command(ctx, userContext, argv).CombinedOutput(); runErr != nil {
			log.Printf("WORDPRESS - couldn't set %s for %s: %v: %s", set[2], installPath, runErr, strings.TrimSpace(string(out)))
		}
	}
}

// installSetItems installs and activates each plugin/theme slug or zip url
func installSetItems(ctx context.Context, userContext string, wpBaseCmd []string, installPath string, items []string, wpType string, emit func(map[string]any)) {
	for _, item := range items {
		item = strings.TrimSpace(item)
		if item == "" || strings.HasPrefix(item, "#") {
			continue
		}
		emit(map[string]any{"status": "Installing " + wpType + ": " + item})
		argv := append(append([]string{}, wpBaseCmd...), wpType, "install", item, "--activate", "--force", "--skip-themes", "--path="+installPath, "--allow-root")
		out, runErr := podmanmanager.Command(ctx, userContext, argv).CombinedOutput()
		if runErr == nil {
			emit(map[string]any{"status": strings.ToUpper(wpType[:1]) + wpType[1:] + " '" + item + "' installed successfully."})
		} else {
			emit(map[string]any{"status": "Failed to install " + wpType + " '" + item + "'.", "error": strings.TrimSpace(string(out))})
		}
	}
}

var forceSSLAdminRE = regexp.MustCompile(`(define\(\s*['"]FORCE_SSL_ADMIN['"]\s*,\s*)(?i:true|false)(\s*\))`)

// forceSSLAdmin sets FORCE_SSL_ADMIN in the site's copy of our mu-plugin, with it on nobody can log in to a .onion site, https isn't open there
func forceSSLAdmin(hostPath string, on bool) {
	file := filepath.Join(hostPath, "wp-content", "mu-plugins", "mu-plugin.php")
	data, err := tenantfs.ReadFile(file)
	if err != nil {
		return
	}
	if out := forceSSLAdminRE.ReplaceAll(data, []byte("${1}"+strconv.FormatBool(on)+"${2}")); string(out) != string(data) {
		_ = tenantfs.WriteFile(file, out, 0o644)
	}
}

func copyFile(src, dst string) error {
	data, err := tenantfs.ReadFile(src)
	if err != nil {
		return err
	}
	return tenantfs.WriteFile(dst, data, 0o644)
}

var wpVersionRE = regexp.MustCompile(`\$wp_version\s*=\s*'([0-9][0-9A-Za-z.\-]*)'`)

// installedWordPressVersion reads the real version from the extracted files, "latest" in the form would otherwise end up in Site Manager
func installedWordPressVersion(hostPath, requested string) string {
	data, err := tenantfs.ReadFile(filepath.Join(hostPath, "wp-includes", "version.php"))
	if err == nil {
		if m := wpVersionRE.FindSubmatch(data); m != nil {
			return string(m[1])
		}
	}
	return requested
}
