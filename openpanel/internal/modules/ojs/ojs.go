// Package ojs installs and manages OJS from pkp.sfu.ca (GitHub archives miss the submodules), the docroot is a symlink to an app folder so updates can swap and roll back
package ojs

import (
	"context"
	"net/http"
	"path/filepath"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/appkit"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/crons"
)

// ojsCronComment names the cron job, install adds it and uninstall finds it by this
func ojsCronComment(selectedDomain string) string {
	return "ojs-" + appkit.SiteSlug(selectedDomain)
}

var cms = cmsapp.New(cmsapp.App{
	Install:       handleInstallStream,
	InstallFields: []string{"domain_id", "subdirectory", "ojs_version", "admin_username", "admin_password", "admin_email", "db_name", "db_user", "db_password"},
	Login:         handleOJSLogin,
	Cache:         handleOJSCacheClean,
	Logs:          handleOJSLogs,
	Clone:         handleOJSClone,
	Update:        handleOJSUpdate,
	APIClone:      apiOJSClone,
	APIUpdate:     cmsapp.SiteQuery("ojs", handleOJSUpdate),
	APICache:      cmsapp.SiteQuery("ojs", handleOJSCacheClean),
	Slug:          "ojs",
	Name:          "OJS",
	RemoveDB:      removeOJSDB,
	RemoveFiles: func(ctx context.Context, s *cmsapp.Site) {
		_ = crons.RemoveJobByComment(ctx, s.UserContext, ojsCronComment(s.Name))
		slug := appkit.SiteSlug(s.Name)
		_ = tenantfs.Remove(s.HostPath)
		_ = tenantfs.RemoveAll(filepath.Join(siteHTMLVolume(s.UserContext), slug+"_ojsapp"))
		_ = tenantfs.RemoveAll(filepath.Join(siteHTMLVolume(s.UserContext), slug+"_ojsfiles"))
	},
	DBMode: cmsapp.DBWhole,
	DBInfo: func(userContext, docroot, selectedDomain string) map[string]string {
		return extractOJSDatabaseInfoForLogin(userContext, selectedDomain)
	},
	ConfigFile: "config.inc.php",
	FilesDir: func(selectedDomain string) string {
		return "/var/www/html/" + appkit.SiteSlug(selectedDomain) + "_ojsfiles"
	},
})

func Register(mux *http.ServeMux, a *appctx.App)    { cms.Register(mux, a) }
func RegisterAPI(mux *http.ServeMux, a *appctx.App) { cms.RegisterAPI(mux, a) }

func siteHTMLVolume(userContext string) string {
	return "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/"
}
