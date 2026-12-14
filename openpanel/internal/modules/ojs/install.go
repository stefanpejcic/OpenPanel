package ojs

import (
	"context"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/appkit"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/mysqlmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/webserver"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/crons"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/mysql"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/php"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/websites"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// unpackOJSArchive extracts PKP's packaged tarball into destDir, stripping the top-level "ojs-{version}/" wrapper so destDir itself becomes the app root/web root
func unpackOJSArchive(ctx context.Context, archivePath, destDir string) error {
	if err := tenantfs.MkdirAll(destDir, 0o755); err != nil {
		return err
	}
	return tenantfs.ExtractTar(ctx, archivePath, destDir, 1)
}

type execError struct {
	msg string
	err error
}

func (e *execError) Error() string { return e.msg }
func (e *execError) Unwrap() error { return e.err }

// buildOJSInstallAnswers builds the newline-joined stdin block tools/install.php expects, in prompt order - there's no --flag CLI form like Moodle/WordPress's installers, only interactive stdin, and no timeZone prompt exists here even though the web form has one
func buildOJSInstallAnswers(filesDirContainerPath, adminUsername, adminPassword, adminEmail, dbHost, dbUser, dbPassword, dbName, oaiRepositoryID string) string {
	lines := []string{
		"en",                  // locale
		"",                    // additionalLocales
		filesDirContainerPath, // filesDir
		adminUsername,         // adminUsername
		adminPassword,         // adminPassword
		adminPassword,         // adminPassword2
		adminEmail,            // adminEmail
		"mysqli",              // databaseDriver
		dbHost,                // databaseHost
		dbUser,                // databaseUsername
		dbPassword,            // databasePassword
		dbName,                // databaseName
		oaiRepositoryID,       // oaiRepositoryId
		"n",                   // enableBeacon
		"y",                   // install (OJSInstallTool's own extra confirmation prompt)
	}
	return strings.Join(lines, "\n") + "\n"
}

// runOJSInstaller execs tools/install.php inside phpContainer, feeding it buildOJSInstallAnswers' stdin block - needs "-i" on podman exec so stdin actually pipes into the container, same as backups.go's mysql import
func runOJSInstaller(ctx context.Context, userContext, phpContainer, approotContainerPath, answers string) (string, error) {
	argv := podmanmanager.PodmanArgv(userContext, "exec", "-i", phpContainer, "php", approotContainerPath+"/tools/install.php")
	cmd := podmanmanager.Command(ctx, userContext, argv)
	cmd.Stdin = strings.NewReader(answers)
	out, err := cmd.CombinedOutput()
	return string(out), err
}

// fixUpOJSConfig rewrites base_url and time_zone in the freshly-installed config.inc.php - both are left wrong/blank by tools/install.php when run non-interactively (base_url has no real HTTP request to derive from, timeZone is never prompted for on the CLI path)
func fixUpOJSConfig(configPath, selectedDomain string) error {
	content, err := tenantfs.ReadFile(configPath)
	if err != nil {
		return err
	}
	text := string(content)
	text = iniBaseURLRE.ReplaceAllString(text, iniQuoted("base_url", "https://"+selectedDomain))
	text = iniTimeZoneRE.ReplaceAllString(text, iniQuoted("time_zone", "UTC"))
	// the CLI installer always writes allowed_hosts non-empty, which locks the site out with "400 Server host not allowed" unless reset back to the empty-string default
	text = iniAllowedHostsRE.ReplaceAllString(text, iniQuoted("allowed_hosts", ""))
	return tenantfs.WriteFile(configPath, []byte(text), 0o644)
}

// handleInstallStream drives an OJS install end to end over NDJSON: download the tarball, extract into a sibling app-root dir (see ojs.go), symlink docroot to it, create a sibling files dir, create the DB, run tools/install.php via piped stdin, fix up base_url/time_zone, deploy the autologin helper, and register the per-minute scheduler.php cron job
func handleInstallStream(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	in, ok := cmsapp.StartInstall(a, w, r)
	if !ok {
		return
	}
	defer appkit.RemoveLockFile(in.Username)
	ctx := in.Ctx
	userID := in.UserID
	currentUsername := in.Username
	userContext := in.UserContext
	emit := in.Emit
	ipAddress := in.IP
	domainID := in.DomainID
	dom := in.Domain
	subdirectory := in.Subdirectory

	adminEmail := web.FormOr(r, "admin_email", "admin@"+dom.DomainURL)
	adminPassword := r.FormValue("admin_password")
	if adminPassword == "" {
		adminPassword = appkit.RandomString(16) + "!A1"
	}
	adminUser := web.FormOr(r, "admin_username", "admin")

	dbName := strings.ToLower(r.FormValue("db_name"))
	if dbName == "" {
		dbName = "ojs_" + strings.ToLower(appkit.RandomString(6))
	}
	dbUser := strings.ToLower(r.FormValue("db_user"))
	if dbUser == "" {
		dbUser = strings.ToLower(appkit.RandomString(10))
	}
	dbName = mysqlmanager.WithPrefix(a.Config, userContext, dbName)
	dbUser = mysqlmanager.WithPrefix(a.Config, userContext, dbUser)
	dbPassword := r.FormValue("db_password")
	if dbPassword == "" {
		dbPassword = appkit.RandomString(16)
	}

	docroot := dom.Docroot.String
	selectedDomain := dom.DomainURL
	installPath := docroot
	if subdirectory != "" {
		installPath = strings.TrimSuffix(docroot, "/") + "/" + subdirectory
		selectedDomain = selectedDomain + "/" + subdirectory
	}

	webServer := webserver.GetEnvFileValue(userContext, "WEB_SERVER")
	isLitespeed := strings.Contains(strings.ToLower(webServer), "litespeed")
	phpVersion := dom.PHPVersion.String
	phpContainer := webServer
	if !isLitespeed {
		phpContainer = "php-fpm-" + phpVersion
	}

	emit(map[string]any{"status": "Starting PHP container: " + phpContainer})
	if !cmsapp.EnsureContainerRunning(ctx, userContext, phpContainer) {
		emit(map[string]any{"error": web.Tr(a, r, "PHP container failed to start. Please check it from Services.")})
		return
	}

	htmlVolume := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/"
	docrootWithoutWWW := strings.TrimPrefix(strings.TrimPrefix(installPath, "/var/www/html/"), "/")
	hostOSPath := filepath.Join(htmlVolume, docrootWithoutWWW)

	if info, statErr := tenantfs.Lstat(hostOSPath); statErr == nil {
		if info.Mode()&os.ModeSymlink == 0 {
			if entries, readErr := tenantfs.ReadDir(hostOSPath); readErr == nil && len(entries) > 0 {
				emit(map[string]any{"error": web.Tr(a, r, "Directory %(install_path)s already exists and is not empty.", "install_path", installPath)})
				return
			}
		} else {
			emit(map[string]any{"error": web.Tr(a, r, "Directory %(install_path)s already exists.", "install_path", installPath)})
			return
		}
	}

	slug := appkit.SiteSlug(selectedDomain)
	approotHostPath := filepath.Join(htmlVolume, slug+"_ojsapp")
	approotContainerPath := "/var/www/html/" + slug + "_ojsapp"
	filesHostPath := filepath.Join(htmlVolume, slug+"_ojsfiles")
	filesContainerPath := "/var/www/html/" + slug + "_ojsfiles"

	version := strings.TrimSpace(r.FormValue("ojs_version"))
	var dotted string
	if version == "" {
		latest, latestErr := latestOJSVersion(ctx)
		if latestErr != nil {
			emit(map[string]any{"error": web.Tr(a, r, "Could not determine latest OJS version: %(error)s", "error", latestErr.Error())})
			return
		}
		dotted = latest.Dotted
	} else {
		resolved, resolveErr := findOJSVersion(ctx, version)
		if resolveErr != nil {
			emit(map[string]any{"error": resolveErr.Error()})
			return
		}
		dotted = resolved.Dotted
	}

	archiveName := "ojs-" + dotted + ".tar.gz"
	archiveDir := "/etc/openpanel/ojs/archives"
	archivePath := filepath.Join(archiveDir, archiveName)
	if _, statErr := tenantfs.Stat(archivePath); statErr != nil {
		downloadURL := ojsDownloadURL(dotted)
		emit(map[string]any{"status": "Downloading " + downloadURL})
		_ = tenantfs.MkdirAll(archiveDir, 0o755)
		if runErr := exec.CommandContext(ctx, "wget", "-q", "-O", archivePath, downloadURL).Run(); runErr != nil {
			_ = tenantfs.Remove(archivePath)
			emit(map[string]any{"error": web.Tr(a, r, "Error downloading OJS %(version)s: %(error)s", "version", dotted, "error", runErr.Error())})
			return
		}
	} else {
		emit(map[string]any{"status": "Using existing archive " + archivePath})
	}

	emit(map[string]any{"status": "Extracting files to " + approotContainerPath})
	if unpackErr := unpackOJSArchive(ctx, archivePath, approotHostPath); unpackErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Error extracting OJS archive: %(error)s", "error", unpackErr.Error())})
		_ = tenantfs.RemoveAll(approotHostPath)
		return
	}

	if mkErr := tenantfs.MkdirAll(filesHostPath, 0o755); mkErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Error creating OJS files directory: %(error)s", "error", mkErr.Error())})
		_ = tenantfs.RemoveAll(approotHostPath)
		return
	}

	// host-side chown, not podman exec chown - a rootless container's root can't chown files outside its UID mapping, same gotcha as moodle/joomla install.go
	emit(map[string]any{"status": "Setting files permissions and owner to '" + userContext + "'"})
	uid, uidErr := podmanmanager.GetUID(userContext)
	if uidErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Could not determine file owner: %(error)s", "error", uidErr.Error())})
		_ = tenantfs.RemoveAll(approotHostPath)
		_ = tenantfs.RemoveAll(filesHostPath)
		return
	}
	_ = tenantfs.ChownR(approotHostPath, uid, uid)
	_ = tenantfs.ChownR(filesHostPath, uid, uid)

	emit(map[string]any{"status": "Linking web root to OJS app directory"})
	_ = tenantfs.Remove(hostOSPath)
	// the domain docroot can be missing (deleted from the file manager), the link needs its parent dir
	if mkErr := tenantfs.MkdirAll(filepath.Dir(hostOSPath), 0o755); mkErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Error creating web root parent directory: %(error)s", "error", mkErr.Error())})
		_ = tenantfs.RemoveAll(approotHostPath)
		_ = tenantfs.RemoveAll(filesHostPath)
		return
	}
	_ = tenantfs.Lchown(filepath.Dir(hostOSPath), uid, uid)
	// the symlink target must be the container-visible path, not the host filesystem path, since php-fpm only sees its own /var/www/html/ bind mount - same gotcha as moodle/install.go
	if symErr := cmsapp.SymlinkDocroot(userContext, approotContainerPath, hostOSPath); symErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Error creating web root symlink: %(error)s", "error", symErr.Error())})
		_ = tenantfs.RemoveAll(approotHostPath)
		_ = tenantfs.RemoveAll(filesHostPath)
		return
	}

	mysqlVersion := mysql.GetMySQLVersion(ctx, a, userContext)
	if !docker.IsServiceRunning(ctx, userContext, mysqlVersion) {
		emit(map[string]any{"status": "Starting " + mysqlVersion + " container.."})
		docker.StartOrStopContainer(ctx, userContext, mysqlVersion, "activate", "detached")
	}
	emit(map[string]any{"status": "Testing database connection.."})
	if !mysql.CheckMySQLInsideContainer(ctx, userContext, true) {
		emit(map[string]any{"status": "Checking " + mysqlVersion + " container status.."})
		if !mysql.CheckMySQLNotTemporary(ctx, userContext, mysqlVersion) {
			emit(map[string]any{"error": web.Tr(a, r, "The %(mysql_version)s container is either not running or still initializing. Please ensure your plan has sufficient resources to start the service.", "mysql_version", mysqlVersion)})
			emitCleanupFiles(hostOSPath, approotHostPath, filesHostPath, emit)
			return
		}
	}

	if mysql.DatabaseLimitReached(ctx, a, userID, currentUsername, userContext) {
		emit(map[string]any{"error": web.Tr(a, r, "You have reached the maximum number of databases allowed on your plan.") + a.UpgradeMessageForUser(ctx, userID)})
		emitCleanupFiles(hostOSPath, approotHostPath, filesHostPath, emit)
		return
	}

	emit(map[string]any{"status": "Creating database " + dbName + " and user " + dbUser})
	const dbHostGrant = "%"
	queries := []string{
		"CREATE DATABASE IF NOT EXISTS `" + dbName + "` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
		"CREATE USER IF NOT EXISTS '" + dbUser + "'@'" + dbHostGrant + "' IDENTIFIED BY '" + dbPassword + "'",
		"GRANT ALL PRIVILEGES ON `" + dbName + "`.* TO '" + dbUser + "'@'%'",
		"FLUSH PRIVILEGES",
	}
	for _, q := range queries {
		if _, execErr := mysqlmanager.Exec(ctx, userContext, q, ""); execErr != nil {
			appkit.InvalidateMySQLCaches(ctx, a, userContext, currentUsername)
			emit(map[string]any{"error": web.Tr(a, r, "Error creating MySQL database and user: %(error)s", "error", execErr.Error())})
			emitCleanupFiles(hostOSPath, approotHostPath, filesHostPath, emit)
			cmsapp.EmitCleanupDatabase(ctx, userContext, dbName, dbUser, dbHostGrant, emit)
			return
		}
	}
	appkit.InvalidateMySQLCaches(ctx, a, userContext, currentUsername)

	// OJS's Composer platform check fails hard if the "ftp" PHP extension isn't present, so install it here rather than adding a precheck/error path to the form
	emit(map[string]any{"status": "Ensuring PHP 'ftp' extension is installed"})
	if extErr := php.EnsureExtensionInstalled(ctx, userContext, phpContainer, "ftp"); extErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Could not install required PHP extension 'ftp': %(error)s", "error", extErr.Error())})
		emitCleanupFiles(hostOSPath, approotHostPath, filesHostPath, emit)
		cmsapp.EmitCleanupDatabase(ctx, userContext, dbName, dbUser, dbHostGrant, emit)
		return
	}

	emit(map[string]any{"status": "Running OJS CLI installer (tools/install.php)"})
	answers := buildOJSInstallAnswers(filesContainerPath, adminUser, adminPassword, adminEmail, mysql.AppDBHost(userContext, mysqlVersion), dbUser, dbPassword, dbName, "oai:"+selectedDomain)
	out, runErr := runOJSInstaller(ctx, userContext, phpContainer, approotContainerPath, answers)
	if runErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "OJS CLI installer failed: %(output)s", "output", strings.TrimSpace(out))})
		emitCleanupFiles(hostOSPath, approotHostPath, filesHostPath, emit)
		cmsapp.EmitCleanupDatabase(ctx, userContext, dbName, dbUser, dbHostGrant, emit)
		return
	}

	emit(map[string]any{"status": "Finalizing configuration (base_url, time_zone)"})
	if fixErr := fixUpOJSConfig(filepath.Join(approotHostPath, "config.inc.php"), selectedDomain); fixErr != nil {
		emit(map[string]any{"status": "Warning: OJS installed, but base_url could not be finalized: " + fixErr.Error()})
	}

	emit(map[string]any{"status": "Setting permissions on OJS files directory"})
	_ = tenantfs.ChmodR(filesHostPath, 0o777)

	emit(map[string]any{"status": "Deploying admin login helper"})
	loginFilePath := filepath.Join(approotHostPath, openpanelLoginFileName)
	if writeErr := tenantfs.WriteFile(loginFilePath, []byte(openpanelLoginPHP), 0o644); writeErr == nil {
		_ = tenantfs.Lchown(loginFilePath, uid, uid)
	}

	emit(map[string]any{"status": "Registering cron job (lib/pkp/tools/scheduler.php, every minute)"})
	cronComment := ojsCronComment(selectedDomain)
	cronCommand := "php " + approotContainerPath + "/lib/pkp/tools/scheduler.php run"
	if cronErr := crons.AddJob(ctx, userContext, cronComment, "0 * * * * *", phpContainer, cronCommand, true); cronErr != nil {
		emit(map[string]any{"status": "Warning: OJS installed, but the scheduled-tasks cron job could not be registered automatically: " + cronErr.Error() + " - add it manually from Cron Jobs: schedule '0 * * * * *', container '" + phpContainer + "', command '" + cronCommand + "'."})
	}

	emit(map[string]any{"status": "Saving website information to Site Manager"})
	if _, insertErr := a.DB.ExecContext(ctx,
		"INSERT INTO sites (site_name, domain_id, admin_email, version, type) VALUES (?, ?, ?, ?, ?)",
		selectedDomain, domainID, adminEmail, dotted, "ojs"); insertErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "OJS installed, but an error occurred while saving to Site Manager: %(error)s", "error", insertErr.Error())})
		return
	}
	websites.TriggerScreenshotGeneration(a, selectedDomain)

	_ = logger.RecordUserAction(a.Config, currentUsername, "installed OJS on domain "+selectedDomain, ipAddress)
	emit(appkit.InstallDoneEvent("OJS installation completed!", selectedDomain, appkit.InstallInfo{AdminPath: "/index.php/index/login", AdminUsername: adminUser, AdminEmail: adminEmail, DBName: dbName, DBUser: dbUser}))
}

// emitCleanupFiles removes a failed install's docroot symlink and its backing approot/files directories, always safe since install.go just created all three
func emitCleanupFiles(hostOSPath, approotHostPath, filesHostPath string, emit func(map[string]any)) {
	_ = tenantfs.Remove(hostOSPath)
	_ = tenantfs.RemoveAll(approotHostPath)
	_ = tenantfs.RemoveAll(filesHostPath)
	emit(map[string]any{"status": "Cleanup: removed partially-installed files"})
}
