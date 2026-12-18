package wordpress

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"sort"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/appkit"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cmsclone"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/mysqlmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/paths"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/webserver"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// ---------------------- CLONE ---------------------- //

// handleCloneWordPress mirrors clone_wordpress().
func handleCloneWordPress(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	injectedData, _ := a.InjectData(ctx, userID)
	planID, _ := injectedData["hosting_plan"].(int)
	plan, _ := a.QueryPlanDetailsByID(ctx, planID)
	websitesLimit := web.AtoiDefault(plan.WebsitesLimit, 0)
	errLimit := errors.New(web.Tr(a, r, "You have reached the maximum number of sites allowed") + plan.UpgradeMessage())

	// locked on the clone's target folder, clones and installs into other folders run at the same time and count against the limit
	lockTarget := appkit.InstallTarget(r.FormValue("target_domain"), r.FormValue("subdirectory"))
	if lockErr := appkit.BeginInstall(currentUsername, lockTarget, func(running int) error {
		websiteCount, _ := appkit.CountUserWebsites(a, userID)
		if websitesLimit != 0 && websiteCount+running >= websitesLimit {
			return errLimit
		}
		return nil
	}); lockErr != nil {
		switch {
		case errors.Is(lockErr, appkit.ErrInstallInProgress):
			web.WriteJSON(w, http.StatusOK, map[string]string{"message": web.Tr(a, r, "Abort, another installation or clone is running in that folder.")})
		case errors.Is(lockErr, errLimit):
			web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": lockErr.Error()})
		default:
			web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": lockErr.Error()})
		}
		return
	}
	defer appkit.RemoveLockFile(currentUsername, lockTarget)

	providedDomain := r.FormValue("source_domain")
	dstDomain := r.FormValue("target_domain")
	srcDB := r.FormValue("source_db")
	srcFolder := r.FormValue("source_folder")
	dstFolder := r.FormValue("subdirectory")

	dstDB := mysqlmanager.WithPrefix(a.Config, userContext, strings.ToLower(web.FormOr(r, "target_db", "wp_clone_"+generateRandomString(6))))
	dstDBUser := mysqlmanager.WithPrefix(a.Config, userContext, strings.ToLower(web.FormOr(r, "target_db_user", dstDB)))
	dstDBUserPassword := web.FormOr(r, "target_db_user_password", generateRandomString(16))

	if providedDomain == "" || dstDomain == "" || srcDB == "" || srcFolder == "" {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "Missing required form fields")})
		return
	}

	srcDomain := strings.Split(providedDomain, "/")[0]
	// without this a clone could attach a sites row to another account's domain
	if !a.CheckDomainBelongsToUser(ctx, userID, srcDomain) || !a.CheckDomainBelongsToUser(ctx, userID, dstDomain) {
		http.Error(w, "You do not own this domain.", http.StatusForbidden)
		return
	}

	var domainID int
	var docroot, phpVersion string
	row := a.DB.QueryRowContext(ctx, "SELECT domain_id, docroot, php_version FROM domains WHERE domain_url = ?", dstDomain)
	if scanErr := row.Scan(&domainID, &docroot, &phpVersion); scanErr != nil {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "Destination domain not found in database")})
		return
	}

	dstDomainWithSubdir := dstDomain
	if dstFolder != "" {
		docroot = filepath.Join(docroot, dstFolder)
		dstDomainWithSubdir = dstDomain + "/" + dstFolder
	}
	// copying over an installed site would wipe it
	if siteNameTaken(ctx, a, cloneTargetName(dstDomain, dstFolder)) {
		web.WriteJSON(w, http.StatusConflict, map[string]string{"error": web.Tr(a, r, "A website is already installed at %(target)s. Pick another domain or a new subfolder.", "target", cloneTargetName(dstDomain, dstFolder))})
		return
	}

	if !validateDomain(srcDomain) || !validateDomain(dstDomain) || !validateDB(srcDB) || !validateDB(dstDB) ||
		!validateDB(dstDBUser) || !cmsclone.ValidDocroot(srcFolder) || !cmsclone.ValidDocroot(docroot) {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "Invalid input or unsafe docroot")})
		return
	}

	webServer := webserver.GetEnvFileValue(userContext, "WEB_SERVER")
	isLitespeed := strings.Contains(strings.ToLower(webServer), "litespeed")
	phpContainer := webServer
	if !isLitespeed {
		phpContainer = "php-fpm-" + phpVersion
	}

	dumpCmd, mysqlVersion, dumpCmdErr := cmsclone.SelectDumpCommand(userContext)
	if dumpCmdErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": dumpCmdErr.Error()})
		return
	}

	const wwwBaseDirectory = "/var/www/html/"
	baseDirectory := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/"
	srcPath := strings.Replace(filepath.Clean(srcFolder), wwwBaseDirectory, baseDirectory, 1)
	dstPath := strings.Replace(filepath.Clean(docroot), wwwBaseDirectory, baseDirectory, 1)

	if info, statErr := tenantfs.Stat(srcPath); statErr != nil || !info.IsDir() {
		web.WriteJSON(w, http.StatusNotFound, map[string]string{"error": web.Tr(a, r, "Source folder not found: %(folder)s", "folder", srcFolder)})
		return
	}

	if mkErr := tenantfs.MkdirAll(dstPath, 0o755); mkErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Failed to copy WordPress files: %(error)s", "error", mkErr.Error())})
		return
	}

	includeUploads := r.FormValue("include_uploads") != "0"
	rewriteURLs := r.FormValue("rewrite_urls") != "0"

	for _, item := range wordpressFiles {
		// the copy has to open also when the source is in maintenance mode
		if item == ".maintenance" {
			continue
		}
		srcItem := filepath.Join(srcPath, item)
		dstItem := filepath.Join(dstPath, item)
		info, statErr := tenantfs.Stat(srcItem)
		if statErr != nil {
			continue
		}
		var cpErr error
		if info.IsDir() && item == "wp-content" && !includeUploads {
			cpErr = copyDirExcept(srcItem, dstItem, "uploads")
		} else if info.IsDir() {
			_ = tenantfs.MkdirAll(dstItem, 0o755)
			cpErr = tenantfs.CopyDir(srcItem, dstItem)
		} else {
			_ = tenantfs.MkdirAll(filepath.Dir(dstItem), 0o755)
			cpErr = tenantfs.CopyFile(srcItem, dstItem, info.Mode().Perm())
		}
		if cpErr != nil {
			web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Failed to copy WordPress files: %(error)s", "error", cpErr.Error())})
			return
		}
	}
	cmsclone.ChownRecursive(ctx, userContext, dstPath)

	// the old inline dump wrapped db names in backticks inside bash -c, which ran them as commands and left the clone's database empty
	if _, dbErr := cmsclone.CreateDatabaseAndDump(ctx, userContext, mysqlVersion, dumpCmd, srcDB, dstDB, dstDBUser, dstDBUserPassword); dbErr != nil {
		if cmsclone.DumpStageFailed(dbErr) {
			web.WriteJSON(w, http.StatusInternalServerError, map[string]any{"status": "error", "step": "command_failed"})
		} else {
			web.WriteJSON(w, http.StatusInternalServerError, map[string]any{"status": "error", "details": dbErr.Error()})
		}
		return
	}

	wpConfigFile := filepath.Join(dstPath, "wp-config.php")
	content, readErr := tenantfs.ReadFile(wpConfigFile)
	if readErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]any{"status": "error", "details": readErr.Error()})
		return
	}
	strContent := string(content)
	strContent = cloneDBNameRE.ReplaceAllString(strContent, "define('DB_NAME', '"+cmsapp.EscapePHPSingleQuoted(dstDB)+"');")
	strContent = cloneDBUserRE.ReplaceAllString(strContent, "define('DB_USER', '"+cmsapp.EscapePHPSingleQuoted(dstDBUser)+"');")
	strContent = cloneDBPasswordRE.ReplaceAllString(strContent, "define('DB_PASSWORD', '"+cmsapp.EscapePHPSingleQuoted(dstDBUserPassword)+"');")
	if writeErr := tenantfs.WriteFile(wpConfigFile, []byte(strContent), 0o644); writeErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]any{"status": "error", "details": writeErr.Error()})
		return
	}

	if !strings.Contains(strContent, dstDB) {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]any{"status": "error", "step": "Failed to set DB_NAME constant in " + docroot})
		return
	}

	wpBase := podmanmanager.BuildWPCLIBaseCommand(userContext, phpContainer)
	if rewriteURLs {
		searchReplaceArgv := append(append([]string{}, wpBase...), "search-replace",
			"https://"+providedDomain, "https://"+dstDomainWithSubdir, "--all-tables", "--skip-columns=guid",
			"--path="+docroot, "--skip-themes", "--allow-root")
		_ = podmanmanager.Command(ctx, userContext, searchReplaceArgv).Run()
	}

	rewriteFlushArgv := append(append([]string{}, wpBase...), "rewrite", "flush", "--hard", "--path="+docroot, "--skip-themes", "--allow-root")
	_ = podmanmanager.Command(ctx, userContext, rewriteFlushArgv).Run()

	cacheFlushArgv := append(append([]string{}, wpBase...), "cache", "flush", "--path="+docroot, "--skip-themes", "--allow-root")
	_ = podmanmanager.Command(ctx, userContext, cacheFlushArgv).Run()

	if isLitespeed {
		_ = webserver.ReloadWebserver(context.Background(), userContext, webServer)
	}

	_ = a.Cache.Delete(ctx, fmt.Sprintf("get_user_websites:%d", userID))

	adminEmail := web.FormOr(r, "admin_email", "admin@"+dstDomain)
	wpVersion := web.FormOr(r, "wordpress_version", "latest")
	if _, insertErr := a.DB.ExecContext(ctx, `
		INSERT INTO sites (site_name, domain_id, admin_email, version, type)
		VALUES (?, ?, ?, ?, ?)
		ON DUPLICATE KEY UPDATE domain_id = VALUES(domain_id), admin_email = VALUES(admin_email), version = VALUES(version), type = VALUES(type)`,
		dstDomainWithSubdir, domainID, adminEmail, wpVersion, "wordpress"); insertErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]any{"status": "error", "details": insertErr.Error()})
		return
	}

	_ = logger.RecordUserAction(a.Config, currentUsername, "cloned WordPress website from "+providedDomain+" to "+dstDomainWithSubdir, reqip.ClientIP(r))

	web.WriteJSON(w, http.StatusOK, map[string]any{
		"status": "success", "source": providedDomain, "target": dstDomainWithSubdir,
		"source_path": srcPath, "target_path": dstPath, "target_db": dstDB,
	})
}

// copyDirExcept copies src into dst like CopyDir but leaves out one top-level entry, which is created empty
func copyDirExcept(src, dst, skip string) error {
	if err := tenantfs.MkdirAll(dst, 0o755); err != nil {
		return err
	}
	entries, err := tenantfs.ReadDir(src)
	if err != nil {
		return err
	}
	for _, e := range entries {
		if e.Name() == skip {
			continue
		}
		from, to := filepath.Join(src, e.Name()), filepath.Join(dst, e.Name())
		info, infoErr := tenantfs.Lstat(from)
		if infoErr != nil {
			return infoErr
		}
		switch {
		case info.IsDir():
			if err := tenantfs.MkdirAll(to, info.Mode().Perm()); err != nil {
				return err
			}
			err = tenantfs.CopyDir(from, to)
		case info.Mode()&os.ModeSymlink != 0:
			var link string
			if link, err = tenantfs.Readlink(from); err == nil {
				err = tenantfs.Symlink(link, to)
			}
		case info.Mode().IsRegular():
			err = tenantfs.CopyFile(from, to, info.Mode().Perm())
		}
		if err != nil {
			return err
		}
	}
	return tenantfs.MkdirAll(filepath.Join(dst, skip), 0o755)
}

var (
	cloneDBNameRE     = regexp.MustCompile(`define\(\s*'DB_NAME'\s*,\s*'.*?'\s*\);`)
	cloneDBUserRE     = regexp.MustCompile(`define\(\s*'DB_USER'\s*,\s*'.*?'\s*\);`)
	cloneDBPasswordRE = regexp.MustCompile(`define\(\s*'DB_PASSWORD'\s*,\s*'.*?'\s*\);`)
)

// ---------------------- REMOVE ---------------------- //

// handleRemoveWordPress mirrors remove_wordpress().
func handleRemoveWordPress(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	id := r.FormValue("id")

	var siteName, docroot string
	row := a.DB.QueryRowContext(ctx, `
		SELECT sites.site_name, domains.docroot
		FROM sites
		JOIN domains ON domains.domain_url = SUBSTRING_INDEX(sites.site_name, '/', 1)
		WHERE sites.id = ?`, id)
	if scanErr := row.Scan(&siteName, &docroot); scanErr != nil {
		web.FlashRedirect(a, w, r, "error", "No data found for the provided site ID", "/sites")
		return
	}

	parts := strings.Split(siteName, "/")
	selectedDomain := parts[0]
	subdirectory := parts[1:]

	if docroot == "" {
		web.FlashRedirect(a, w, r, "error", "WordPress installation not found in the database", "/sites")
		return
	}
	// rows from before install validated the subdirectory can still hold ..
	if _, subErr := paths.CleanSubdir(strings.Join(subdirectory, "/")); subErr != nil {
		web.FlashRedirect(a, w, r, "error", subErr.Error(), "/sites")
		return
	}

	realInstallPath := strings.TrimPrefix(docroot, "/var/www/html/")
	if len(subdirectory) > 0 {
		realInstallPath = filepath.Join(append([]string{realInstallPath}, subdirectory...)...)
	}

	if !a.CheckDomainBelongsToUser(ctx, userID, selectedDomain) {
		http.Error(w, "You do not own this domain.", http.StatusForbidden)
		return
	}

	volume := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/" + realInstallPath
	wpConfigFile := filepath.Join(volume, "wp-config.php")
	content, _ := tenantfs.ReadFile(wpConfigFile)

	dbNameMatch := removeDBNameRE.FindStringSubmatch(string(content))
	dbUserMatch := removeDBUserRE.FindStringSubmatch(string(content))

	if dbNameMatch != nil && dbUserMatch != nil && droppableDB(dbNameMatch[1]) && validWPConfigName(dbUserMatch[1]) {
		dbName, dbUser := dbNameMatch[1], dbUserMatch[1]
		_, _ = mysqlmanager.Exec(ctx, userContext, "DROP DATABASE IF EXISTS `"+dbName+"`", "")
		_, _ = mysqlmanager.Exec(ctx, userContext, "DROP USER IF EXISTS '"+dbUser+"'@'%'", "")
		appkit.InvalidateMySQLCaches(ctx, a, userContext, currentUsername)
	} else {
		web.Flash(a, w, r, "warning", "Database name or user in wp-config.php is missing or unsafe, so the database was kept")
	}

	var toDelete []string
	for _, item := range wordpressFiles {
		itemPath := filepath.Join(volume, item)
		if _, statErr := tenantfs.Stat(itemPath); statErr == nil {
			toDelete = append(toDelete, itemPath)
		}
	}
	for _, p := range toDelete {
		_ = tenantfs.RemoveAll(p)
	}

	if _, delErr := a.DB.ExecContext(ctx, "DELETE FROM sites WHERE id = ?", id); delErr != nil {
		message := "An error occurred during WordPress uninstall."
		web.Flash(a, w, r, "error", message)
		_, _ = w.Write([]byte(message))
		return
	}

	_ = a.Cache.Delete(ctx, fmt.Sprintf("get_user_websites:%d", userID))
	_ = logger.RecordUserAction(a.Config, currentUsername, "uninstalled WordPress website for "+selectedDomain, reqip.ClientIP(r))

	message := "WordPress uninstalled successfully!"
	web.Flash(a, w, r, "success", message)
	_, _ = w.Write([]byte(message))
}

var (
	removeDBNameRE = regexp.MustCompile(`define\(\s*'DB_NAME'\s*,\s*'([^']+)'`)
	removeDBUserRE = regexp.MustCompile(`define\(\s*'DB_USER'\s*,\s*'([^']+)'`)
)

// ---------------------- DETACH ---------------------- //

// handleDetachWordPress mirrors detach_wordpress().
func handleDetachWordPress(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	id := r.FormValue("id")
	if id == "" {
		web.FlashRedirect(a, w, r, "error", "Missing site ID.", "/sites")
		return
	}

	var siteName string
	row := a.DB.QueryRowContext(ctx, `
		SELECT sites.site_name
		FROM sites
		JOIN domains ON domains.domain_url = SUBSTRING_INDEX(sites.site_name, '/', 1)
		WHERE sites.id = ?
		LIMIT 1`, id)
	if scanErr := row.Scan(&siteName); scanErr != nil {
		web.FlashRedirect(a, w, r, "error", "No data found for the provided site ID", "/sites")
		return
	}

	domainName := strings.Split(siteName, "/")[0]
	if !a.CheckDomainBelongsToUser(ctx, userID, domainName) {
		http.Error(w, "You do not own this domain.", http.StatusForbidden)
		return
	}

	if _, delErr := a.DB.ExecContext(ctx, "DELETE FROM sites WHERE id = ?", id); delErr != nil {
		message := "An error occurred during WordPress detachment. Please try again."
		web.Flash(a, w, r, "error", message)
		_, _ = w.Write([]byte("An error occurred during WordPress detachment."))
		return
	}

	_ = logger.RecordUserAction(a.Config, currentUsername, "detached WordPress website", reqip.ClientIP(r))
	_ = a.Cache.Delete(ctx, fmt.Sprintf("get_user_websites:%d", userID))
	web.Flash(a, w, r, "success", "WordPress installation detached from Manager.")
	_, _ = w.Write([]byte("WordPress detachment completed successfully!"))
}

// ---------------------- SHARED SCAN/RELOAD HELPERS ---------------------- //

func getDomainID(ctx context.Context, a *appctx.App, domainName string) (int, bool) {
	var domainID int
	row := a.DB.QueryRowContext(ctx, "SELECT domain_id FROM domains WHERE domain_url = ?", domainName)
	if err := row.Scan(&domainID); err != nil {
		return 0, false
	}
	return domainID, true
}

func checkSiteAlreadyExistsForUser(ctx context.Context, a *appctx.App, siteName string) bool {
	var id int
	row := a.DB.QueryRowContext(ctx, "SELECT id FROM sites WHERE site_name = ?", siteName)
	return row.Scan(&id) == nil
}

// walkForWPConfig walks base looking for wp-config.php files, never descending into skipDirs - mirrors os.walk(base_directory) with dirs[:] = [d for d in dirs if d not in SKIP_DIRS].
func walkForWPConfig(base string, onFound func(dir string)) {
	_ = tenantfs.WalkDir(base, func(path string, d os.DirEntry, err error) error {
		if err != nil {
			return nil
		}
		if d.IsDir() {
			if skipDirs[d.Name()] {
				return filepath.SkipDir
			}
			return nil
		}
		if d.Name() == "wp-config.php" {
			onFound(filepath.Dir(path))
		}
		return nil
	})
}

// walkUserWPInstalls finds wp-config.php files in the account's html volume and passes each install's path as the php container sees it
func walkUserWPInstalls(userContext string, onFound func(containerRoot string)) {
	baseDirectory := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data"
	walkForWPConfig(baseDirectory+"/", func(root string) {
		onFound(containerPathForHostRoot(baseDirectory, root))
	})
}

func containerPathForHostRoot(baseDirectory, root string) string {
	return "/var/www/html" + strings.TrimPrefix(root, baseDirectory)
}

func phpContainerForUser(userContext string) string {
	webServer := webserver.GetEnvFileValue(userContext, "WEB_SERVER")
	if strings.Contains(strings.ToLower(webServer), "litespeed") {
		return webServer
	}
	defaultVersion := webserver.GetEnvFileValue(userContext, "DEFAULT_PHP_VERSION")
	return "php-fpm-" + defaultVersion
}

// ---------------------- RELOAD DATA ---------------------- //

// handleReloadWordPressData mirrors reload_wordpress_data_in_wpmanager().
func handleReloadWordPressData(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	phpContainer := phpContainerForUser(userContext)
	wpBase := podmanmanager.BuildWPCLIBaseCommand(userContext, phpContainer)

	// used to walk the panel's own /var/www/html instead of the account's volume, so it never found anything
	walkUserWPInstalls(userContext, func(root string) {
		siteURLArgv := append(append([]string{}, wpBase...), "--skip-themes", "--allow-root", "--path="+root, "option", "get", "siteurl")
		out, _ := podmanmanager.Command(ctx, userContext, siteURLArgv).Output()
		siteURL := strings.TrimSpace(string(out))
		siteName := strings.TrimPrefix(strings.TrimPrefix(siteURL, "http://"), "https://")

		domainName := siteName
		if idx := strings.Index(siteName, "/"); idx != -1 {
			domainName = siteName[:idx]
		}

		if !a.CheckDomainBelongsToUser(ctx, userID, domainName) {
			return
		}
		if !checkSiteAlreadyExistsForUser(ctx, a, siteName) {
			return
		}

		emailArgv := append(append([]string{}, wpBase...), "--skip-themes", "--allow-root", "--path="+root, "option", "get", "admin_email")
		emailOut, emailErr := podmanmanager.Command(ctx, userContext, emailArgv).Output()
		adminEmail := strings.TrimSpace(string(emailOut))
		if emailErr != nil || !strings.Contains(adminEmail, "@") {
			return
		}

		versionArgv := append(append([]string{}, wpBase...), "--skip-themes", "--allow-root", "--path="+root, "core", "version")
		versionOut, versionErr := podmanmanager.Command(ctx, userContext, versionArgv).Output()
		if versionErr != nil {
			return
		}
		version := strings.TrimSpace(string(versionOut))

		if _, execErr := a.DB.ExecContext(ctx, "UPDATE sites SET admin_email = ?, version = ? WHERE site_name = ?", adminEmail, version, siteName); execErr != nil {
			return
		}
		_ = a.Cache.Delete(ctx, fmt.Sprintf("get_user_websites:%d", userID))
	})

	_, _ = w.Write([]byte("Scan completed. Found installations:\n\n"))
}

// ---------------------- SCAN ---------------------- //

// handleScanWordPress mirrors scan_wordpress().
func handleScanWordPress(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	// a site still being installed would be picked up half written
	if appkit.InstallRunning(currentUsername) {
		_, _ = w.Write([]byte("Scan skipped. WordPress installation is currently running."))
		return
	}

	_ = logger.RecordUserAction(a.Config, currentUsername, "initiated scan for WordPress installations", reqip.ClientIP(r))

	wwwBaseDirectory := "/var/www/html/"
	baseDirectory := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/"
	phpContainer := phpContainerForUser(userContext)
	wpBase := podmanmanager.BuildWPCLIBaseCommand(userContext, phpContainer)

	type found struct {
		configFile, domain, email, version string
	}
	var installations []found

	walkForWPConfig(baseDirectory, func(root string) {
		containerRoot := strings.Replace(root, baseDirectory, wwwBaseDirectory, 1)
		configFilePath := strings.TrimPrefix(containerRoot, "/")

		siteURLArgv := append(append([]string{}, wpBase...), "--skip-themes", "--allow-root", "--path="+containerRoot, "option", "get", "siteurl")
		out, runErr := podmanmanager.Command(ctx, userContext, siteURLArgv).Output()
		if runErr != nil {
			return
		}
		lines := strings.Split(strings.TrimSpace(string(out)), "\n")
		siteURL := ""
		for _, l := range lines {
			if strings.TrimSpace(l) != "" {
				siteURL = strings.TrimSpace(l)
			}
		}
		siteName := strings.TrimPrefix(strings.TrimPrefix(siteURL, "http://"), "https://")
		domainName := siteName
		if idx := strings.Index(siteName, "/"); idx != -1 {
			domainName = siteName[:idx]
		}

		// siteurl comes from the site's own database, so the folder part gets the same check installs do
		if !a.CheckDomainBelongsToUser(ctx, userID, domainName) || !validSiteName(siteName) {
			return
		}
		if checkSiteAlreadyExistsForUser(ctx, a, siteName) {
			return
		}

		emailArgv := append(append([]string{}, wpBase...), "--skip-themes", "--allow-root", "--path="+containerRoot, "option", "get", "admin_email")
		emailOut, emailErr := podmanmanager.Command(ctx, userContext, emailArgv).Output()
		adminEmail := strings.TrimSpace(string(emailOut))
		if emailErr != nil || !strings.Contains(adminEmail, "@") {
			return
		}

		versionArgv := append(append([]string{}, wpBase...), "--skip-themes", "--allow-root", "--path="+containerRoot, "core", "version")
		versionOut, versionErr := podmanmanager.Command(ctx, userContext, versionArgv).Output()
		if versionErr != nil {
			return
		}
		version := strings.TrimSpace(string(versionOut))

		domainID, _ := getDomainID(ctx, a, domainName)
		if _, insertErr := a.DB.ExecContext(ctx, "INSERT INTO sites (site_name, domain_id, admin_email, version, type) VALUES (?, ?, ?, ?, ?)",
			siteName, domainID, adminEmail, version, "WordPress"); insertErr != nil {
			return
		}
		_ = a.Cache.Delete(ctx, fmt.Sprintf("get_user_websites:%d", userID))

		installations = append(installations, found{configFile: configFilePath, domain: domainName, email: adminEmail, version: version})
	})

	var summary strings.Builder
	summary.WriteString("Scan completed. Found installations:\n\n")
	for _, inst := range installations {
		summary.WriteString("WordPress installation: " + inst.configFile + "\n")
		summary.WriteString("WordPress Version: " + inst.version + "\n\n")
	}
	_, _ = w.Write([]byte(summary.String()))
}

// ---------------------- SECURE ---------------------- //

var wpManagerRuleRE = regexp.MustCompile(`\bwp_manager_\w+\b`)

// handleWordPressSecure mirrors wordpress_secure().
func handleWordPressSecure(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	providedDomain := r.PathValue("provided_domain")

	if r.Method == http.MethodGet {
		if providedDomain == "" {
			out, runErr := exec.CommandContext(ctx, "opencli", "websites-secure", "--list-available-rules").CombinedOutput()
			if runErr != nil {
				web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Failed to list available rules: %(output)s", "output", string(out))})
				return
			}
			rules := wpManagerRuleRE.FindAllString(string(out), -1)
			if rules == nil {
				rules = []string{}
			}
			sort.Strings(rules)
			web.WriteJSON(w, http.StatusOK, rules)
			return
		}

		domain := strings.Split(providedDomain, "/")[0]
		if !a.CheckDomainBelongsToUser(ctx, userID, domain) {
			http.Error(w, "You do not own this domain.", http.StatusForbidden)
			return
		}

		configPath := "/etc/openpanel/caddy/domains/" + domain + ".conf"
		content, readErr := tenantfs.ReadFile(configPath)
		if readErr != nil {
			web.WriteJSON(w, http.StatusNotFound, map[string]string{"error": web.Tr(a, r, "Config file not found")})
			return
		}
		matches := wpManagerRuleRE.FindAllString(string(content), -1)
		seen := map[string]bool{}
		unique := []string{}
		for _, m := range matches {
			if !seen[m] {
				seen[m] = true
				unique = append(unique, m)
			}
		}
		sort.Strings(unique)
		web.WriteJSON(w, http.StatusOK, unique)
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}
	domain := strings.Split(providedDomain, "/")[0]
	if !a.CheckDomainBelongsToUser(ctx, userID, domain) {
		http.Error(w, "You do not own this domain.", http.StatusForbidden)
		return
	}
	_ = r.ParseForm()
	var validRules []string
	for key := range r.PostForm {
		if apiWPManagerRuleFullRE.MatchString(key) {
			validRules = append(validRules, key)
		}
	}

	argv := []string{"opencli", "websites-secure", domain}
	var logAction string
	if len(validRules) > 0 {
		logAction = "enabled hardened rules for domain " + domain + " using WP Manager"
		argv = append(argv, "--rules="+strings.Join(validRules, " "))
	} else {
		logAction = "disabled hardened rules for domain " + domain + " using WP Manager"
		argv = append(argv, "--disable-all")
	}

	if runErr := exec.CommandContext(ctx, argv[0], argv[1:]...).Run(); runErr == nil {
		_ = logger.RecordUserAction(a.Config, currentUsername, logAction, reqip.ClientIP(r))
		web.Flash(a, w, r, "success", "Hardening rules have been successfully applied to the website")
	} else {
		web.Flash(a, w, r, "error", "Failed to apply hardening rules to the website - please try again")
	}

	http.Redirect(w, r, "/website?domain="+providedDomain, http.StatusFound)
}

// cloneTargetName is the site name a clone would get, the same shape as sites.site_name
func cloneTargetName(domain, folder string) string {
	folder = strings.Trim(strings.TrimSpace(folder), "/")
	if folder == "" {
		return domain
	}
	return domain + "/" + folder
}

func siteNameTaken(ctx context.Context, a *appctx.App, name string) bool {
	var n int
	if err := a.DB.QueryRowContext(ctx, "SELECT COUNT(*) FROM sites WHERE site_name = ?", name).Scan(&n); err != nil {
		return false
	}
	return n > 0
}
