package summary

import (
	"encoding/json"
	"net/http"
	"slices"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/apiregistry"
)

// RegisterAPI wires /api/summary, gated on the summary feature like the page
func RegisterAPI(mux *http.ServeMux, a *appctx.App) {
	apiregistry.Handle(mux, a, "summary", "GET /api/summary", func(w http.ResponseWriter, r *http.Request) { apiList(a, w, r) })
	apiregistry.Handle(mux, a, "summary", "PUT /api/summary/email", func(w http.ResponseWriter, r *http.Request) { apiEmail(a, w, r) })
	apiregistry.Handle(mux, a, "summary", "GET /api/summary/{date}", func(w http.ResponseWriter, r *http.Request) { apiDay(a, w, r) })
}

func apiList(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	userID, username, _, err := auth.Injected(a, r)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "internal error"})
		return
	}
	data, _ := a.InjectData(r.Context(), userID)
	allowed, _ := data["user_allowed"].([]string)
	dates := Dates(username)
	if dates == nil {
		dates = []string{}
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"dates":           dates,
		"email":           emailOn(username),
		"email_available": slices.Contains(allowed, "notifications"),
	})
}

func apiDay(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	_, username, _, err := auth.Injected(a, r)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "internal error"})
		return
	}
	date := r.PathValue("date")
	if date == "latest" {
		if dates := Dates(username); len(dates) > 0 {
			date = dates[0]
		}
	}
	s, found := Load(username, date)
	if !found {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "No summary for that day, dates are YYYY-MM-DD from GET /api/summary."})
		return
	}
	writeJSON(w, http.StatusOK, s)
}

func apiEmail(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	var body struct {
		Enabled *bool `json:"enabled"`
	}
	if json.NewDecoder(r.Body).Decode(&body) != nil || body.Enabled == nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "enabled (true or false) is required."})
		return
	}
	on := "0"
	if *body.Enabled {
		on = "1"
	}
	status, out := setEmail(a, r, on)
	writeJSON(w, status, out)
}
