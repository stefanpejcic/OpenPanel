package search

import (
	"net/http"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/apiregistry"
)

// RegisterAPI wires /api/search/{what}, gateFor checks the feature
func RegisterAPI(mux *http.ServeMux, a *appctx.App) {
	apiregistry.Handle(mux, a, "search", "GET /api/search/{what}", func(w http.ResponseWriter, r *http.Request) {
		HandleSearch(a, w, r)
	})
}
