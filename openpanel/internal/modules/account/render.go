package account

import (
	"context"
	"database/sql"
	"log"
	"net/http"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/mcptokens"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

var (
	accountPage        = web.LoadPage("user/account.html")
	localePage         = web.LoadPage("user/locale.html")
	twofaPage          = web.LoadPage("user/twofa_settings.html")
	passkeysPage       = web.LoadPage("user/passkeys.html")
	notificationsPage  = web.LoadPage("user/notifications.html")
	favoritesPage      = web.LoadPage("user/favorites.html")
	activeSessionsPage = web.LoadPage("user/active_sessions.html")
	activityPage       = web.LoadPage("user/activity.html")
	loginHistoryPage   = web.LoadPage("user/loginlog.html")
	mcpPage            = web.LoadPage("user/mcp.html")
	apiSwaggerPage     = web.LoadPage("user/api_swagger.html")
	privacyPage        = web.LoadPage("user/privacy.html")
)

// AccountPageData is user/account.html's template context.
type AccountPageData struct {
	web.LayoutData
	PermitUsernameChangeByUser bool
	CurrentEmail               string
	AskPassword                bool // the current password is needed for a new email or password
	// the side cards: 2FA state and where this and the previous login came from
	TwofaEnabled          bool
	ThisIP                string
	LastIP, LastLoginTime string
	// MemberSince is users.registered_date, zero when unknown
	MemberSince time.Time
	// PasskeyCount is -1 when it couldn't be read
	PasskeyCount int
	// country codes for the flags next to the IPs, empty when unknown or the admin turned flags off
	ThisCountry, LastCountry string
}

func renderAccountPage(a *appctx.App, w http.ResponseWriter, r *http.Request, permitUsernameChange string) {
	layout, injected, err := web.BuildLayoutData(a, w, r, "Settings")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	currentEmail, _ := injected["current_email"].(string)
	data := AccountPageData{LayoutData: layout, PermitUsernameChangeByUser: permitUsernameChange == "yes", CurrentEmail: currentEmail, ThisIP: reqip.ClientIP(r), PasskeyCount: -1}
	if userID, ok := auth.UserID(r); ok {
		sess, _ := a.Sessions.Get(r, session.CookieName)
		data.AskPassword = needsCurrentPassword(r.Context(), a, sess, userID)
		if st, err := a.Get2FAStatusForUser(r.Context(), userID); err == nil {
			data.TwofaEnabled = st.Enabled
		}
		data.MemberSince = memberSince(r.Context(), a, userID)
		if layout.UserAllowed["passkeys"] {
			data.PasskeyCount = countPasskeys(r.Context(), a, userID)
		}
	}
	// the newest entry is this login, the one before it is the previous one
	if logins, err := a.GetLastLoginData(r.Context(), layout.CurrentUsername); err == nil && len(logins) > 0 {
		last := logins[len(logins)-1]
		if len(logins) >= 2 {
			last = logins[len(logins)-2]
		}
		data.LastIP, data.LastLoginTime = last.IP, last.LoginTime
		if a.Config.Get("ip_county_flag", "yes") == "yes" {
			data.LastCountry = flagCountry(last.CountryCode)
			if cur := logins[len(logins)-1]; cur.IP == data.ThisIP {
				data.ThisCountry = flagCountry(cur.CountryCode)
			} else if data.ThisIP != "" {
				data.ThisCountry = flagCountry(getCountryCode(a, r.Context(), data.ThisIP))
			}
		}
	}
	if err := accountPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("ACCOUNT - settings template render error: %v", err)
	}
}

// MemberSinceLabel is MemberSince as "14 Mar 2026", empty when unknown
func (d AccountPageData) MemberSinceLabel() string {
	if d.MemberSince.IsZero() {
		return ""
	}
	return d.MemberSince.Format("2 Jan 2006")
}

// memberSince reads users.registered_date, zero on any error
func memberSince(ctx context.Context, a *appctx.App, userID int) time.Time {
	var t sql.NullTime
	if err := a.DB.QueryRowContext(ctx, "SELECT registered_date FROM users WHERE id = ?", userID).Scan(&t); err != nil {
		return time.Time{}
	}
	return t.Time
}

// countPasskeys counts the user's passkeys, -1 on errors
func countPasskeys(ctx context.Context, a *appctx.App, userID int) int {
	var n int
	if err := a.DB.QueryRowContext(ctx, "SELECT COUNT(*) FROM user_passkeys WHERE user_id = ?", userID).Scan(&n); err != nil {
		return -1
	}
	return n
}

// LocalePageData is user/locale.html's template context.
type LocalePageData struct {
	web.LayoutData
	Locales []localeOption
	Current string
}

func renderLocalePage(a *appctx.App, w http.ResponseWriter, r *http.Request, locales []string, current string) {
	layout, _, err := web.BuildLayoutData(a, w, r, "Change language")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	if current == "" {
		current = layout.T.Locale()
	}
	data := LocalePageData{LayoutData: layout, Locales: localeOptions(locales), Current: current}
	if err := localePage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("ACCOUNT - locale template render error: %v", err)
	}
}

// TwofaPageData is user/twofa_settings.html's template context.
type TwofaPageData struct {
	web.LayoutData
	TwofaEnabled bool
	OTPSecret    string
	TwofaIssuer  string
}

func renderTwofaPage(a *appctx.App, w http.ResponseWriter, r *http.Request, twofaEnabled bool, otpSecret string) {
	layout, _, err := web.BuildLayoutData(a, w, r, "Two-factor authentication")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	data := TwofaPageData{LayoutData: layout, TwofaEnabled: twofaEnabled, OTPSecret: otpSecret, TwofaIssuer: twofaIssuerName(a, r.Context())}
	if err := twofaPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("ACCOUNT - twofa template render error: %v", err)
	}
}

// PasskeysPageData is user/passkeys.html's template context.
type PasskeysPageData struct {
	web.LayoutData
	Passkeys          []passkeyRow
	UnavailableReason string
}

func renderPasskeysPage(a *appctx.App, w http.ResponseWriter, r *http.Request, passkeys []passkeyRow, unavailableReason string) {
	layout, _, err := web.BuildLayoutData(a, w, r, "Passkeys")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	layout.BulkActions = passkeysBulkActions(layout.T)
	data := PasskeysPageData{LayoutData: layout, Passkeys: passkeys, UnavailableReason: unavailableReason}
	if err := passkeysPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("ACCOUNT - passkeys template render error: %v", err)
	}
}

// NotificationsPageData is user/notifications.html's template context.
type NotificationsPageData struct {
	web.LayoutData
	Notifications []NotificationPref
	Cards         []NotificationCard
	Email         string
}

// NotificationCard is one event on the page, Subs are its extra options shown under the switch
type NotificationCard struct {
	Key, Title, Description, Group, DocsURL string
	On                                      bool
	Subs                                    []NotificationCard
}

func buildNotificationCards(prefs []NotificationPref, hidden map[string]bool) []NotificationCard {
	values := make(map[string]bool, len(prefs))
	for _, p := range prefs {
		values[p.Key] = p.Value == "1"
	}
	var cards []NotificationCard
	for _, d := range notificationDefs {
		if hidden[d.Key] {
			continue
		}
		c := NotificationCard{Key: d.Key, Title: d.Title, Description: d.Description, Group: d.Group, On: values[d.Key]}
		if d.Parent == "" {
			c.DocsURL = "https://openpanel.com/docs/panel/account/notifications/#" + d.Anchor
			cards = append(cards, c)
			continue
		}
		for i := range cards {
			if cards[i].Key == d.Parent {
				cards[i].Subs = append(cards[i].Subs, c)
			}
		}
	}
	return cards
}

func renderNotificationsPage(a *appctx.App, w http.ResponseWriter, r *http.Request, prefs []NotificationPref, hidden map[string]bool, email string) {
	layout, _, err := web.BuildLayoutData(a, w, r, "Notification Preferences")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	data := NotificationsPageData{LayoutData: layout, Notifications: prefs, Cards: buildNotificationCards(prefs, hidden), Email: email}
	if err := notificationsPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("ACCOUNT - notifications template render error: %v", err)
	}
}

// FavoritesPageData is user/favorites.html's template context.
type FavoritesPageData struct {
	web.LayoutData
	Favorites []FavoriteRow
}

func renderFavoritesPage(a *appctx.App, w http.ResponseWriter, r *http.Request, favorites []FavoriteRow) {
	layout, _, err := web.BuildLayoutData(a, w, r, "Favorites")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	layout.BulkActions = favoritesBulkActions(layout.T)
	data := FavoritesPageData{LayoutData: layout, Favorites: favorites}
	if err := favoritesPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("ACCOUNT - favorites template render error: %v", err)
	}
}

// ActiveSessionsPageData is user/active_sessions.html's template context.
type ActiveSessionsPageData struct {
	web.LayoutData
	Sessions []ActiveSession
}

func renderActiveSessionsPage(a *appctx.App, w http.ResponseWriter, r *http.Request, sessionsList []ActiveSession) {
	layout, _, err := web.BuildLayoutData(a, w, r, "Active sessions")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	layout.BulkActions = sessionsBulkActions(layout.T)
	data := ActiveSessionsPageData{LayoutData: layout, Sessions: sessionsList}
	if err := activeSessionsPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("ACCOUNT - active sessions template render error: %v", err)
	}
}

// ActivityPageData is user/activity.html's template context.
type ActivityPageData struct {
	web.LayoutData
	ActivityPageResult
}

func renderActivityPage(a *appctx.App, w http.ResponseWriter, r *http.Request, result ActivityPageResult) {
	layout, _, err := web.BuildLayoutData(a, w, r, "Activity log")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	data := ActivityPageData{LayoutData: layout, ActivityPageResult: result}
	if err := activityPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("ACCOUNT - activity template render error: %v", err)
	}
}

// LoginHistoryPageData is user/loginlog.html's template context.
type LoginHistoryPageData struct {
	web.LayoutData
	LastLoginData []appctx.LastLogin
}

func renderLoginHistoryPage(a *appctx.App, w http.ResponseWriter, r *http.Request, lastLoginData []appctx.LastLogin) {
	layout, _, err := web.BuildLayoutData(a, w, r, "Login history")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	data := LoginHistoryPageData{LayoutData: layout, LastLoginData: lastLoginData}
	if err := loginHistoryPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("ACCOUNT - login history template render error: %v", err)
	}
}

// MCPPageData is user/mcp.html's template context.
type MCPPageData struct {
	web.LayoutData
	Tokens         []mcptokens.Token
	MCPURL         string
	NewToken       string
	FeatureOptions []mcpFeatureOption
	// SensitiveOptions are the opt-in features the user has, shown apart with a warning
	SensitiveOptions []mcpFeatureOption
	FeatureLabels    map[string]string
	// FeatureSummaries replaces a long list with "All features" when a token holds one of the presets
	FeatureSummaries map[int]string
}

func renderMCPPage(a *appctx.App, w http.ResponseWriter, r *http.Request, tokens []mcptokens.Token, mcpURL, newToken string) {
	layout, _, err := web.BuildLayoutData(a, w, r, "AI Assistant (MCP)")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	layout.BulkActions = mcpBulkActions(layout.T)
	data := MCPPageData{
		LayoutData: layout, Tokens: tokens, MCPURL: mcpURL, NewToken: newToken,
		FeatureOptions: mcpFeatureOptions(layout.UserAllowed), FeatureLabels: mcpFeatureLabels(),
		FeatureSummaries: map[int]string{},
	}
	for _, o := range data.FeatureOptions {
		if o.Sensitive {
			data.SensitiveOptions = append(data.SensitiveOptions, o)
		}
	}
	var userFeatures []string
	for f, ok := range layout.UserAllowed {
		if ok {
			userFeatures = append(userFeatures, f)
		}
	}
	for _, t := range tokens {
		switch featuresSummary(mcptokens.Scope{Features: t.Features, AllFeatures: t.AllFeatures}, userFeatures) {
		case "":
			data.FeatureSummaries[t.ID] = "All features, including ones added later"
		case "all":
			data.FeatureSummaries[t.ID] = "All features"
		case "default":
			data.FeatureSummaries[t.ID] = "All features except account, 2FA, passkeys and phpMyAdmin"
		}
	}
	if err := mcpPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("ACCOUNT - mcp template render error: %v", err)
	}
}

// APISwaggerPageData is user/api_swagger.html's template context.
type APISwaggerPageData struct {
	web.LayoutData
	Token string
}

func renderAPISwaggerPage(a *appctx.App, w http.ResponseWriter, r *http.Request, token string) {
	layout, _, err := web.BuildLayoutData(a, w, r, "API")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	data := APISwaggerPageData{LayoutData: layout, Token: token}
	if err := apiSwaggerPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("ACCOUNT - api swagger template render error: %v", err)
	}
}

// flagCountry keeps a 2 letter code that has a flag image, the lookup saves UNKNOWN when it fails
func flagCountry(code string) string {
	if len(code) != 2 {
		return ""
	}
	return strings.ToLower(code)
}
