// Package mediawiki installs and manages MediaWiki, its job queue needs a cron job that uninstall removes again
package mediawiki

import (
	"context"
	"net/http"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/appkit"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/crons"
)

// mediawikiCronComment names the cron job, install adds it and uninstall finds it by this
func mediawikiCronComment(selectedDomain string) string {
	return "mediawiki-" + appkit.SiteSlug(selectedDomain)
}

var cms = cmsapp.New(cmsapp.App{
	Install:          handleInstallStream,
	InstallFields:    []string{"domain_id", "subdirectory", "mediawiki_version", "site_name", "admin_username", "admin_password", "admin_email", "db_name", "db_user", "db_password"},
	Login:            handleMediaWikiLogin,
	Logs:             cmsapp.ShellLogs(`f=$(ls -t "$1"/logs/*.log 2>/dev/null | head -1); [ -z "$f" ] || tail -n 300 "$f"`, "No log entries found. MediaWiki does not write a debug log unless explicitly configured."),
	Versions:         handleMediaWikiVersions,
	CloneDBPrefix:    "mediawiki_clone_",
	CloneConfig:      cloneConfig,
	CloneAfterConfig: cloneAddCron,
	Update:           handleMediaWikiUpdate,
	CanClone:         true,
	APICloneForm:     apiCloneForm,
	APIUpdate:        cmsapp.SiteQueryPost("mediawiki", handleMediaWikiUpdate),
	Slug:             "mediawiki",
	Name:             "MediaWiki",
	RemoveConfig:     "LocalSettings.php",
	RemoveDBNameRE:   removeDBNameRE,
	RemoveDBUserRE:   removeDBUserRE,
	OnRemove: func(ctx context.Context, s *cmsapp.Site) {
		_ = crons.RemoveJobByComment(ctx, s.UserContext, mediawikiCronComment(s.Name))
	},
	DBMode: cmsapp.DBOptionalPrefix,
	DBInfo: func(userContext, docroot, selectedDomain string) map[string]string {
		return extractMediaWikiDatabaseInfoForLogin(userContext, docroot)
	},
	ConfigFile: "LocalSettings.php",
})

func Register(mux *http.ServeMux, a *appctx.App)    { cms.Register(mux, a) }
func RegisterAPI(mux *http.ServeMux, a *appctx.App) { cms.RegisterAPI(mux, a) }
