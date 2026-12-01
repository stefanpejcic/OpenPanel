package dotnet

import (
	"net/http"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/apiregistry"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/appinstall"
)

// RegisterAPI wires POST /api/dotnet/install onto mux, gated behind the "dotnet" feature flag - same shape as nodejs/python/ruby/java's RegisterAPI
func RegisterAPI(mux *http.ServeMux, a *appctx.App) {
	apiregistry.Handle(mux, a, "dotnet", "POST /api/dotnet/install", func(w http.ResponseWriter, r *http.Request) {
		appinstall.HandleInstall(appinstall.DotNet, a, w, r)
	})
}
