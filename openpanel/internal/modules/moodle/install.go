package moodle

import (
	"context"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/appkit"
	"gist.github.com/stefanpejcic/openpanel/internal/core/githubapi"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/mysqlmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/webserver"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/crons"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/mysql"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/websites"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// unpackMoodleArchive extracts the GitHub tag tarball (a single top-level "moodle-X.Y.Z/" directory containing config-dist.php, admin/, lib/, and a public/ subdirectory that is the actual web root) directly into destDir, stripping that wrapper directory so destDir itself becomes the Moodle "app root" (approot) - config.php ends up at destDir/config.php, the web-served files at destDir/public/
func unpackMoodleArchive(ctx context.Context, archivePath, destDir string) error {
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

// moodleArchiveURL is GitHub's source tarball for a "X.Y.Z" tag, same tree as download.moodle.org's package
func moodleArchiveURL(version string) string {
	return "https://github.com/moodle/moodle/archive/refs/tags/v" + strings.TrimPrefix(version, "v") + ".tar.gz"
}

// handleInstallStream drives a Moodle install end to end over NDJSON: download the tag tarball from GitHub, extract it into a sibling "app root" directory (see moodle.go's package doc comment for why - Moodle 5.x's public/ split), symlink the domain's actual docroot to <approot>/public, create a MySQL database, run Moodle's own `admin/cli/install.php` non-interactively, then register a per-minute admin/cli/cron.php job via crons.AddJob (Moodle does nothing - no mail, no enrolments, no scheduled tasks - without this running)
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
	siteFullName := web.FormOr(r, "site_name", "Moodle")
	siteShortName := web.FormOr(r, "site_shortname", "moodle")

	dbName := strings.ToLower(r.FormValue("db_name"))
	if dbName == "" {
		dbName = "moodle_" + strings.ToLower(appkit.RandomString(6))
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
	approotHostPath := filepath.Join(htmlVolume, slug+"_moodleapp")
	approotContainerPath := "/var/www/html/" + slug + "_moodleapp"
	datarootHostPath := filepath.Join(htmlVolume, slug+"_moodledata")
	datarootContainerPath := "/var/www/html/" + slug + "_moodledata"

	version := strings.TrimSpace(r.FormValue("moodle_version"))
	if version != "" && !cmsapp.ValidVersion(version) {
		emit(map[string]any{"error": web.Tr(a, r, "Invalid Moodle version.")})
		return
	}
	if version == "" {
		var latestErr error
		version, latestErr = latestMoodleVersion(ctx)
		if latestErr != nil {
			emit(map[string]any{"error": web.Tr(a, r, "Could not determine latest Moodle version: %(error)s", "error", latestErr.Error()) + githubapi.PickVersionHint(latestErr)})
			return
		}
	}
	archiveName := "moodle-" + version + ".tar.gz"
	archiveDir := "/etc/openpanel/moodle/archives"
	archivePath := filepath.Join(archiveDir, archiveName)
	if _, statErr := tenantfs.Stat(archivePath); statErr != nil {
		downloadURL := moodleArchiveURL(version)
		emit(map[string]any{"status": "Downloading " + downloadURL})
		_ = tenantfs.MkdirAll(archiveDir, 0o755)
		if runErr := exec.CommandContext(ctx, "wget", "-q", "-O", archivePath, downloadURL).Run(); runErr != nil {
			_ = tenantfs.Remove(archivePath)
			emit(map[string]any{"error": web.Tr(a, r, "Error downloading Moodle %(version)s: %(error)s", "version", version, "error", runErr.Error())})
			return
		}
	} else {
		emit(map[string]any{"status": "Using existing archive " + archivePath})
	}

	emit(map[string]any{"status": "Extracting files to " + approotContainerPath})
	if unpackErr := unpackMoodleArchive(ctx, archivePath, approotHostPath); unpackErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Error extracting Moodle archive: %(error)s", "error", unpackErr.Error())})
		_ = tenantfs.RemoveAll(approotHostPath)
		return
	}

	if mkErr := tenantfs.MkdirAll(datarootHostPath, 0o755); mkErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Error creating moodledata directory: %(error)s", "error", mkErr.Error())})
		_ = tenantfs.RemoveAll(approotHostPath)
		return
	}

	// host-side chown, not `podman exec ... chown` - the archive was extracted host-side, so the files are owned by this process's own real unmapped UID, and a rootless container's "root" is confined to its own user-namespace's UID range
	emit(map[string]any{"status": "Setting files permissions and owner to '" + userContext + "'"})
	uid, uidErr := podmanmanager.GetUID(userContext)
	if uidErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Could not determine file owner: %(error)s", "error", uidErr.Error())})
		_ = tenantfs.RemoveAll(approotHostPath)
		_ = tenantfs.RemoveAll(datarootHostPath)
		return
	}
	_ = tenantfs.ChownR(approotHostPath, uid, uid)
	_ = tenantfs.ChownR(datarootHostPath, uid, uid)

	emit(map[string]any{"status": "Linking web root to Moodle's public/ directory"})
	_ = tenantfs.Remove(hostOSPath)
	// the symlink target must be the container-visible path (/var/www/html/...), not approotHostPath's host filesystem path - the symlink is created host-side but read by the php-fpm container, which only sees its own /var/www/html/ bind mount, not the host's /home/<user>/docker-data/... tree, so a host-path symlink resolves fine via `ls` but is broken (ENOENT) from inside the container, causing a 403 on every request
	if symErr := cmsapp.SymlinkDocroot(userContext, approotContainerPath+"/public", hostOSPath); symErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Error creating web root symlink: %(error)s", "error", symErr.Error())})
		_ = tenantfs.RemoveAll(approotHostPath)
		_ = tenantfs.RemoveAll(datarootHostPath)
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
			emitCleanupFiles(hostOSPath, approotHostPath, datarootHostPath, emit)
			return
		}
	}

	if mysql.DatabaseLimitReached(ctx, a, userID, currentUsername, userContext) {
		emit(map[string]any{"error": web.Tr(a, r, "You have reached the maximum number of databases allowed on your plan.") + a.UpgradeMessageForUser(ctx, userID)})
		emitCleanupFiles(hostOSPath, approotHostPath, datarootHostPath, emit)
		return
	}

	emit(map[string]any{"status": "Creating database " + dbName + " and user " + dbUser})
	const dbHost = "%"
	queries := []string{
		"CREATE DATABASE IF NOT EXISTS `" + dbName + "` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
		"CREATE USER IF NOT EXISTS '" + dbUser + "'@'" + dbHost + "' IDENTIFIED BY '" + dbPassword + "'",
		"GRANT ALL PRIVILEGES ON `" + dbName + "`.* TO '" + dbUser + "'@'%'",
		"FLUSH PRIVILEGES",
	}
	for _, q := range queries {
		if _, execErr := mysqlmanager.Exec(ctx, userContext, q, ""); execErr != nil {
			appkit.InvalidateMySQLCaches(ctx, a, userContext, currentUsername)
			emit(map[string]any{"error": web.Tr(a, r, "Error creating MySQL database and user: %(error)s", "error", execErr.Error())})
			emitCleanupFiles(hostOSPath, approotHostPath, datarootHostPath, emit)
			cmsapp.EmitCleanupDatabase(ctx, userContext, dbName, dbUser, dbHost, emit)
			return
		}
	}
	appkit.InvalidateMySQLCaches(ctx, a, userContext, currentUsername)

	dbType := "mariadb"
	if mysqlVersion == "mysql" {
		dbType = "mysqli"
	}

	emit(map[string]any{"status": "Running Moodle CLI installer (admin/cli/install.php)"})
	installArgv := append(podmanmanager.PodmanArgv(userContext, "exec", phpContainer, "php"),
		approotContainerPath+"/admin/cli/install.php",
		"--chmod=0777",
		"--lang=en",
		"--wwwroot=https://"+selectedDomain,
		"--dataroot="+datarootContainerPath,
		"--dbtype="+dbType,
		"--dbhost="+mysql.AppDBHost(userContext, mysqlVersion),
		"--dbname="+dbName,
		"--dbuser="+dbUser,
		"--dbpass="+dbPassword,
		"--prefix=mdl_",
		"--fullname="+siteFullName,
		"--shortname="+siteShortName,
		"--adminuser="+adminUser,
		"--adminpass="+adminPassword,
		"--adminemail="+adminEmail,
		"--non-interactive",
		"--agree-license")
	out, runErr := podmanmanager.Command(ctx, userContext, installArgv).CombinedOutput()
	if runErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Moodle CLI installer failed: %(output)s", "output", strings.TrimSpace(string(out)))})
		emitCleanupFiles(hostOSPath, approotHostPath, datarootHostPath, emit)
		cmsapp.EmitCleanupDatabase(ctx, userContext, dbName, dbUser, dbHost, emit)
		return
	}

	// Moodle writes cache/session data under dataroot only (config.php and the approot's PHP source stay read-only at runtime), but the php-fpm worker process's UID isn't the same UID that just ran the CLI installer above (that ran as this container's mapped "root" via podman exec, same worker-vs-install UID mismatch class of bug fixed for PrestaShop earlier) - --chmod=0777 above already asked Moodle's own installer to apply this to everything it creates under dataroot, but the dataroot directory itself (created by this Go process, not the installer) needs the same treatment explicitly
	emit(map[string]any{"status": "Setting permissions on moodledata directory"})
	_ = tenantfs.ChmodR(datarootHostPath, 0o777)

	emit(map[string]any{"status": "Registering cron job (admin/cli/cron.php, every minute)"})
	cronComment := moodleCronComment(selectedDomain)
	cronCommand := "php " + approotContainerPath + "/admin/cli/cron.php"
	if cronErr := crons.AddJob(ctx, userContext, cronComment, "0 * * * * *", phpContainer, cronCommand, true); cronErr != nil {
		emit(map[string]any{"status": "Warning: Moodle installed, but the cron job could not be registered automatically: " + cronErr.Error() + " - add it manually from Cron Jobs: schedule '0 * * * * *', container '" + phpContainer + "', command '" + cronCommand + "'."})
	}

	emit(map[string]any{"status": "Saving website information to Site Manager"})
	if _, insertErr := a.DB.ExecContext(ctx,
		"INSERT INTO sites (site_name, domain_id, admin_email, version, type) VALUES (?, ?, ?, ?, ?)",
		selectedDomain, domainID, adminEmail, version, "moodle"); insertErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Moodle installed, but an error occurred while saving to Site Manager: %(error)s", "error", insertErr.Error())})
		return
	}
	websites.TriggerScreenshotGeneration(a, selectedDomain)

	_ = logger.RecordUserAction(a.Config, currentUsername, "installed Moodle on domain "+selectedDomain, ipAddress)
	emit(appkit.InstallDoneEvent("Moodle installation completed!", selectedDomain, appkit.InstallInfo{AdminPath: "/login/index.php", AdminUsername: adminUser, AdminEmail: adminEmail, DBName: dbName, DBUser: dbUser}))
}

// emitCleanupFiles removes a failed install's docroot symlink and its backing approot/dataroot directories - always safe since install.go just created all three
func emitCleanupFiles(hostOSPath, approotHostPath, datarootHostPath string, emit func(map[string]any)) {
	_ = tenantfs.Remove(hostOSPath)
	_ = tenantfs.RemoveAll(approotHostPath)
	_ = tenantfs.RemoveAll(datarootHostPath)
	emit(map[string]any{"status": "Cleanup: removed partially-installed files"})
}
