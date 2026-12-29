package websites

import (
	"context"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/mysqlmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/webserver"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/mysql"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/waf"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// scan for existing installs and detach for every CMS type, lives here since it's just file detection plus a DB row, a general version of wordpress's scan/detach

var scanSkipDirs = map[string]bool{"node_modules": true, ".git": true, "backups": true, "cache": true, "tmp": true, "var": true, "storage": true, "data": true}

// scanFiles holds the config files a scan looks for by file name, in the order the walk met them
type scanFiles map[string][]string

// findScanFiles walks the home once for all CMS types, on a big account every walk takes seconds
func findScanFiles(baseDirectory string) scanFiles {
	files := scanFiles{
		"wp-config.php": nil, "configuration.php": nil, "config.php": nil, "parameters.php": nil,
		"settings.php": nil, "config.ini.php": nil, "LocalSettings.php": nil,
	}
	_ = tenantfs.WalkDir(baseDirectory, func(path string, d os.DirEntry, err error) error {
		if err != nil {
			return nil
		}
		if d.IsDir() {
			if scanSkipDirs[d.Name()] {
				return filepath.SkipDir
			}
			return nil
		}
		if _, ok := files[d.Name()]; ok {
			files[d.Name()] = append(files[d.Name()], path)
		}
		return nil
	})
	return files
}

func (f scanFiles) each(name string, fn func(path string)) {
	for _, p := range f[name] {
		fn(p)
	}
}

func scanGetDomainID(a *appctx.App, domainName string) (int, bool) {
	var domainID int
	row := a.DB.QueryRow("SELECT domain_id FROM domains WHERE domain_url = ?", domainName)
	if err := row.Scan(&domainID); err != nil {
		return 0, false
	}
	return domainID, true
}

func scanCheckSiteExists(a *appctx.App, siteName string) bool {
	var id int
	row := a.DB.QueryRow("SELECT id FROM sites WHERE site_name = ?", siteName)
	return row.Scan(&id) == nil
}

// scanVerifyDB checks as root that the database exists
func scanVerifyDB(ctx context.Context, userContext, dbName string) bool {
	if !configDBNameRE.MatchString(dbName) {
		return false
	}
	rows, err := mysqlmanager.Exec(ctx, userContext, "SELECT schema_name FROM information_schema.schemata WHERE schema_name = '"+dbName+"'", "")
	return err == nil && len(rows) > 0
}

// ---------------------- SHARED RESULT TYPE ---------------------- //

type scanFound struct {
	cmsType, path, version string
}

type scanOutcome struct {
	found   []scanFound
	skipped []string
	removed []string
}

func (o *scanOutcome) summary(candidates []scanCandidate) string {
	var summary strings.Builder
	summary.WriteString("Scan completed. Found installations:\n\n")
	for _, f := range o.found {
		summary.WriteString(strings.ToUpper(f.cmsType[:1]) + f.cmsType[1:] + " installation: " + f.path + "\n")
		summary.WriteString(strings.ToUpper(f.cmsType[:1]) + f.cmsType[1:] + " Version: " + f.version + "\n\n")
	}
	for _, s := range o.skipped {
		summary.WriteString("Skipped: " + s + "\n")
	}
	for _, name := range o.removed {
		summary.WriteString("Removed: " + name + " (files no longer on disk)\n")
	}
	// these wait for the user to pick them on the Sites page
	for _, c := range candidates {
		summary.WriteString("Not listed yet: " + c.SiteName + " (" + c.Type + ")\n")
	}
	return summary.String()
}

// ---------------------- DETACH ---------------------- //

// handleSitesDetach removes only the row in sites, files and database stay and a scan can add it back
func handleSitesDetach(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	status, msg := detachSite(a, r, r.FormValue("id"), "")
	switch {
	case status == http.StatusForbidden:
		http.Error(w, msg, status)
	case status != http.StatusOK:
		web.WriteJSON(w, status, map[string]string{"error": msg})
	default:
		_, _ = w.Write([]byte("Detached successfully!"))
	}
}

// detachSite removes a site from Site Manager and keeps its files, shared by the page and the API
func detachSite(a *appctx.App, r *http.Request, id, logSuffix string) (int, string) {
	ctx := r.Context()
	userID, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		return http.StatusInternalServerError, "internal error"
	}
	if id == "" {
		return http.StatusBadRequest, "Missing site ID."
	}

	var siteName string
	row := a.DB.QueryRowContext(ctx, `
		SELECT sites.site_name
		FROM sites
		JOIN domains ON domains.domain_url = SUBSTRING_INDEX(sites.site_name, '/', 1)
		WHERE sites.id = ?
		LIMIT 1`, id)
	if scanErr := row.Scan(&siteName); scanErr != nil {
		return http.StatusNotFound, "No data found for the provided site ID"
	}

	domainName := strings.Split(siteName, "/")[0]
	if !a.CheckDomainBelongsToUser(ctx, userID, domainName) {
		return http.StatusForbidden, "You do not own this domain."
	}

	if _, delErr := a.DB.ExecContext(ctx, "DELETE FROM sites WHERE id = ?", id); delErr != nil {
		return http.StatusInternalServerError, "An error occurred during detachment. Please try again."
	}

	_ = logger.RecordUserAction(a.Config, currentUsername, "detached website "+siteName+logSuffix, reqip.ClientIP(r))
	_ = a.Cache.Delete(ctx, fmt.Sprintf("get_user_websites:%d", userID))
	return http.StatusOK, siteName
}

// ---------------------- SCAN ---------------------- //

// handleSitesScan is the universal counterpart to every per-CMS handleScanX: walks the current user's html_data volume, detecting/repairing/importing anything found and not already tracked.
func handleSitesScan(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	injectedData, _ := a.InjectData(ctx, userID)
	allowedSlice, _ := injectedData["user_allowed"].([]string)
	allowed := make(map[string]bool, len(allowedSlice))
	for _, m := range allowedSlice {
		allowed[m] = true
	}

	_ = logger.RecordUserAction(a.Config, currentUsername, "initiated scan for existing installations", reqip.ClientIP(r))

	const wwwBaseDirectory = "/var/www/html/"
	baseDirectory := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/"
	// localhost if the user's PHP containers have the mysql socket, otherwise the mysql/mariadb container name
	dbHost := mysql.AppDBHost(userContext, webserver.GetEnvFileValue(userContext, "MYSQL_TYPE"))

	outcome := &scanOutcome{}
	files := findScanFiles(baseDirectory)

	if allowed["wordpress"] {
		scanWordPress(ctx, a, files, userID, userContext, baseDirectory, wwwBaseDirectory, dbHost, outcome)
	}
	if allowed["joomla"] {
		scanJoomla(ctx, a, files, userID, userContext, baseDirectory, wwwBaseDirectory, dbHost, outcome)
	}
	if allowed["opencart"] {
		scanOpenCart(ctx, a, files, userID, userContext, baseDirectory, wwwBaseDirectory, dbHost, outcome)
	}
	if allowed["nextcloud"] {
		scanNextcloud(ctx, a, files, userID, userContext, baseDirectory, wwwBaseDirectory, dbHost, outcome)
	}
	if allowed["prestashop"] {
		scanPrestashop(ctx, a, files, userID, userContext, baseDirectory, wwwBaseDirectory, dbHost, outcome)
	}
	if allowed["drupal"] {
		scanDrupal(ctx, a, files, userID, userContext, baseDirectory, wwwBaseDirectory, dbHost, outcome)
	}
	if allowed["matomo"] {
		scanMatomo(ctx, a, files, userID, userContext, baseDirectory, wwwBaseDirectory, dbHost, outcome)
	}
	if allowed["moodle"] {
		scanMoodle(ctx, a, files, userID, userContext, dbHost, outcome)
	}
	if allowed["mediawiki"] {
		scanMediaWiki(ctx, a, files, userID, userContext, baseDirectory, wwwBaseDirectory, dbHost, outcome)
	}

	if len(outcome.found) > 0 {
		_ = a.Cache.Delete(ctx, fmt.Sprintf("get_user_websites:%d", userID))
	}
	outcome.removed = pruneGoneScanListed(ctx, a, userID, userContext)
	// last, so a CMS found above keeps its own type
	candidates := unlistedCandidates(ctx, a, userID, baseDirectory, wwwBaseDirectory, allowed)
	if strings.Contains(r.Header.Get("Accept"), "application/json") {
		if candidates == nil {
			candidates = []scanCandidate{}
		}
		web.WriteJSON(w, http.StatusOK, map[string]any{"summary": outcome.summary(nil), "imported": len(outcome.found), "skipped": len(outcome.skipped), "removed": len(outcome.removed), "candidates": candidates})
		return
	}
	_, _ = w.Write([]byte(outcome.summary(candidates)))
}

// handleSitesScanAdd lists the plain PHP and static sites the user picked from a scan, checked again against what's on disk
func handleSitesScanAdd(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	_ = r.ParseForm()
	wanted := make(map[string]bool, len(r.Form["site"]))
	for _, s := range r.Form["site"] {
		wanted[s] = true
	}
	if len(wanted) == 0 {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "No sites selected.")})
		return
	}

	injectedData, _ := a.InjectData(ctx, userID)
	allowedSlice, _ := injectedData["user_allowed"].([]string)
	allowed := make(map[string]bool, len(allowedSlice))
	for _, m := range allowedSlice {
		allowed[m] = true
	}
	const wwwBaseDirectory = "/var/www/html/"
	baseDirectory := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/"

	added, failed := []string{}, []string{}
	for _, c := range unlistedCandidates(ctx, a, userID, baseDirectory, wwwBaseDirectory, allowed) {
		if !wanted[c.SiteName] {
			continue
		}
		if addErr := addUnlistedSite(ctx, a, userContext, c); addErr != nil {
			failed = append(failed, c.SiteName)
			continue
		}
		added = append(added, c.SiteName)
		_ = logger.RecordUserAction(a.Config, currentUsername, "listed website "+c.SiteName+" from a scan", reqip.ClientIP(r))
	}
	if len(added) > 0 {
		_ = a.Cache.Delete(ctx, fmt.Sprintf("get_user_websites:%d", userID))
	}
	web.WriteJSON(w, http.StatusOK, map[string]any{"added": added, "failed": failed})
}

// insertScannedSite is the shared final step every scanX function ends with once a config file has passed detection+repair+connectivity-check.
func insertScannedSite(ctx context.Context, a *appctx.App, siteName, domainName, cmsType, version string) error {
	domainID, _ := scanGetDomainID(a, domainName)
	adminEmail := "admin@" + domainName
	// a longer version than the column takes would lose the whole site, so cut it
	if len(version) > 32 {
		version = version[:32]
	}
	_, insertErr := a.DB.ExecContext(ctx, "INSERT INTO sites (site_name, domain_id, admin_email, version, type) VALUES (?, ?, ?, ?, ?)",
		siteName, domainID, adminEmail, version, cmsType)
	if insertErr == nil {
		waf.EnableProfileForNewSite(a, siteName, cmsType)
	}
	return insertErr
}

// siteNameAndDomain splits a path under /var/www/html/, the first folder is the domain and the rest is the site's subfolder
func siteNameAndDomain(containerRoot, wwwBaseDirectory string) (siteName, domainName string) {
	relPath := strings.TrimPrefix(containerRoot, wwwBaseDirectory)
	siteName = strings.TrimSuffix(relPath, "/")
	domainName = siteName
	if idx := strings.Index(siteName, "/"); idx != -1 {
		domainName = siteName[:idx]
	}
	return siteName, domainName
}
