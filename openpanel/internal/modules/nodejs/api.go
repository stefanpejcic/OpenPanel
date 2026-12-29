package nodejs

import (
	"net/http"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/apiregistry"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/appinstall"
)

// RegisterAPI wires POST /api/nodejs/install, HandleInstall works without a session as it is
func RegisterAPI(mux *http.ServeMux, a *appctx.App) {
	apiregistry.Handle(mux, a, "nodejs", "POST /api/nodejs/install", func(w http.ResponseWriter, r *http.Request) {
		appinstall.HandleInstall(appinstall.NodeJS, a, w, r)
	})
}
