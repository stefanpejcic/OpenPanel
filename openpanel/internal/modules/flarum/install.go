package flarum

import (
	"context"
	"encoding/json"
	"fmt"
	"gist.github.com/stefanpejcic/openpanel/internal/core/siteurl"
	"log"
	"net/http"
	"path/filepath"
	"strconv"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/appkit"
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

// handleInstallStream installs Flarum with composer and its console installer, streams NDJSON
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

	forumTitle := web.FormOr(r, "site_name", "Flarum")
	flarumVersion := strings.TrimSpace(r.FormValue("flarum_version"))
	adminUsername := web.FormOr(r, "admin_username", "admin")
	adminPassword := r.FormValue("admin_password")
	if adminPassword == "" {
		adminPassword = appkit.RandomString(16)
	}
	adminEmail := web.FormOr(r, "admin_email", "admin@"+dom.DomainURL)

	dbName := strings.ToLower(r.FormValue("db_name"))
	if dbName == "" {
		dbName = "flarum_" + strings.ToLower(appkit.RandomString(6))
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

	// 2.x needs PHP 8.1, composer would quietly install 1.x instead
	if !isLitespeed && strings.HasPrefix(strings.TrimPrefix(flarumVersion, "v"), "2.") && phpVersionBelow(phpVersion, 8, 1) {
		emit(map[string]any{"error": web.Tr(a, r, "Flarum 2.x requires PHP 8.1 or newer, but this domain is set to PHP %(php_version)s. Change the domain's PHP version (or install into a subdirectory using PHP 8.1+) and try again.", "php_version", phpVersion)})
		return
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

	projectConstraint := "flarum/flarum"
	if flarumVersion != "" && flarumVersion != "latest" {
		projectConstraint = skeletonConstraint(flarumVersion)
	} else {
		// a fixed stable version, composer could pick a 2.0 pre-release
		if version, verErr := latestFlarumVersion(ctx); verErr == nil {
			projectConstraint = skeletonConstraint(version)
		}
	}

	// deliberately not pre-creating hostOSPath, composer create-project makes its own target dir (see drupal/install.go's identical comment about a host-side mkdir racing composer over the rootless bind mount)
	emit(map[string]any{"status": "Creating Composer project " + projectConstraint})
	composerArgv := append(composerExec(userContext, phpContainer, projectConstraint),
		"create-project", projectConstraint, installPath, "--no-interaction")
	out, runErr := podmanmanager.Command(ctx, userContext, composerArgv).CombinedOutput()
	if runErr != nil {
		emit(map[string]any{"error": "composer create-project failed: " + strings.TrimSpace(string(out))})
		cmsapp.EmitCleanupFiles(ctx, userContext, phpContainer, installPath, emit)
		return
	}

	// symlink public/'s entries into the docroot but not index.php, its require '../site.php' would resolve one folder too high, a small wrapper loads it by full path
	emit(map[string]any{"status": "Linking public root into docroot"})
	linkScript := `cd "$1/public" && for f in .[!.]* ..?* *; do [ "$f" = "index.php" ] && continue; [ -e "$f" ] || continue; ln -sfn "public/$f" "$1/$f"; done
printf '%s\n' '<?php' 'chdir(__DIR__ . "/public"); require __DIR__ . "/public/index.php";' > "$1/index.php"`
	linkArgv := append(podmanmanager.PodmanArgv(userContext, "exec", phpContainer, "sh", "-c", linkScript, "sh"), installPath)
	out, runErr = podmanmanager.Command(ctx, userContext, linkArgv).CombinedOutput()
	if runErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Linking public root into docroot failed: %(output)s", "output", strings.TrimSpace(string(out)))})
		cmsapp.EmitCleanupFiles(ctx, userContext, phpContainer, installPath, emit)
		return
	}

	emit(map[string]any{"status": "Setting files permissions and owner to '" + userContext + "'"})
	if uid, uidErr := podmanmanager.GetUID(userContext); uidErr == nil {
		uidStr := strconv.Itoa(uid)
		_ = podmanmanager.Command(ctx, userContext, podmanmanager.PodmanArgv(userContext, "exec", phpContainer, "chown", "-R", uidStr+":"+uidStr, installPath)).Run()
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

	emit(map[string]any{"status": "Running Flarum installer"})
	baseURL := siteurl.Of(selectedDomain)
	out, runErr = runFlarumInstaller(ctx, userContext, phpContainer, installPath, flarumInstallParams{
		dbHost: mysql.AppDBHost(userContext, mysqlVersion), dbPort: 3306, dbName: dbName, dbUser: dbUser, dbPassword: dbPassword,
		baseURL: baseURL, forumTitle: forumTitle,
		adminUsername: adminUsername, adminPassword: adminPassword, adminEmail: adminEmail,
	})
	log.Printf("FLARUM - installer for %s exited (err=%v), output: %s", installPath, runErr, strings.TrimSpace(string(out)))
	if runErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Flarum installer failed: %(output)s", "output", strings.TrimSpace(string(out)))})
		cmsapp.EmitCleanupFiles(ctx, userContext, phpContainer, installPath, emit)
		cmsapp.EmitCleanupDatabase(ctx, userContext, dbName, dbUser, dbHost, emit)
		return
	}
	if !strings.Contains(string(out), "DONE") {
		emit(map[string]any{"error": web.Tr(a, r, "Flarum installer did not report success: %(output)s", "output", strings.TrimSpace(string(out)))})
		cmsapp.EmitCleanupFiles(ctx, userContext, phpContainer, installPath, emit)
		cmsapp.EmitCleanupDatabase(ctx, userContext, dbName, dbUser, dbHost, emit)
		return
	}

	emit(map[string]any{"status": "Registering cron job (flarum schedule:run, every minute)"})
	if cronErr := addScheduler(ctx, userContext, selectedDomain, phpContainer, installPath); cronErr != nil {
		emit(map[string]any{"status": "Warning: Flarum installed, but the scheduler cron job could not be registered: " + cronErr.Error() + " - turn it on from the Scheduler card on the site page."})
	}

	version := flarumVersion
	if version == "" {
		version = "latest"
	}

	// record exactly what this install created so a later uninstall can remove precisely that, not the whole docroot
	_ = installmanifest.Record(hostOSPath)

	emit(map[string]any{"status": "Saving website information to Site Manager"})
	if _, insertErr := a.DB.ExecContext(ctx,
		"INSERT INTO sites (site_name, domain_id, admin_email, version, type) VALUES (?, ?, ?, ?, ?)",
		selectedDomain, domainID, adminEmail, version, "flarum"); insertErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Flarum installed, but an error occurred while saving to Site Manager: %(error)s", "error", insertErr.Error())})
		return
	}
	websites.TriggerScreenshotGeneration(a, selectedDomain)

	_ = logger.RecordUserAction(a.Config, currentUsername, "installed Flarum on domain "+selectedDomain, ipAddress)
	emit(appkit.InstallDoneEvent("Flarum installation completed!", selectedDomain, appkit.InstallInfo{AdminUsername: adminUsername, AdminEmail: adminEmail, DBName: dbName, DBUser: dbUser}))
}

// flarumInstallParams is runFlarumInstaller's input.
type flarumInstallParams struct {
	dbHost, dbUser, dbPassword, dbName       string
	dbPort                                   int
	baseURL, forumTitle                      string
	adminUsername, adminPassword, adminEmail string
}

// flarumInstallConfig is the JSON file Flarum's installer reads
type flarumInstallConfig struct {
	Debug                 bool                        `json:"debug"`
	BaseURL               string                      `json:"baseUrl"`
	DatabaseConfiguration flarumInstallDatabaseConfig `json:"databaseConfiguration"`
	AdminUser             flarumInstallAdminUser      `json:"adminUser"`
	Settings              flarumInstallSettings       `json:"settings"`
}

type flarumInstallDatabaseConfig struct {
	Driver   string `json:"driver"`
	Host     string `json:"host"`
	Port     int    `json:"port"`
	Database string `json:"database"`
	Username string `json:"username"`
	Password string `json:"password"`
	Prefix   string `json:"prefix"`
}

type flarumInstallAdminUser struct {
	Username string `json:"username"`
	Password string `json:"password"`
	Email    string `json:"email"`
}

type flarumInstallSettings struct {
	ForumTitle string `json:"forum_title"`
}

// runFlarumInstaller runs the console installer, not in Flarum's docs, the script path has to be absolute since the php wrapper in the image changes the working folder
func runFlarumInstaller(ctx context.Context, userContext, phpContainer, installPath string, p flarumInstallParams) ([]byte, error) {
	cfg := flarumInstallConfig{
		BaseURL: p.baseURL,
		DatabaseConfiguration: flarumInstallDatabaseConfig{
			Driver: "mysql", Host: p.dbHost, Port: p.dbPort, Database: p.dbName,
			Username: p.dbUser, Password: p.dbPassword,
		},
		AdminUser: flarumInstallAdminUser{
			Username: p.adminUsername, Password: p.adminPassword, Email: p.adminEmail,
		},
		Settings: flarumInstallSettings{ForumTitle: p.forumTitle},
	}
	cfgJSON, err := json.Marshal(cfg)
	if err != nil {
		return nil, err
	}

	const jsonPath = "/tmp/openpanel-flarum-install.json"
	// relative on purpose, Flarum puts its base path in front of it
	const configRelPath = "config.php"
	flarumScript := installPath + "/flarum"
	// the JSON is passed as "$1" (a discrete argv element, not interpolated into the shell script text) so its content never needs shell-quoting
	installScript := `set -e; printf '%s' "$1" > ` + jsonPath + `; php ` + flarumScript +
		` install --file=` + jsonPath + ` --config=` + configRelPath + `; rc=$?; rm -f ` + jsonPath + `; exit $rc`

	argv := append(podmanmanager.PodmanArgv(userContext, "exec", phpContainer, "sh", "-c", installScript, "sh"), string(cfgJSON))
	return podmanmanager.Command(ctx, userContext, argv).CombinedOutput()
}

// phpVersionBelow is true when version is older than wanted or can't be read
func phpVersionBelow(version string, wantMajor, wantMinor int) bool {
	major, minor := 0, 0
	if _, err := fmt.Sscanf(version, "%d.%d", &major, &minor); err != nil {
		return true
	}
	if major != wantMajor {
		return major < wantMajor
	}
	return minor < wantMinor
}

// composerExec is `podman exec <php> composer`, letting Flarum 1.x through composer's security blocking since every 1.x release requires league/flysystem 1.x, which carries advisories upstream won't fix
func composerExec(userContext, phpContainer, constraint string) []string {
	if strings.Contains(constraint, ":^2") {
		return podmanmanager.PodmanArgv(userContext, "exec", phpContainer, "composer")
	}
	return podmanmanager.PodmanArgv(userContext, "exec", "-e", "COMPOSER_NO_SECURITY_BLOCKING=1", phpContainer, "composer")
}
