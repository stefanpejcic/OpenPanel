// Package phpapp installs composer projects into a domain's docroot and runs them in its php-fpm container, no container of their own
// settings are in .env under a prefix from the site name
package phpapp

import (
	"net/http"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/apiregistry"
)

// Register wires the PHP app install/manage routes onto mux, gated behind the already-enabled "php" feature flag
func Register(mux *http.ServeMux, a *appctx.App) {
	requireLogin := func(h http.HandlerFunc) http.Handler {
		return auth.RequireLogin(a, "php")(h)
	}
	mux.Handle("GET /php/install", requireLogin(func(w http.ResponseWriter, r *http.Request) { HandleInstallPage(a, w, r) }))
	mux.Handle("POST /php/install", requireLogin(func(w http.ResponseWriter, r *http.Request) { HandleInstallPage(a, w, r) }))

	mux.Handle("POST /php/manage/composer-install/{site_name...}", requireLogin(func(w http.ResponseWriter, r *http.Request) {
		handleComposerAction(a, w, r, "install")
	}))
	mux.Handle("POST /php/manage/composer-update/{site_name...}", requireLogin(func(w http.ResponseWriter, r *http.Request) {
		handleComposerAction(a, w, r, "update")
	}))
	mux.Handle("GET /php/manage/logs/{site_name...}", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleComposerLogs(a, w, r) }))
	mux.Handle("POST /php/manage/delete/{site_name...}", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleDelete(a, w, r) }))
}

// RegisterAPI wires POST /api/php/install, HandleInstall works without a session as it is
func RegisterAPI(mux *http.ServeMux, a *appctx.App) {
	apiregistry.Handle(mux, a, "php", "POST /api/php/install", func(w http.ResponseWriter, r *http.Request) {
		HandleInstall(a, w, r)
	})

	// the UI handlers already answer in JSON, "{site_name...}" has to be the last segment
	apiregistry.Handle(mux, a, "php", "POST /api/php/apps/composer-install/{site_name...}", func(w http.ResponseWriter, r *http.Request) {
		handleComposerAction(a, w, r, "install")
	})
	apiregistry.Handle(mux, a, "php", "POST /api/php/apps/composer-update/{site_name...}", func(w http.ResponseWriter, r *http.Request) {
		handleComposerAction(a, w, r, "update")
	})
	apiregistry.Handle(mux, a, "php", "GET /api/php/apps/logs/{site_name...}", func(w http.ResponseWriter, r *http.Request) { handleComposerLogs(a, w, r) })
	apiregistry.Handle(mux, a, "php", "DELETE /api/php/apps/{site_name...}", func(w http.ResponseWriter, r *http.Request) { handleDelete(a, w, r) })
}

func injectedContext(a *appctx.App, r *http.Request) (username, userContext string, err error) {
	userID, _ := auth.UserID(r)
	data, err := a.InjectData(r.Context(), userID)
	if err != nil {
		return "", "", err
	}
	username, _ = data["current_username"].(string)
	userContext, _ = data["context"].(string)
	return username, userContext, nil
}
