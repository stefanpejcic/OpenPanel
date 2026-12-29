package account

import (
	"log"
	"net/http"

	"github.com/gorilla/sessions"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/flash"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
	"gist.github.com/stefanpejcic/openpanel/internal/core/usage"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// PrivacyPageData is user/privacy.html's template context
type PrivacyPageData struct {
	web.LayoutData
	// UsageCounted is true while this account is part of the usage stats
	UsageCounted bool
}

// handlePrivacy has nothing to show while the admin has usage stats off
func handlePrivacy(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	layout, injected, err := web.BuildLayoutData(a, w, r, "Privacy")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	userContext, _ := injected["context"].(string)
	if !usage.Enabled() || userContext == "" {
		http.Redirect(w, r, "/dashboard", http.StatusSeeOther)
		return
	}
	if r.Method == http.MethodPost {
		sess, _ := a.Sessions.Get(r, session.CookieName)
		saveUsageChoice(a, r, sess, layout.CurrentUsername, userContext, r.PostFormValue("usage_stats") == "on", reqip.ClientIP(r))
		_ = a.Sessions.Save(r, w, sess)
		http.Redirect(w, r, "/account/privacy", http.StatusSeeOther)
		return
	}
	if err := privacyPage.Render(w, http.StatusOK, PrivacyPageData{LayoutData: layout, UsageCounted: !usage.OptedOut(userContext)}); err != nil {
		log.Printf("ACCOUNT - privacy template render error: %v", err)
	}
}

func saveUsageChoice(a *appctx.App, r *http.Request, sess *sessions.Session, username, userContext string, counted bool, ip string) {
	if counted != usage.OptedOut(userContext) {
		return
	}
	if err := usage.SetOptOut(userContext, !counted); err != nil {
		log.Printf("ACCOUNT - could not save the usage stats choice of %s: %v", username, err)
		flash.Add(sess, "error", web.Tr(a, r, "Could not save the usage stats setting."))
		return
	}
	if counted {
		flash.Add(sess, "success", web.Tr(a, r, "Your account is included in usage stats."))
		_ = logger.RecordUserAction(a.Config, username, "opted in to usage stats", ip)
		return
	}
	flash.Add(sess, "success", web.Tr(a, r, "Your account is no longer included in usage stats."))
	_ = logger.RecordUserAction(a.Config, username, "opted out of usage stats", ip)
}
