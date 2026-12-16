package phpsnuffleupagus

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/apiregistry"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/php"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// Register wires the pages onto mux
func Register(mux *http.ServeMux, a *appctx.App) {
	requireLogin := func(h http.HandlerFunc) http.Handler { return auth.RequireLogin(a, Feature)(h) }
	mux.Handle("GET /php/snuffleupagus", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleOverview(a, w, r) }))
	mux.Handle("GET /php/snuffleupagus/site", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleSite(a, w, r) }))
	mux.Handle("/php/{phpversion}/snuffleupagus", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleVersion(a, w, r) }))
}

// RegisterAPI wires the API routes onto mux
func RegisterAPI(mux *http.ServeMux, a *appctx.App) {
	apiregistry.Handle(mux, a, Feature, "GET /api/php/snuffleupagus", func(w http.ResponseWriter, r *http.Request) { apiOverview(a, w, r) })
	apiregistry.Handle(mux, a, Feature, "GET /api/php/{version}/snuffleupagus", func(w http.ResponseWriter, r *http.Request) { apiVersion(a, w, r) })
	apiregistry.Handle(mux, a, Feature, "POST /api/php/{version}/snuffleupagus", func(w http.ResponseWriter, r *http.Request) { apiChange(a, w, r) })
}

func apiOverview(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": "internal error"})
		return
	}
	if Litespeed(userContext) {
		web.WriteJSON(w, http.StatusOK, map[string]any{"available": false, "reason": "Snuffleupagus is only available for PHP-FPM, not for LiteSpeed", "versions": []State{}})
		return
	}
	versions := php.FetchPHPVersions(ctx, a, userContext)
	states := make([]State, 0, len(versions))
	for _, v := range versions {
		st := State{Version: v, Supported: Supported(v)}
		st.Enabled, st.Mode = ComposeState(userContext, v)
		states = append(states, st)
	}
	hits := Hits(ctx, a, userID, userContext, versions, time.Now().Add(-hitsWindow))
	web.WriteJSON(w, http.StatusOK, map[string]any{"available": true, "versions": states, "hits": nonNil(hits)})
}

func apiVersion(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": "internal error"})
		return
	}
	version := r.PathValue("version")
	if !versionRE.MatchString(version) || Litespeed(userContext) || !php.UsableVersion(ctx, a, userContext, version) {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid or unavailable PHP version"})
		return
	}
	st := GetState(ctx, userContext, version)
	var hits []Hit
	if st.Enabled {
		hits = Hits(ctx, a, userID, userContext, []string{version}, time.Now().Add(-hitsWindow))
	}
	web.WriteJSON(w, http.StatusOK, map[string]any{
		"state": st, "rules": OurRules(), "user_rules": UserRules(userContext, version), "hits": nonNil(hits),
	})
}

// apiChange takes the same action/mode/rules/function/file fields as the page form
func apiChange(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	_, username, userContext, err := auth.Injected(a, r)
	if err != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": "internal error"})
		return
	}
	version := r.PathValue("version")
	if !versionRE.MatchString(version) || Litespeed(userContext) || !php.UsableVersion(ctx, a, userContext, version) {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid or unavailable PHP version"})
		return
	}
	// JSON body or form, the page form and the API share apply()
	if strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") {
		var body map[string]string
		if err := json.NewDecoder(io.LimitReader(r.Body, maxRulesSize+4096)).Decode(&body); err != nil {
			web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON body"})
			return
		}
		r.Form = url.Values{}
		for k, v := range body {
			r.Form.Set(k, v)
		}
	} else if err := r.ParseForm(); err != nil {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid form"})
		return
	}
	m, err := apply(r, userContext, version)
	if err != nil {
		var re *RulesError
		if errors.As(err, &re) {
			web.WriteJSON(w, http.StatusUnprocessableEntity, map[string]string{"error": "rules error: " + re.Msg})
			return
		}
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	_ = logger.RecordUserAction(a.Config, username, m.english(), reqip.ClientIP(r))
	resp := map[string]any{"success": true, "message": m.english(), "state": GetState(ctx, userContext, version)}
	if m.warn != nil {
		resp["warning"] = m.warn.english()
	}
	web.WriteJSON(w, http.StatusOK, resp)
}

func nonNil(h []Hit) []Hit {
	if h == nil {
		return []Hit{}
	}
	return h
}
