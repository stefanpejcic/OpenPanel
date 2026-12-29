// Package moodle installs and manages Moodle, 5.x serves only public/ so the code sits in a sibling folder and the docroot is a symlink to its public/
package moodle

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

// moodleCronComment names the cron job, install adds it and uninstall finds it by this
func moodleCronComment(selectedDomain string) string {
	return "moodle-" + appkit.SiteSlug(selectedDomain)
}

var cms = cmsapp.New(cmsapp.App{
	Install:        handleInstallStream,
	InstallFields:  []string{"domain_id", "subdirectory", "moodle_version", "site_name", "site_shortname", "admin_username", "admin_password", "admin_email", "db_name", "db_user", "db_password"},
	Cache:          handleMoodleCacheClean,
	Logs:           handleMoodleLogs,
	Maintenance:    handleMoodleMaintenance,
	Clone:          handleMoodleClone,
	Update:         handleMoodleUpdate,
	APIClone:       apiMoodleClone,
	APIUpdate:      cmsapp.SiteQuery("moodle", handleMoodleUpdate),
	APICache:       cmsapp.SiteQuery("moodle", handleMoodleCacheClean),
	Slug:           "moodle",
	Name:           "Moodle",
	RemoveConfig:   "config.php",
	RemoveDBNameRE: removeDBNameRE,
	RemoveDBUserRE: removeDBUserRE,
	RemoveConfigPath: func(s *cmsapp.Site) string {
		return filepath.Join(siteHTMLVolume(s.UserContext), appkit.SiteSlug(s.Name)+"_moodleapp", "config.php")
	},
	RemoveFiles: func(ctx context.Context, s *cmsapp.Site) {
		_ = crons.RemoveJobByComment(ctx, s.UserContext, moodleCronComment(s.Name))
		slug := appkit.SiteSlug(s.Name)
		_ = tenantfs.Remove(s.HostPath)
		_ = tenantfs.RemoveAll(filepath.Join(siteHTMLVolume(s.UserContext), slug+"_moodleapp"))
		_ = tenantfs.RemoveAll(filepath.Join(siteHTMLVolume(s.UserContext), slug+"_moodledata"))
	},
	DBMode: cmsapp.DBPrefixed,
	DBInfo: func(userContext, docroot, selectedDomain string) map[string]string {
		return extractMoodleDatabaseInfoForBackup(userContext, selectedDomain)
	},
	ConfigFile: "config.php",
	FilesDir: func(selectedDomain string) string {
		return "/var/www/html/" + appkit.SiteSlug(selectedDomain) + "_moodledata"
	},
	FilesLabel: "files (moodledata)",
})

func Register(mux *http.ServeMux, a *appctx.App)    { cms.Register(mux, a) }
func RegisterAPI(mux *http.ServeMux, a *appctx.App) { cms.RegisterAPI(mux, a) }

func siteHTMLVolume(userContext string) string {
	return "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/"
}
