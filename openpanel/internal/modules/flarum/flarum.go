// Package flarum installs and manages a Composer-based Flarum forum (`composer create-project flarum/flarum`) inside an existing domain's docroot, same shape as internal/modules/drupal - the non-interactive installer is `php <installPath>/flarum install --file=<json> --config=<path>` (see install.go's doc comment for details that don't match docs.flarum.org's browser-wizard-only docs), and two Drupal-parity features are deliberately NOT implemented since Flarum has no equivalent: maintenance mode (Flarum core has no "site offline" concept) and admin auto-login (Flarum's console has no session/login command, and forging a session against access_tokens directly would be working around undocumented internals)
package flarum

import (
	"context"
	"encoding/json"
	"net/http"
	"path/filepath"
	"regexp"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/apiregistry"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/crons"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

var cms = cmsapp.New(cmsapp.App{
	Install:          handleInstallStream,
	InstallFields:    []string{"domain_id", "subdirectory", "site_name", "flarum_version", "admin_username", "admin_password", "admin_email", "db_name", "db_user", "db_password"},
	Cache:            handleFlarumCacheClear,
	Logs:             handleFlarumLogs,
	CloneDBPrefix:    "flarum_clone_",
	CloneConfig:      cloneConfig,
	CloneAfterConfig: cloneAddCron,
	Update:           handleFlarumUpdate,
	CanClone:         true,
	APICloneForm:     apiCloneForm,
	APIUpdate:        cmsapp.SiteQuery("flarum", handleFlarumUpdate),
	APICache:         cmsapp.SiteQuery("flarum", handleFlarumCacheClear),
	Slug:             "flarum",
	Name:             "Flarum",
	RemoveConfig:     "config.php",
	RemoveDBNameRE:   removeDBNameRE,
	RemoveDBUserRE:   removeDBUserRE,
	OnRemove: func(ctx context.Context, s *cmsapp.Site) {
		_ = crons.RemoveJobByComment(ctx, s.UserContext, flarumCronComment(s.Name))
	},
	DBMode: cmsapp.DBOptionalPrefix,
	DBInfo: func(userContext, docroot, selectedDomain string) map[string]string {
		return extractFlarumDatabaseInfoForBackup(userContext, docroot)
	},
	ConfigFile: "config.php",
})

var flarumBackupDBNameRE = regexp.MustCompile(`'database'\s*=>\s*'([^']*)'`)

// extractFlarumDatabaseInfoForBackup reads config.php straight off the host filesystem
func extractFlarumDatabaseInfoForBackup(userContext, docroot string) map[string]string {
	const wwwPrefix = "/var/www/html/"
	if !strings.HasPrefix(docroot, wwwPrefix) {
		return map[string]string{"error": "invalid docroot"}
	}
	mappedDir := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/" + strings.TrimPrefix(docroot, wwwPrefix)
	content, err := tenantfs.ReadFile(filepath.Join(mappedDir, "config.php"))
	if err != nil {
		return map[string]string{"error": "config.php not found"}
	}
	text := string(content)

	nameMatch := flarumBackupDBNameRE.FindStringSubmatch(text)
	if nameMatch == nil {
		return map[string]string{"error": "No database information found in config.php"}
	}
	return map[string]string{"database_name": nameMatch[1], "database_prefix": ""}
}

func Register(mux *http.ServeMux, a *appctx.App) {
	cms.Register(mux, a)
	scheduler := auth.RequireLogin(a, "flarum")(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		handleFlarumScheduler(a, w, r)
	}))
	mux.Handle("GET /flarum/scheduler", scheduler)
	mux.Handle("POST /flarum/scheduler", scheduler)
}

func RegisterAPI(mux *http.ServeMux, a *appctx.App) {
	cms.RegisterAPI(mux, a)
	scheduler := cmsapp.SiteQuery("flarum", handleFlarumScheduler)
	apiregistry.Handle(mux, a, "flarum", "GET /api/flarum/sites/{site_id}/scheduler", func(w http.ResponseWriter, r *http.Request) { scheduler(a, w, r) })
	apiregistry.Handle(mux, a, "flarum", "PUT /api/flarum/sites/{site_id}/scheduler", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Enabled *bool `json:"enabled"`
		}
		if json.NewDecoder(r.Body).Decode(&body) != nil || body.Enabled == nil {
			web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": "enabled (true or false) is required."})
			return
		}
		// the page's handler takes the state from the query and acts on any non-GET
		state := "off"
		if *body.Enabled {
			state = "on"
		}
		q := r.URL.Query()
		q.Set("state", state)
		r.URL.RawQuery = q.Encode()
		scheduler(a, w, r)
	})
}
