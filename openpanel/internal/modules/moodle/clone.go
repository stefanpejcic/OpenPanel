package moodle

import (
	"net/http"
	"path/filepath"
	"regexp"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/appkit"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cmsclone"
	"gist.github.com/stefanpejcic/openpanel/internal/core/mysqlmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/siteurl"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/webserver"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/crons"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// the docroot is a symlink, so the clone copies the _moodleapp and _moodledata folders instead of it

var (
	cloneMoodleDBNameRE     = regexp.MustCompile(`CFG->dbname\s*=\s*'[^']*'`)
	cloneMoodleDBUserRE     = regexp.MustCompile(`CFG->dbuser\s*=\s*'[^']*'`)
	cloneMoodleDBPasswordRE = regexp.MustCompile(`CFG->dbpass\s*=\s*'[^']*'`)
	cloneMoodleWwwrootRE    = regexp.MustCompile(`CFG->wwwroot\s*=\s*'[^']*'`)
	cloneMoodleDatarootRE   = regexp.MustCompile(`CFG->dataroot\s*=\s*'[^']*'`)
)

// handleMoodleClone is cmsapp.HandleClone adapted for Moodle's approot/dataroot/symlink layout (see install.go)
func handleMoodleClone(a *appctx.App, w http.ResponseWriter, r *http.Request) {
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

	dstDB := mysqlmanager.WithPrefix(a.Config, userContext, strings.ToLower(web.FormOr(r, "target_db", "moodle_clone_"+appkit.RandomString(6))))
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

	// a "../.." in subdirectory could leave /var/www/html, so check the final path
	if !cmsclone.ValidDomain(srcDomain) || !cmsclone.ValidDomain(dstDomain) || !cmsclone.ValidDB(srcDB) || !cmsclone.ValidDB(dstDB) || !cmsclone.ValidDB(dstDBUser) || !cmsclone.ValidDocroot(docroot) {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "Invalid input or unsafe docroot")})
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

	srcApprootHostPath := filepath.Join(htmlVolume, srcSlug+"_moodleapp")
	srcDatarootHostPath := filepath.Join(htmlVolume, srcSlug+"_moodledata")
	dstApprootHostPath := filepath.Join(htmlVolume, dstSlug+"_moodleapp")
	dstApprootContainerPath := "/var/www/html/" + dstSlug + "_moodleapp"
	dstDatarootHostPath := filepath.Join(htmlVolume, dstSlug+"_moodledata")
	dstDatarootContainerPath := "/var/www/html/" + dstSlug + "_moodledata"

	if info, statErr := tenantfs.Stat(srcApprootHostPath); statErr != nil || !info.IsDir() {
		web.WriteJSON(w, http.StatusNotFound, map[string]string{"error": web.Tr(a, r, "Source Moodle app directory not found: %(path)s", "path", srcApprootHostPath)})
		return
	}

	if mkErr := tenantfs.MkdirAll(dstApprootHostPath, 0o755); mkErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Failed to copy Moodle files: %(error)s", "error", mkErr.Error())})
		return
	}
	if cpErr := tenantfs.CopyDir(srcApprootHostPath, dstApprootHostPath); cpErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Failed to copy Moodle app files: %(error)s", "error", cpErr.Error())})
		return
	}
	if mkErr := tenantfs.MkdirAll(dstDatarootHostPath, 0o755); mkErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Failed to create Moodle data directory: %(error)s", "error", mkErr.Error())})
		return
	}
	if cpErr := tenantfs.CopyDir(srcDatarootHostPath, dstDatarootHostPath); cpErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Failed to copy Moodle data files: %(error)s", "error", cpErr.Error())})
		return
	}
	cmsclone.ChownRecursive(ctx, userContext, dstApprootHostPath, dstDatarootHostPath)
	_ = tenantfs.ChmodR(dstDatarootHostPath, 0o777)

	// container path, a host path would be broken inside php-fpm
	const wwwBaseDirectory = "/var/www/html/"
	dstHostOSPath := strings.Replace(filepath.Clean(docroot), wwwBaseDirectory, htmlVolume, 1)
	if _, statErr := tenantfs.Lstat(dstHostOSPath); statErr == nil {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "Destination path %(docroot)s already exists.", "docroot", docroot)})
		_ = tenantfs.RemoveAll(dstApprootHostPath)
		_ = tenantfs.RemoveAll(dstDatarootHostPath)
		return
	}
	if symErr := cmsapp.SymlinkDocroot(userContext, dstApprootContainerPath+"/public", dstHostOSPath); symErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Error creating web root symlink: %(error)s", "error", symErr.Error())})
		_ = tenantfs.RemoveAll(dstApprootHostPath)
		_ = tenantfs.RemoveAll(dstDatarootHostPath)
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

	configFile := filepath.Join(dstApprootHostPath, "config.php")
	content, readErr := tenantfs.ReadFile(configFile)
	if readErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]any{"status": "error", "details": readErr.Error()})
		return
	}
	strContent := string(content)
	strContent = cloneMoodleDBNameRE.ReplaceAllLiteralString(strContent, `CFG->dbname   = '`+dstDB+`'`)
	strContent = cloneMoodleDBUserRE.ReplaceAllLiteralString(strContent, `CFG->dbuser   = '`+dstDBUser+`'`)
	strContent = cloneMoodleDBPasswordRE.ReplaceAllLiteralString(strContent, `CFG->dbpass   = '`+escapedPassword+`'`)
	strContent = cloneMoodleWwwrootRE.ReplaceAllLiteralString(strContent, `CFG->wwwroot   = '`+siteurl.Of(dstDomainWithSubdir)+`'`)
	strContent = cloneMoodleDatarootRE.ReplaceAllLiteralString(strContent, `CFG->dataroot  = '`+dstDatarootContainerPath+`'`)
	if writeErr := tenantfs.WriteFile(configFile, []byte(strContent), 0o644); writeErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]any{"status": "error", "details": writeErr.Error()})
		return
	}
	if !strings.Contains(strContent, dstDB) {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]any{"status": "error", "step": "Failed to set 'dbname' in config.php"})
		return
	}

	webServer := webserver.GetEnvFileValue(userContext, "WEB_SERVER")
	isLitespeed := strings.Contains(strings.ToLower(webServer), "litespeed")
	phpContainer := webServer
	if !isLitespeed {
		phpContainer = "php-fpm-" + phpVersion
	}
	cronComment := moodleCronComment(dstDomainWithSubdir)
	cronCommand := "php " + dstApprootContainerPath + "/admin/cli/cron.php"
	_ = crons.AddJob(ctx, userContext, cronComment, "0 * * * * *", phpContainer, cronCommand, true)

	adminEmail := web.FormOr(r, "admin_email", "admin@"+dstDomain)
	moodleVersion := web.FormOr(r, "moodle_version", "latest")
	// links to the old domain inside the content
	cmsclone.SearchReplaceDatabase(ctx, userContext, dstDB, siteurl.Of(providedDomain), siteurl.Of(dstDomainWithSubdir))

	cmsclone.FinalizeSite(ctx, w, r, cmsclone.FinalizeParams{
		App: a, WriteJSON: web.WriteJSON, UserID: userID, Username: currentUsername,
		CMSDisplayName: "Moodle", CMSType: "moodle",
		ProvidedDomain: providedDomain, DstDomainWithSubdir: dstDomainWithSubdir, DomainID: domainID,
		AdminEmail: adminEmail, Version: moodleVersion,
		SrcPath: srcApprootHostPath, DstPath: dstApprootHostPath, DstDB: dstDB,
	})
}
