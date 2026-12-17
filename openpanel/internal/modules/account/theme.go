package account

import (
	"encoding/json"
	"net/http"
	"net/url"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/apiregistry"
	"gist.github.com/stefanpejcic/openpanel/internal/core/flash"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// handleAccountTheme saves the theme the user picked, only when allow_user_theme=yes
func handleAccountTheme(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	if !web.AllowUserTheme {
		http.Error(w, "Switching themes is turned off on this server.", http.StatusForbidden)
		return
	}
	_ = r.ParseForm()
	folder := strings.TrimSpace(r.Form.Get("theme"))
	// demo visitors share the account, so their pick stays in the browser
	saved := false
	if a.DemoMode {
		saved = web.SetDemoTheme(w, folder)
	} else {
		saved = web.SaveUserTheme(auth.UserContext(r), folder)
	}
	if !saved {
		http.Error(w, "unknown theme", http.StatusBadRequest)
		return
	}
	userID, _ := auth.UserID(r)
	data, _ := a.InjectData(r.Context(), userID)
	username, _ := data["current_username"].(string)
	_ = logger.RecordUserAction(a.Config, username, "changed theme to "+folder, reqip.ClientIP(r))

	sess, _ := a.Sessions.Get(r, session.CookieName)
	flash.Add(sess, "success", web.Tr(a, r, "Theme changed."))
	_ = a.Sessions.Save(r, w, sess)

	// back to the page they were on, never to another site
	redirectTo := "/dashboard"
	if ref, err := url.Parse(r.Referer()); err == nil && ref.Path != "" && (ref.Host == "" || ref.Host == r.Host) {
		redirectTo = ref.RequestURI()
	}
	http.Redirect(w, r, redirectTo, http.StatusFound)
}

// handleThemeScreenshot serves a theme's screenshot.png for the onboarding picker, Default gets the built-in panel's picture
func handleThemeScreenshot(w http.ResponseWriter, r *http.Request) {
	if !web.AllowUserTheme {
		http.NotFound(w, r)
		return
	}
	folder := r.PathValue("folder")
	if folder == "default" {
		http.Redirect(w, r, web.StaticURL("images/default-theme.png"), http.StatusFound)
		return
	}
	p := web.ThemeScreenshot(folder)
	if p == "" {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Cache-Control", "private, max-age=3600")
	http.ServeFile(w, r, p)
}

// RegisterTheme wires the theme picker's POST route, every user has the dashboard feature so the picker works for all of them
func RegisterTheme(mux *http.ServeMux, a *appctx.App) {
	mux.Handle("GET /account/theme/screenshot/{folder}", auth.RequireLogin(a, "dashboard")(http.HandlerFunc(handleThemeScreenshot)))
	mux.Handle("POST /account/theme", auth.RequireLogin(a, "dashboard")(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		handleAccountTheme(a, w, r)
	})))
}

// RegisterThemeAPI wires GET/PUT /api/account/theme, same dashboard gate as the picker
func RegisterThemeAPI(mux *http.ServeMux, a *appctx.App) {
	apiregistry.Handle(mux, a, "dashboard", "GET /api/account/theme", func(w http.ResponseWriter, r *http.Request) { apiThemeGet(w, r) })
	apiregistry.Handle(mux, a, "dashboard", "PUT /api/account/theme", func(w http.ResponseWriter, r *http.Request) { apiThemeSet(a, w, r) })
}

func apiThemeGet(w http.ResponseWriter, r *http.Request) {
	current := web.UserThemeChoice(auth.UserContext(r))
	if current == "" || !web.AllowUserTheme {
		current = "default"
	}
	themes := []map[string]string{}
	for _, t := range web.InstalledThemes() {
		themes = append(themes, map[string]string{"folder": t.Folder, "name": t.Name})
	}
	web.WriteJSON(w, http.StatusOK, map[string]any{"allowed": web.AllowUserTheme, "theme": current, "themes": themes})
}

func apiThemeSet(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	if !web.AllowUserTheme {
		web.WriteJSON(w, http.StatusForbidden, map[string]string{"error": web.Tr(a, r, "Switching themes is turned off on this server.")})
		return
	}
	var body struct {
		Theme string `json:"theme"`
	}
	_ = json.NewDecoder(r.Body).Decode(&body)
	folder := strings.TrimSpace(body.Theme)
	if !web.SaveUserTheme(auth.UserContext(r), folder) {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "Unknown theme, pick a folder from GET /api/account/theme.")})
		return
	}
	userID, _ := auth.UserID(r)
	data, _ := a.InjectData(r.Context(), userID)
	username, _ := data["current_username"].(string)
	_ = logger.RecordUserAction(a.Config, username, "changed theme to "+folder+" via API", reqip.ClientIP(r))
	web.WriteJSON(w, http.StatusOK, map[string]string{"theme": folder, "message": web.Tr(a, r, "Theme changed.")})
}
