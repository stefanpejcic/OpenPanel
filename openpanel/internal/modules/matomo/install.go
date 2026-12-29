package matomo

import (
	"context"
	"gist.github.com/stefanpejcic/openpanel/internal/core/siteurl"
	"net/http"
	"os/exec"
	"path/filepath"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/appkit"
	"gist.github.com/stefanpejcic/openpanel/internal/core/githubapi"
	"gist.github.com/stefanpejcic/openpanel/internal/core/installmanifest"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/mysqlmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/webserver"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/mysql"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/websites"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// ensureContainerTmpOnSameFilesystem moves the container's /tmp next to the site files, same fix as in prestashop/install.go
func ensureContainerTmpOnSameFilesystem(ctx context.Context, userContext, phpContainer string) {
	script := `set -e
if [ -L /tmp ]; then exit 0; fi
mkdir -p /var/www/html/.php-tmp
chmod 1777 /var/www/html/.php-tmp
rm -rf /tmp
ln -s /var/www/html/.php-tmp /tmp
`
	argv := podmanmanager.PodmanArgv(userContext, "exec", phpContainer, "sh", "-c", script)
	_ = podmanmanager.Command(ctx, userContext, argv).Run()
}

// unpackMatomoArchive extracts the zip's matomo/ folder into destDir
func unpackMatomoArchive(ctx context.Context, archivePath, destDir string) error {
	return tenantfs.ExtractZipSubdir(ctx, archivePath, "matomo", destDir)
}

// handleInstallStream installs Matomo through its web wizard, see wizard.go, streams NDJSON
func handleInstallStream(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	in, ok := cmsapp.StartInstall(a, w, r)
	if !ok {
		return
	}
	defer in.Unlock()
	ctx := in.Ctx
	userID := in.UserID
	currentUsername := in.Username
	userContext := in.UserContext
	emit := in.Emit
	ipAddress := in.IP
	domainID := in.DomainID
	dom := in.Domain
	subdirectory := in.Subdirectory

	adminLogin := web.FormOr(r, "admin_login", "admin")
	adminEmail := web.FormOr(r, "admin_email", "admin@"+dom.DomainURL)
	adminPassword := r.FormValue("admin_password")
	if adminPassword == "" {
		adminPassword = appkit.RandomString(16) + "!A1"
	}

	dbName := strings.ToLower(r.FormValue("db_name"))
	if dbName == "" {
		dbName = "matomo_" + strings.ToLower(appkit.RandomString(6))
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

	if _, statErr := tenantfs.Stat(hostOSPath); statErr == nil {
		if entries, readErr := tenantfs.ReadDir(hostOSPath); readErr == nil && len(entries) > 0 {
			emit(map[string]any{"error": web.Tr(a, r, "Directory %(install_path)s already exists and is not empty.", "install_path", installPath)})
			return
		}
	}
	if mkErr := tenantfs.MkdirAll(hostOSPath, 0o755); mkErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Error creating document root: %(error)s", "error", mkErr.Error())})
		return
	}

	version := strings.TrimSpace(r.FormValue("matomo_version"))
	if version != "" && !cmsapp.ValidVersion(version) {
		emit(map[string]any{"error": web.Tr(a, r, "Invalid Matomo version.")})
		return
	}
	if version == "" {
		var latestErr error
		version, latestErr = latestMatomoVersion(ctx)
		if latestErr != nil {
			emit(map[string]any{"error": web.Tr(a, r, "Could not determine latest Matomo version: %(error)s", "error", latestErr.Error()) + githubapi.PickVersionHint(latestErr)})
			return
		}
	}

	archiveName := "matomo-" + version + ".zip"
	archiveDir := "/etc/openpanel/matomo/archives"
	archivePath := filepath.Join(archiveDir, archiveName)
	if _, statErr := tenantfs.Stat(archivePath); statErr != nil {
		downloadURL := "https://github.com/matomo-org/matomo/releases/download/" + version + "/" + archiveName
		emit(map[string]any{"status": "Downloading " + downloadURL})
		_ = tenantfs.MkdirAll(archiveDir, 0o755)
		if runErr := exec.CommandContext(ctx, "wget", "-q", "-P", archiveDir, downloadURL).Run(); runErr != nil {
			emit(map[string]any{"error": web.Tr(a, r, "Error downloading Matomo %(version)s: %(error)s", "version", version, "error", runErr.Error())})
			return
		}
	} else {
		emit(map[string]any{"status": "Using existing archive " + archivePath})
	}

	emit(map[string]any{"status": "Extracting files to " + installPath})
	if unpackErr := unpackMatomoArchive(ctx, archivePath, hostOSPath); unpackErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Error extracting Matomo archive: %(error)s", "error", unpackErr.Error())})
		cmsapp.EmitCleanupFiles(ctx, userContext, phpContainer, installPath, emit)
		return
	}

	// chown on the host, the files belong to a uid the container's root can't touch
	emit(map[string]any{"status": "Setting files permissions and owner to '" + userContext + "'"})
	uid, uidErr := podmanmanager.GetUID(userContext)
	if uidErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Could not determine file owner: %(error)s", "error", uidErr.Error())})
		cmsapp.EmitCleanupFiles(ctx, userContext, phpContainer, installPath, emit)
		return
	}
	if chownErr := tenantfs.ChownR(hostOSPath, uid, uid); chownErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Could not set file ownership: %(error)s", "error", chownErr.Error())})
		cmsapp.EmitCleanupFiles(ctx, userContext, phpContainer, installPath, emit)
		return
	}

	// php-fpm runs as another uid and has to write to these two folders
	emit(map[string]any{"status": "Setting permissions on writable directories"})
	_ = tenantfs.ChmodR(filepath.Join(hostOSPath, "tmp"), 0o777)
	_ = tenantfs.ChmodR(filepath.Join(hostOSPath, "config"), 0o777)

	emit(map[string]any{"status": "Ensuring PHP container temp directory is writable across filesystems"})
	ensureContainerTmpOnSameFilesystem(ctx, userContext, phpContainer)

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
			cmsapp.EmitCleanupFiles(ctx, userContext, phpContainer, installPath, emit)
			return
		}
	}

	if mysql.DatabaseLimitReached(ctx, a, userID, currentUsername, userContext) {
		emit(map[string]any{"error": web.Tr(a, r, "You have reached the maximum number of databases allowed on your plan.") + a.UpgradeMessageForUser(ctx, userID)})
		cmsapp.EmitCleanupFiles(ctx, userContext, phpContainer, installPath, emit)
		return
	}

	emit(map[string]any{"status": "Creating database " + dbName + " and user " + dbUser})
	const dbHost = "%"
	queries := []string{
		"CREATE DATABASE IF NOT EXISTS `" + dbName + "`",
		"CREATE USER IF NOT EXISTS '" + dbUser + "'@'" + dbHost + "' IDENTIFIED BY '" + dbPassword + "'",
		"GRANT ALL PRIVILEGES ON `" + dbName + "`.* TO '" + dbUser + "'@'%'",
		"FLUSH PRIVILEGES",
	}
	for _, q := range queries {
		if _, execErr := mysqlmanager.Exec(ctx, userContext, q, ""); execErr != nil {
			appkit.InvalidateMySQLCaches(ctx, a, userContext, currentUsername)
			emit(map[string]any{"error": web.Tr(a, r, "Error creating MySQL database and user: %(error)s", "error", execErr.Error())})
			cmsapp.EmitCleanupFiles(ctx, userContext, phpContainer, installPath, emit)
			cmsapp.EmitCleanupDatabase(ctx, userContext, dbName, dbUser, dbHost, emit)
			return
		}
	}
	appkit.InvalidateMySQLCaches(ctx, a, userContext, currentUsername)

	emit(map[string]any{"status": "Running Matomo installation wizard"})
	schema := "Mariadb"
	if mysqlVersion == "mysql" {
		schema = "Mysql"
	}
	wizardResult, wizardErr := runMatomoInstallWizard(ctx, matomoWizardParams{
		SiteURL:       siteurl.Of(selectedDomain) + "/",
		UserContext:   userContext,
		PHPContainer:  phpContainer,
		WebServer:     webServer,
		DBHost:        mysql.AppDBHost(userContext, mysqlVersion),
		DBName:        dbName,
		DBUser:        dbUser,
		DBPassword:    dbPassword,
		DBSchema:      schema,
		AdminLogin:    adminLogin,
		AdminPassword: adminPassword,
		AdminEmail:    adminEmail,
		SiteName:      selectedDomain,
	})
	if wizardErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Matomo installation wizard failed: %(error)s", "error", wizardErr.Error())})
		cmsapp.EmitCleanupFiles(ctx, userContext, phpContainer, installPath, emit)
		cmsapp.EmitCleanupDatabase(ctx, userContext, dbName, dbUser, dbHost, emit)
		return
	}
	_ = wizardResult

	emit(map[string]any{"status": "Deploying admin login helper"})
	creds, credErr := saveMatomoCredentials(selectedDomain, adminLogin, adminPassword)
	if credErr != nil {
		emit(map[string]any{"status": "Warning: could not store admin credentials for auto-login: " + credErr.Error()})
	} else {
		loginFilePath := filepath.Join(hostOSPath, openpanelLoginFileName)
		if writeErr := tenantfs.WriteFile(loginFilePath, []byte(buildOpenpanelLoginPHP(creds.Login, creds.Password, creds.Token, webServer)), 0o644); writeErr == nil {
			_ = tenantfs.Lchown(loginFilePath, uid, uid)
		}
	}

	// record exactly what this install created so a later uninstall can remove precisely that, not the whole docroot
	_ = installmanifest.Record(hostOSPath)

	emit(map[string]any{"status": "Saving website information to Site Manager"})
	if _, insertErr := a.DB.ExecContext(ctx,
		"INSERT INTO sites (site_name, domain_id, admin_email, version, type) VALUES (?, ?, ?, ?, ?)",
		selectedDomain, domainID, adminEmail, version, "matomo"); insertErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Matomo installed, but an error occurred while saving to Site Manager: %(error)s", "error", insertErr.Error())})
		return
	}
	websites.TriggerScreenshotGeneration(a, selectedDomain)

	_ = logger.RecordUserAction(a.Config, currentUsername, "installed Matomo on domain "+selectedDomain, ipAddress)
	emit(appkit.InstallDoneEvent("Matomo installation completed!", selectedDomain, appkit.InstallInfo{AdminPath: "/", AdminUsername: adminLogin, AdminEmail: adminEmail, DBName: dbName, DBUser: dbUser}))
}
