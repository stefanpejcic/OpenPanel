package prestashop

import (
	"context"
	"fmt"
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

// ensureContainerTmpOnSameFilesystem makes the container's /tmp resolve onto the same filesystem as /var/www/html by symlinking it into a shared sticky-bit dir there (idempotent) - PHP's sys_temp_dir can't be overridden per-directory (PHP_INI_SYSTEM scope, .user.ini ignored), so a filesystem-level redirect of /tmp itself is the only thing that works; applies container-wide, which is intentional and safe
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

// unpackPrestashopArchive extracts the real application from a GitHub release asset, which is a two-layer package: prestashop_<version>.zip contains an inner prestashop.zip, itself the actual flat-root application (no wrapper folder) - this extracts the inner zip to a temp file, then unzips that directly into destDir
func unpackPrestashopArchive(ctx context.Context, archivePath, destDir string) error {
	if err := tenantfs.MkdirAll(destDir, 0o755); err != nil {
		return err
	}
	return tenantfs.ExtractNestedZip(ctx, archivePath, "prestashop.zip", destDir)
}

type execError struct {
	msg string
	err error
}

func (e *execError) Error() string { return e.msg }
func (e *execError) Unwrap() error { return e.err }

// downloads, unzips the inner prestashop.zip, creates the DB and runs index_cli.php with --flag=value args, then renames admin/ and removes install/ like PrestaShop wants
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
	adminFirstname := web.FormOr(r, "admin_firstname", "Admin")
	adminLastname := web.FormOr(r, "admin_lastname", "User")

	dbName := strings.ToLower(r.FormValue("db_name"))
	if dbName == "" {
		dbName = "prestashop_" + strings.ToLower(appkit.RandomString(6))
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
	baseURI := "/"
	if subdirectory != "" {
		installPath = strings.TrimSuffix(docroot, "/") + "/" + subdirectory
		selectedDomain = selectedDomain + "/" + subdirectory
		baseURI = "/" + subdirectory + "/"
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

	version := strings.TrimSpace(r.FormValue("prestashop_version"))
	if version != "" && !cmsapp.ValidVersion(version) {
		emit(map[string]any{"error": web.Tr(a, r, "Invalid PrestaShop version.")})
		return
	}
	if version == "" {
		var latestErr error
		version, latestErr = latestPrestashopVersion(ctx)
		if latestErr != nil {
			emit(map[string]any{"error": web.Tr(a, r, "Could not determine latest PrestaShop version: %(error)s", "error", latestErr.Error()) + githubapi.PickVersionHint(latestErr)})
			return
		}
	}

	// PrestaShop 8 runs on PHP 8.1 at most, on newer PHP the install works but every later cache rebuild writes a container that doesn't parse and the shop stops working
	if !isLitespeed && strings.HasPrefix(version, "8.") && phpNewerThan(phpVersion, 8, 1) {
		emit(map[string]any{"error": web.Tr(a, r, "PrestaShop %(version)s requires PHP 8.1 or older, but this domain is set to PHP %(php_version)s. Change the domain's PHP version and try again.", "version", version, "php_version", phpVersion)})
		return
	}

	archiveName := "prestashop_" + version + ".zip"
	archiveDir := "/etc/openpanel/prestashop/archives"
	archivePath := filepath.Join(archiveDir, archiveName)
	if _, statErr := tenantfs.Stat(archivePath); statErr != nil {
		downloadURL := "https://github.com/PrestaShop/PrestaShop/releases/download/" + version + "/" + archiveName
		emit(map[string]any{"status": "Downloading " + downloadURL})
		_ = tenantfs.MkdirAll(archiveDir, 0o755)
		if runErr := exec.CommandContext(ctx, "wget", "-q", "-P", archiveDir, downloadURL).Run(); runErr != nil {
			emit(map[string]any{"error": web.Tr(a, r, "Error downloading PrestaShop %(version)s: %(error)s", "version", version, "error", runErr.Error())})
			return
		}
	} else {
		emit(map[string]any{"status": "Using existing archive " + archivePath})
	}

	emit(map[string]any{"status": "Extracting files to " + installPath})
	if unpackErr := unpackPrestashopArchive(ctx, archivePath, hostOSPath); unpackErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Error extracting PrestaShop archive: %(error)s", "error", unpackErr.Error())})
		cmsapp.EmitCleanupFiles(ctx, userContext, phpContainer, installPath, emit)
		return
	}

	// host-side chown, not podman exec chown - a rootless container's root can't chown files outside its UID mapping (silently failed with "Operation not permitted" when building Joomla)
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

	// PrestaShop's Symfony Filesystem component writes cache files via tmp-file-then-rename(), which fails with EXDEV since the container's /tmp is a different filesystem than the docroot's bind mount - sys_temp_dir can't fix this (PHP_INI_SYSTEM scope), so ensureContainerTmpOnSameFilesystem redirects /tmp itself at the kernel level instead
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

	emit(map[string]any{"status": "Running PrestaShop CLI installer"})
	// index_cli.php's argv parser only recognizes "--flag=value" single-element pairs - space-separated "--flag value" silently drops the value
	installArgv := append(podmanmanager.PodmanArgv(userContext, "exec", phpContainer, "php"),
		installPath+"/install/index_cli.php",
		"--domain="+dom.DomainURL,
		"--base_uri="+baseURI,
		"--db_server="+mysql.AppDBHost(userContext, mysqlVersion),
		"--db_name="+dbName,
		"--db_user="+dbUser,
		"--db_password="+dbPassword,
		"--db_create=0",
		"--db_clear=1",
		"--prefix=ps_",
		"--firstname="+adminFirstname,
		"--lastname="+adminLastname,
		"--email="+adminEmail,
		"--password="+adminPassword,
		"--language=en",
		"--country=us",
		"--timezone=UTC",
		"--fixtures=0",
		"--ssl=1")
	out, runErr := podmanmanager.Command(ctx, userContext, installArgv).CombinedOutput()
	if runErr != nil || !strings.Contains(string(out), "Installation successful") {
		emit(map[string]any{"error": web.Tr(a, r, "PrestaShop CLI installer failed: %(output)s", "output", strings.TrimSpace(string(out)))})
		cmsapp.EmitCleanupFiles(ctx, userContext, phpContainer, installPath, emit)
		cmsapp.EmitCleanupDatabase(ctx, userContext, dbName, dbUser, dbHost, emit)
		return
	}

	emit(map[string]any{"status": "Warming up production cache"})
	// the CLI installer doesn't warm the Symfony prod cache the way the browser installer's final redirect does - without this, the first real HTTP request fatals opening var/cache/prod/appParameters.php, and a stray concurrent request during that window can leave the cache half-written and permanently broken, so warm it here once in a controlled step
	warmupArgv := append(podmanmanager.PodmanArgv(userContext, "exec", phpContainer, "php"),
		"-d", "sys_temp_dir="+installPath+"/var/tmp",
		installPath+"/bin/console", "cache:warmup", "--env=prod")
	_, _ = podmanmanager.Command(ctx, userContext, warmupArgv).CombinedOutput()

	emit(map[string]any{"status": "Removing installer folder"})
	_ = podmanmanager.Command(ctx, userContext, podmanmanager.PodmanArgv(userContext, "exec", phpContainer, "rm", "-rf", installPath+"/install")).Run()

	// the front/admin controllers need runtime write access to cache/asset dirs, written by the php-fpm worker's uid rather than the mapped root the docroot is chowned to - applied after the installer runs since the installer recreates these dirs with restrictive permissions, undoing an earlier chmod; world-write on just these known-writable folders is what PrestaShop's own hosting docs recommend
	emit(map[string]any{"status": "Setting permissions on writable directories"})
	writableDirs := []string{"var", "config", "img", "mails", "modules", "translations", "upload", "download", "themes"}
	for _, d := range writableDirs {
		_ = tenantfs.ChmodR(filepath.Join(hostOSPath, d), 0o777)
	}

	emit(map[string]any{"status": "Securing admin directory"})
	// see handleInstallStream's doc comment: doing this right after install avoids ever leaving admin/ at its guessable default name
	adminDirName := "admin" + appkit.RandomString(20)
	if renameErr := tenantfs.Rename(filepath.Join(hostOSPath, "admin"), filepath.Join(hostOSPath, adminDirName)); renameErr != nil {
		emit(map[string]any{"status": "Warning: could not rename admin directory: " + renameErr.Error()})
		adminDirName = "admin"
	}
	_ = tenantfs.ChmodR(filepath.Join(hostOSPath, adminDirName, "autoupgrade"), 0o777)
	_ = tenantfs.ChmodR(filepath.Join(hostOSPath, adminDirName, "themes"), 0o777)

	emit(map[string]any{"status": "Deploying admin login helper"})
	loginFilePath := filepath.Join(hostOSPath, adminDirName, openpanelLoginFileName)
	if writeErr := tenantfs.WriteFile(loginFilePath, []byte(openpanelLoginPHP), 0o644); writeErr == nil {
		_ = tenantfs.Lchown(loginFilePath, uid, uid)
	}

	// record exactly what this install created so a later uninstall can remove precisely that, not the whole docroot
	_ = installmanifest.Record(hostOSPath)

	emit(map[string]any{"status": "Saving website information to Site Manager"})
	if _, insertErr := a.DB.ExecContext(ctx,
		"INSERT INTO sites (site_name, domain_id, admin_email, version, type) VALUES (?, ?, ?, ?, ?)",
		selectedDomain, domainID, adminEmail, version, "prestashop"); insertErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "PrestaShop installed, but an error occurred while saving to Site Manager: %(error)s", "error", insertErr.Error())})
		return
	}
	websites.TriggerScreenshotGeneration(a, selectedDomain)

	_ = logger.RecordUserAction(a.Config, currentUsername, "installed PrestaShop on domain "+selectedDomain, ipAddress)
	emit(appkit.InstallDoneEvent("PrestaShop installation completed!", selectedDomain, appkit.InstallInfo{AdminPath: "/" + adminDirName + "/", AdminUsername: adminEmail, AdminEmail: adminEmail, DBName: dbName, DBUser: dbUser}))
}

// phpNewerThan reports whether version (e.g. "8.5") is newer than major.minor, an unparseable version counts as newer so the install is refused with a clear message
func phpNewerThan(version string, major, minor int) bool {
	var gotMajor, gotMinor int
	if _, err := fmt.Sscanf(version, "%d.%d", &gotMajor, &gotMinor); err != nil {
		return true
	}
	if gotMajor != major {
		return gotMajor > major
	}
	return gotMinor > minor
}
