package cmsapp

import (
	"context"
	"errors"
	"io/fs"
	"net/http"
	"path/filepath"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/appkit"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cmsclone"
	"gist.github.com/stefanpejcic/openpanel/internal/core/mysqlmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/siteurl"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// Clone is one in-progress clone, handed to the app's clone hooks
type Clone struct {
	Ctx                 context.Context
	R                   *http.Request
	UserContext         string
	MySQLVersion        string
	ProvidedDomain      string // source site name, "domain.tld/sub"
	DstDomain           string
	DstFolder           string // destination subdirectory, "" for the domain root
	DstDomainWithSubdir string
	Docroot             string // destination install path in the container
	PHPVersion          string // destination domain's php version
	DstPath             string // destination install path on the host
	DstDB               string
	DstDBUser           string
	DstDBUserPassword   string
}

// RewriteConfig applies edit to a config file under the clone, then checks it now mentions the new db, failStep is the error step reported otherwise
func (c *Clone) RewriteConfig(relPath string, edit func(string) string, failStep string) map[string]any {
	configFile := filepath.Join(c.DstPath, relPath)
	content, readErr := tenantfs.ReadFile(configFile)
	if readErr != nil {
		return map[string]any{"status": "error", "details": readErr.Error()}
	}
	strContent := edit(string(content))
	if writeErr := tenantfs.WriteFile(configFile, []byte(strContent), 0o644); writeErr != nil {
		return map[string]any{"status": "error", "details": writeErr.Error()}
	}
	if !strings.Contains(strContent, c.DstDB) {
		return map[string]any{"status": "error", "step": failStep}
	}
	return nil
}

// HandleClone copies a site's files (and database, unless the app has none) to another domain or subdirectory
func (app *App) HandleClone(a *appctx.App, w http.ResponseWriter, r *http.Request) {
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

	hasDB := app.DBMode != DBNone
	providedDomain := r.FormValue("source_domain")
	dstDomain := r.FormValue("target_domain")
	srcFolder := r.FormValue("source_folder")
	dstFolder := strings.Trim(r.FormValue("subdirectory"), "/")

	c := &Clone{Ctx: ctx, R: r, UserContext: userContext, ProvidedDomain: providedDomain, DstDomain: dstDomain, DstFolder: dstFolder}
	var srcDB string
	if hasDB {
		srcDB = r.FormValue("source_db")
		c.DstDB = mysqlmanager.WithPrefix(a.Config, userContext, strings.ToLower(web.FormOr(r, "target_db", app.CloneDBPrefix+appkit.RandomString(6))))
		c.DstDBUser = mysqlmanager.WithPrefix(a.Config, userContext, strings.ToLower(web.FormOr(r, "target_db_user", c.DstDB)))
		c.DstDBUserPassword = web.FormOr(r, "target_db_user_password", appkit.RandomString(16))
	}

	if providedDomain == "" || dstDomain == "" || (hasDB && srcDB == "") || srcFolder == "" {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "Missing required form fields")})
		return
	}

	domainID, docroot, phpVersion, dstDomainWithSubdir, ok := cmsclone.ResolveDestination(ctx, a, dstDomain, dstFolder)
	if !ok {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "Destination domain not found in database")})
		return
	}
	c.Docroot, c.PHPVersion, c.DstDomainWithSubdir = docroot, phpVersion, dstDomainWithSubdir

	srcDomain := strings.Split(providedDomain, "/")[0]

	valid := cmsclone.ValidDomain(srcDomain) && cmsclone.ValidDomain(dstDomain) && cmsclone.ValidDocroot(srcFolder) && cmsclone.ValidDocroot(docroot)
	if hasDB {
		valid = valid && cmsclone.ValidDB(srcDB) && cmsclone.ValidDB(c.DstDB) && cmsclone.ValidDB(c.DstDBUser)
	}
	if !valid {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "Invalid input or unsafe docroot")})
		return
	}
	if !a.CheckDomainBelongsToUser(ctx, userID, srcDomain) || !a.CheckDomainBelongsToUser(ctx, userID, dstDomain) {
		http.Error(w, "You do not own this domain.", http.StatusForbidden)
		return
	}

	// copying over an installed site would wipe it
	if siteNameTaken(ctx, a, dstDomainWithSubdir) {
		web.WriteJSON(w, http.StatusConflict, map[string]string{"error": web.Tr(a, r, "A website is already installed at %(target)s. Pick another domain or a new subfolder.", "target", dstDomainWithSubdir)})
		return
	}

	var dumpCmd string
	if hasDB {
		var dumpCmdErr error
		dumpCmd, c.MySQLVersion, dumpCmdErr = cmsclone.SelectDumpCommand(userContext)
		if dumpCmdErr != nil {
			web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": dumpCmdErr.Error()})
			return
		}
	}

	const wwwBaseDirectory = "/var/www/html/"
	baseDirectory := htmlVolume(userContext)
	srcPath := strings.Replace(filepath.Clean(srcFolder), wwwBaseDirectory, baseDirectory, 1)
	c.DstPath = strings.Replace(filepath.Clean(docroot), wwwBaseDirectory, baseDirectory, 1)

	if info, statErr := tenantfs.Stat(srcPath); statErr != nil || !info.IsDir() {
		web.WriteJSON(w, http.StatusNotFound, map[string]string{"error": web.Tr(a, r, "Source folder not found: %(folder)s", "folder", srcFolder)})
		return
	}
	undo, err := newCloneUndo(c, hasDB)
	if err != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	if undo.dbInUse {
		web.WriteJSON(w, http.StatusConflict, map[string]string{"error": web.Tr(a, r, "Database %(name)s already has tables. Enter another name for the clone's database.", "name", c.DstDB)})
		return
	}
	done := false
	defer func() {
		if !done {
			undo.run(c)
			if hasDB {
				appkit.InvalidateMySQLCaches(context.WithoutCancel(ctx), a, userContext, currentUsername)
			}
		}
	}()

	if mkErr := tenantfs.MkdirAll(c.DstPath, 0o755); mkErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Failed to copy %(name)s files: %(error)s", "name", app.Name, "error", mkErr.Error())})
		return
	}
	if cpErr := tenantfs.CopyDir(srcPath, c.DstPath); cpErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Failed to copy %(name)s files: %(error)s", "name", app.Name, "error", cpErr.Error())})
		return
	}
	cmsclone.ChownRecursive(ctx, userContext, c.DstPath)
	if app.CloneAfterCopy != nil {
		app.CloneAfterCopy(c)
	}

	if hasDB {
		_, dbErr := cmsclone.CreateDatabaseAndDump(ctx, userContext, c.MySQLVersion, dumpCmd, srcDB, c.DstDB, c.DstDBUser, c.DstDBUserPassword)
		if dbErr != nil {
			if cmsclone.DumpStageFailed(dbErr) {
				web.WriteJSON(w, http.StatusInternalServerError, map[string]any{"status": "error", "step": "command_failed"})
			} else {
				web.WriteJSON(w, http.StatusInternalServerError, map[string]any{"status": "error", "details": dbErr.Error()})
			}
			return
		}
	}

	if app.CloneConfig != nil {
		if errBody := app.CloneConfig(c); errBody != nil {
			web.WriteJSON(w, http.StatusInternalServerError, errBody)
			return
		}
	}
	if app.CloneAfterConfig != nil {
		app.CloneAfterConfig(c)
	}

	adminEmail := web.FormOr(r, "admin_email", "admin@"+dstDomain)
	version := web.FormOr(r, app.Slug+"_version", "latest")
	if app.CloneVersion != nil {
		version = app.CloneVersion(c)
	}
	if hasDB && !app.CloneNoSearchReplace {
		// rewrites hardcoded source-domain URLs left in content, the generic equivalent of wp-cli's search-replace
		cmsclone.SearchReplaceDatabase(ctx, userContext, c.DstDB, siteurl.Of(providedDomain), siteurl.Of(dstDomainWithSubdir))
	}

	done = cmsclone.FinalizeSite(ctx, w, r, cmsclone.FinalizeParams{
		App: a, WriteJSON: web.WriteJSON, UserID: userID, Username: currentUsername,
		CMSDisplayName: app.Name, CMSType: app.Slug,
		ProvidedDomain: providedDomain, DstDomainWithSubdir: dstDomainWithSubdir, DomainID: domainID,
		AdminEmail: adminEmail, Version: version,
		SrcPath: srcPath, DstPath: c.DstPath, DstDB: c.DstDB,
	})
}

func siteNameTaken(ctx context.Context, a *appctx.App, name string) bool {
	var n int
	if err := a.DB.QueryRowContext(ctx, "SELECT COUNT(*) FROM sites WHERE site_name = ?", name).Scan(&n); err != nil {
		return false
	}
	return n > 0
}

// cloneUndo knows what was there before a clone, so a failed one removes only what it made. A copy that stays behind works on the
// source's database until its config is changed.
type cloneUndo struct {
	files, folder bool // files: the destination was empty, folder: it didn't exist
	db, dbUser    bool // the database and its user are new
	dbInUse       bool // the database has tables, importing would replace them
}

func newCloneUndo(c *Clone, hasDB bool) (cloneUndo, error) {
	var u cloneUndo
	if entries, err := tenantfs.ReadDir(c.DstPath); errors.Is(err, fs.ErrNotExist) {
		u.files, u.folder = true, true
	} else if err == nil {
		u.files = len(entries) == 0
	}
	if !hasDB {
		return u, nil
	}
	// both names went through ValidDB
	rows, err := mysqlmanager.Exec(c.Ctx, c.UserContext, "SELECT (SELECT COUNT(*) FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = '"+c.DstDB+"'), "+
		"(SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = '"+c.DstDB+"'), (SELECT COUNT(*) FROM mysql.user WHERE User = '"+c.DstDBUser+"')", "")
	if err != nil {
		return u, err
	}
	if len(rows) == 1 && len(rows[0]) == 3 {
		u.db, u.dbInUse, u.dbUser = mysqlmanager.ToInt(rows[0][0]) == 0, mysqlmanager.ToInt(rows[0][1]) > 0, mysqlmanager.ToInt(rows[0][2]) == 0
	}
	return u, nil
}

func (u cloneUndo) run(c *Clone) {
	// also when the browser was closed
	ctx := context.WithoutCancel(c.Ctx)
	if u.folder {
		_ = tenantfs.RemoveAll(c.DstPath)
	} else if u.files {
		entries, _ := tenantfs.ReadDir(c.DstPath)
		for _, e := range entries {
			_ = tenantfs.RemoveAll(filepath.Join(c.DstPath, e.Name()))
		}
	}
	if u.db {
		_, _ = mysqlmanager.Exec(ctx, c.UserContext, "DROP DATABASE IF EXISTS `"+c.DstDB+"`", "")
	}
	if u.dbUser {
		_, _ = mysqlmanager.Exec(ctx, c.UserContext, "DROP USER IF EXISTS '"+c.DstDBUser+"'@'%'", "")
	}
}

// HandleAPIClone runs the clone with the form the app's APICloneForm builds from the API request
func (app *App) HandleAPIClone(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	form, ok := app.APICloneForm(a, w, r)
	if !ok {
		return
	}
	app.cloner()(a, w, web.WithForm(r, form))
}
