package ojs

import (
	"net/http"
	"path/filepath"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/appkit"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cmsclone"
	"gist.github.com/stefanpejcic/openpanel/internal/core/mysqlmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/webserver"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/crons"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// mirrors moodle/clone.go's shape (site-limit check, DB create+dump via internal/core/cmsclone, sites insert, cron registration), but docroot is a symlink so this resolves the approot/files siblings itself via appkit.SiteSlug(), and config.inc.php's INI syntax needs line-based regex instead of Moodle's $CFG-> assignments

// handleOJSClone mirrors moodle/clone.go's handleMoodleClone, adapted for OJS's approot/files/symlink layout (see install.go) and config.inc.php's INI format
func handleOJSClone(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	websiteCount, _ := appkit.CountUserWebsites(a, userID)
	if !cmsclone.WithinSiteLimit(ctx, a, userID, websiteCount) {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "You have reached the maximum number of sites allowed") + a.UpgradeMessageForUser(ctx, userID)})
		return
	}

	providedDomain := r.FormValue("source_domain")
	dstDomain := r.FormValue("target_domain")
	srcDB := r.FormValue("source_db")
	dstFolder := r.FormValue("subdirectory")

	dstDB := mysqlmanager.WithPrefix(a.Config, userContext, strings.ToLower(web.FormOr(r, "target_db", "ojs_clone_"+appkit.RandomString(6))))
	dstDBUser := mysqlmanager.WithPrefix(a.Config, userContext, strings.ToLower(web.FormOr(r, "target_db_user", dstDB)))
	dstDBUserPassword := web.FormOr(r, "target_db_user_password", appkit.RandomString(16))

	if providedDomain == "" || dstDomain == "" || srcDB == "" {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "Missing required form fields")})
		return
	}

	domainID, docroot, phpVersion, dstDomainWithSubdir, ok := cmsclone.ResolveDestination(ctx, a, dstDomain, dstFolder)
	if !ok {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "Destination domain not found in database")})
		return
	}

	srcDomain := strings.Split(providedDomain, "/")[0]

	if !cmsclone.ValidDomain(srcDomain) || !cmsclone.ValidDomain(dstDomain) || !cmsclone.ValidDB(srcDB) || !cmsclone.ValidDB(dstDB) || !cmsclone.ValidDB(dstDBUser) {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "Invalid input")})
		return
	}
	if !a.CheckDomainBelongsToUser(ctx, userID, srcDomain) || !a.CheckDomainBelongsToUser(ctx, userID, dstDomain) {
		http.Error(w, "You do not own this domain.", http.StatusForbidden)
		return
	}

	dumpCmd, mysqlVersion, dumpCmdErr := cmsclone.SelectDumpCommand(userContext)
	if dumpCmdErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": dumpCmdErr.Error()})
		return
	}

	htmlVolume := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/"
	srcSlug := appkit.SiteSlug(providedDomain)
	dstSlug := appkit.SiteSlug(dstDomainWithSubdir)

	srcApprootHostPath := filepath.Join(htmlVolume, srcSlug+"_ojsapp")
	srcFilesHostPath := filepath.Join(htmlVolume, srcSlug+"_ojsfiles")
	dstApprootHostPath := filepath.Join(htmlVolume, dstSlug+"_ojsapp")
	dstApprootContainerPath := "/var/www/html/" + dstSlug + "_ojsapp"
	dstFilesHostPath := filepath.Join(htmlVolume, dstSlug+"_ojsfiles")
	dstFilesContainerPath := "/var/www/html/" + dstSlug + "_ojsfiles"

	if info, statErr := tenantfs.Stat(srcApprootHostPath); statErr != nil || !info.IsDir() {
		web.WriteJSON(w, http.StatusNotFound, map[string]string{"error": web.Tr(a, r, "Source OJS app directory not found: %(path)s", "path", srcApprootHostPath)})
		return
	}

	if mkErr := tenantfs.MkdirAll(dstApprootHostPath, 0o755); mkErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Failed to copy OJS files: %(error)s", "error", mkErr.Error())})
		return
	}
	if cpErr := tenantfs.CopyDir(srcApprootHostPath, dstApprootHostPath); cpErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Failed to copy OJS app files: %(error)s", "error", cpErr.Error())})
		return
	}
	if mkErr := tenantfs.MkdirAll(dstFilesHostPath, 0o755); mkErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Failed to create OJS files directory: %(error)s", "error", mkErr.Error())})
		return
	}
	if cpErr := tenantfs.CopyDir(srcFilesHostPath, dstFilesHostPath); cpErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Failed to copy OJS files directory: %(error)s", "error", cpErr.Error())})
		return
	}
	cmsclone.ChownRecursive(ctx, userContext, dstApprootHostPath, dstFilesHostPath)
	_ = tenantfs.ChmodR(dstFilesHostPath, 0o777)

	// the symlink target must be the container-visible path, not the host filesystem path - same gotcha install.go's symlink call documents
	const wwwBaseDirectory = "/var/www/html/"
	dstHostOSPath := strings.Replace(filepath.Clean(docroot), wwwBaseDirectory, htmlVolume, 1)
	if !strings.HasPrefix(dstHostOSPath, htmlVolume) {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "Invalid destination path.")})
		_ = tenantfs.RemoveAll(dstApprootHostPath)
		_ = tenantfs.RemoveAll(dstFilesHostPath)
		return
	}
	if _, statErr := tenantfs.Lstat(dstHostOSPath); statErr == nil {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "Destination path %(docroot)s already exists.", "docroot", docroot)})
		_ = tenantfs.RemoveAll(dstApprootHostPath)
		_ = tenantfs.RemoveAll(dstFilesHostPath)
		return
	}
	if symErr := cmsapp.SymlinkDocroot(userContext, dstApprootContainerPath, dstHostOSPath); symErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Error creating web root symlink: %(error)s", "error", symErr.Error())})
		_ = tenantfs.RemoveAll(dstApprootHostPath)
		_ = tenantfs.RemoveAll(dstFilesHostPath)
		return
	}

	escapedPassword, dbErr := cmsclone.CreateDatabaseAndDump(ctx, userContext, mysqlVersion, dumpCmd, srcDB, dstDB, dstDBUser, dstDBUserPassword)
	if dbErr != nil {
		if cmsclone.DumpStageFailed(dbErr) {
			web.WriteJSON(w, http.StatusInternalServerError, map[string]any{"status": "error", "step": "command_failed"})
		} else {
			web.WriteJSON(w, http.StatusInternalServerError, map[string]any{"status": "error", "details": dbErr.Error()})
		}
		return
	}

	configFile := filepath.Join(dstApprootHostPath, "config.inc.php")
	content, readErr := tenantfs.ReadFile(configFile)
	if readErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]any{"status": "error", "details": readErr.Error()})
		return
	}
	strContent := string(content)
	strContent = iniDatabaseNameRE.ReplaceAllString(strContent, iniBare("name", dstDB))
	strContent = iniDatabaseUsernameRE.ReplaceAllString(strContent, iniBare("username", dstDBUser))
	strContent = iniDatabasePasswordRE.ReplaceAllString(strContent, iniBare("password", escapedPassword))
	strContent = iniBaseURLRE.ReplaceAllString(strContent, iniQuoted("base_url", "https://"+dstDomainWithSubdir))
	strContent = iniFilesDirRE.ReplaceAllString(strContent, iniBare("files_dir", dstFilesContainerPath))
	if writeErr := tenantfs.WriteFile(configFile, []byte(strContent), 0o644); writeErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]any{"status": "error", "details": writeErr.Error()})
		return
	}
	if !strings.Contains(strContent, dstDB) {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]any{"status": "error", "step": "Failed to set 'name' in config.inc.php"})
		return
	}

	webServer := webserver.GetEnvFileValue(userContext, "WEB_SERVER")
	isLitespeed := strings.Contains(strings.ToLower(webServer), "litespeed")
	phpContainer := webServer
	if !isLitespeed {
		phpContainer = "php-fpm-" + phpVersion
	}
	cronComment := ojsCronComment(dstDomainWithSubdir)
	cronCommand := "php " + dstApprootContainerPath + "/lib/pkp/tools/scheduler.php run"
	_ = crons.AddJob(ctx, userContext, cronComment, "0 * * * * *", phpContainer, cronCommand, true)

	adminEmail := web.FormOr(r, "admin_email", "admin@"+dstDomain)
	ojsVersion := web.FormOr(r, "ojs_version", "latest")
	// rewrites hardcoded source-domain URLs left in the database, the generic equivalent of wp-cli's search-replace which OJS lacks
	cmsclone.SearchReplaceDatabase(ctx, userContext, dstDB, "https://"+providedDomain, "https://"+dstDomainWithSubdir)

	cmsclone.FinalizeSite(ctx, w, r, cmsclone.FinalizeParams{
		App: a, WriteJSON: web.WriteJSON, UserID: userID, Username: currentUsername,
		CMSDisplayName: "OJS", CMSType: "ojs",
		ProvidedDomain: providedDomain, DstDomainWithSubdir: dstDomainWithSubdir, DomainID: domainID,
		AdminEmail: adminEmail, Version: ojsVersion,
		SrcPath: srcApprootHostPath, DstPath: dstApprootHostPath, DstDB: dstDB,
	})
}
