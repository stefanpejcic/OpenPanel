package search

import (
	"net/http"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
)

// Register wires /json/search/{what}, everyone has the search feature and gateFor checks the rest
func Register(mux *http.ServeMux, a *appctx.App) {
	requireLogin := auth.RequireLogin(a, "search")
	mux.Handle("GET /json/search/{what}", requireLogin(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		HandleSearch(a, w, r)
	})))
}
