// Package account implements the panel's own login form, admin autologin/impersonation, and 2FA challenge. CAPTCHA and the login notification email are separate modules this one just calls into.
package account

import (
	"context"
	"crypto/hmac"
	"database/sql"
	"encoding/json"
	"fmt"
	"gist.github.com/stefanpejcic/openpanel/internal/core/grants"
	"html/template"
	"log"
	"net/http"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/csrf"
	"github.com/gorilla/sessions"
	"github.com/pquerna/otp/totp"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/core/captcha"
	"gist.github.com/stefanpejcic/openpanel/internal/core/flash"
	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

const isoLayout = "2006-01-02T15:04:05.999999"

var loginPage = web.MustLoadPage("user/_login.html", "user/login.html")

var validAutologinUsername = regexp.MustCompile(`^[A-Za-z0-9_.-]+$`)

// Register wires /login, /login_autologin and /logout onto mux; always available regardless of which optional modules are enabled
func Register(mux *http.ServeMux, a *appctx.App) {
	limiter := newLoginRateLimiter(a)

	mux.HandleFunc("/login", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			if !limiter.Allow(reqip.ClientIP(r)) {
				handleRateLimitExceeded(a, w, r)
				return
			}
		}
		handleLogin(a, w, r)
	})
	mux.HandleFunc("/login_autologin", func(w http.ResponseWriter, r *http.Request) {
		handleAutologin(a, w, r)
	})
	mux.HandleFunc("POST /logout", func(w http.ResponseWriter, r *http.Request) {
		handleLogout(a, w, r)
	})
	// plain links to /logout land here, POST only so another site can't log the user out
	mux.HandleFunc("GET /logout", func(w http.ResponseWriter, r *http.Request) {
		handleLogoutConfirm(a, w, r)
	})
}

type localeOption struct {
	Code     string
	FlagCode string
	Native   string
	English  string
}

// flagOverrides maps locale codes to a different flag image code, for locales whose ISO code doesn't match the corresponding country flag
var flagOverrides = map[string]string{"en": "gb", "zh": "cn", "uk": "ua", "lo": "la", "ne": "np", "sr": "rs", "sv": "se"}

// localeNames are the native and English names shown next to each flag, unknown locales fall back to their code
var localeNames = map[string][2]string{
	"en": {"English", "English"}, "bg": {"Български", "Bulgarian"}, "de": {"Deutsch", "German"},
	"es": {"Español", "Spanish"}, "fr": {"Français", "French"}, "hu": {"Magyar", "Hungarian"},
	"it": {"Italiano", "Italian"}, "lo": {"ລາວ", "Lao"}, "ne": {"नेपाली", "Nepali"},
	"nl": {"Nederlands", "Dutch"}, "pl": {"Polski", "Polish"}, "pt": {"Português", "Portuguese"},
	"ro": {"Română", "Romanian"}, "ru": {"Русский", "Russian"}, "sr": {"Српски", "Serbian"},
	"sv": {"Svenska", "Swedish"}, "tr": {"Türkçe", "Turkish"}, "uk": {"Українська", "Ukrainian"},
	"zh": {"中文", "Chinese"},
}

func localeOptions(codes []string) []localeOption {
	opts := make([]localeOption, len(codes))
	for i, c := range codes {
		flag := strings.ToLower(c)
		if primary, _, ok := strings.Cut(flag, "_"); ok {
			flag = primary
		}
		names, known := localeNames[flag]
		if override, ok := flagOverrides[flag]; ok {
			flag = override
		}
		if !known {
			names = [2]string{strings.ToUpper(c), c}
		}
		opts[i] = localeOption{Code: c, FlagCode: flag, Native: names[0], English: names[1]}
	}
	return opts
}

type loginPageData struct {
	Title             string
	BrandName         string
	Logo              string
	LogoDark          string
	Favicon           string
	CSRFToken         string
	Locales           []localeOption
	PasswordReset     string
	LoginLayout       string // "split" puts a brand panel beside the form, anything else is the centered card
	IsEnterprise      bool
	TwofaEnabled      bool
	UserID            int
	Username          string
	ErrorMessage      string
	UnrecognizedError bool
	PasswordError     bool
	ErrorTone         string // "warning" for messages that aren't a typo, the alert is red otherwise
	FirstFlash        *flash.Message
	T                 i18n.Translator

	CaptchaProvider  string
	CaptchaFieldName string
	CaptchaSiteKey   string

	// Email/PasswordStrength are only used by the reset_password pages (forgotpassword.go), which reuse this struct instead of defining their own
	Email            string
	PasswordStrength int
}

func basePageData(a *appctx.App, r *http.Request, t i18n.Translator) loginPageData {
	widget := captcha.GetWidget(a.Config)
	return loginPageData{
		Title:            "Login",
		BrandName:        a.Config.Get("brand_name", ""),
		Logo:             a.Config.Get("logo", ""),
		LogoDark:         a.Config.Get("logo_dark", ""),
		Favicon:          a.Config.Get("favicon", ""),
		PasswordReset:    a.Config.Get("password_reset", "yes"),
		LoginLayout:      a.Config.Get("login_layout", "card"),
		IsEnterprise:     strings.HasPrefix(a.LicenseKey, "enterprise"),
		CaptchaProvider:  widget.Provider,
		CaptchaFieldName: widget.FieldName,
		CaptchaSiteKey:   widget.SiteKey,
		CSRFToken:        csrf.Token(r),
		T:                t,
	}
}

func handleLogin(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	sess, _ := a.Sessions.Get(r, session.CookieName)
	locale := resolveLocale(a, r, sess)
	t := a.I18n.Translator(locale)

	if r.Method == http.MethodPost {
		if err := r.ParseForm(); err != nil {
			http.Error(w, "bad request", http.StatusBadRequest)
			return
		}

		switch {
		case r.Form.Get("username") != "":
			handleLoginPassword(a, w, r, sess, t)
			return
		case r.Form.Get("twofa_code") != "":
			handleLoginTwofa(a, w, r, sess, t)
			return
		case r.Form.Get("locale") != "":
			// only real locales, anything else would get its own cached translator
			if locale := r.Form.Get("locale"); contains(a.I18n.AvailableLocales(r.Context()), locale) {
				sess.Values["locale"] = locale
				_ = a.Sessions.Save(r, w, sess)
			}
			http.Redirect(w, r, "/login", http.StatusFound)
			return
		}
	}

	data := basePageData(a, r, t)
	data.Locales = localeOptions(a.I18n.AvailableLocales(r.Context()))
	if messages := flash.Pop(a.Sessions, w, r, sess); len(messages) > 0 {
		data.FirstFlash = &messages[0]
	}
	renderLogin(w, http.StatusOK, data)
}

// loginErrorFields says which field a verifyPassword message is about, compared with the translated texts so it works in every language
func loginErrorFields(t i18n.Translator, errMsg string) (unrecognized, password bool) {
	return errMsg == t.Get("Unrecognized account. Please check username."), errMsg == t.Get("Invalid password. Please try again.")
}

func handleLoginPassword(a *appctx.App, w http.ResponseWriter, r *http.Request, sess *sessions.Session, t i18n.Translator) {
	username := strings.TrimSpace(r.Form.Get("username"))
	password := r.Form.Get("password")

	data := basePageData(a, r, t)
	data.Username = username

	if username == "" || password == "" {
		data.ErrorMessage = t.Get("Username and password are required.")
		renderLogin(w, http.StatusOK, data)
		return
	}

	if data.CaptchaProvider != "" {
		token := r.Form.Get(data.CaptchaFieldName)
		if !captcha.Verify(r.Context(), a.Config, token, reqip.ClientIP(r)) {
			data.ErrorMessage = t.Get("Captcha verification failed. Please try again.")
			renderLogin(w, http.StatusOK, data)
			return
		}
	}

	result, errMsg := verifyPassword(a, r.Context(), username, password, t)
	if errMsg != "" {
		data.ErrorMessage = errMsg
		data.UnrecognizedError, data.PasswordError = loginErrorFields(t, errMsg)
		if errMsg == t.Get("Your account is suspended. Please contact support.") {
			data.ErrorTone = "warning"
		}
		renderLogin(w, http.StatusOK, data)
		return
	}

	if result.TwofaEnabled {
		setTwofaPending(sess, result.UserID, result.Grant)
		_ = a.Sessions.Save(r, w, sess)
		data.TwofaEnabled = true
		data.UserID = result.UserID
		renderLogin(w, http.StatusOK, data)
		return
	}

	r = r.WithContext(grants.With(r.Context(), result.Grant))
	completeLogin(a, w, r, sess, result.UserID, result.Username, "logged in with a password", "password")
}

func handleLoginTwofa(a *appctx.App, w http.ResponseWriter, r *http.Request, sess *sessions.Session, t i18n.Translator) {
	code := strings.TrimSpace(r.Form.Get("twofa_code"))

	data := basePageData(a, r, t)
	userID, ok := takeTwofaAttempt(sess)
	_ = a.Sessions.Save(r, w, sess)
	if !ok {
		data.ErrorMessage = t.Get("Your login session expired. Please enter your username and password again.")
		renderLogin(w, http.StatusOK, data)
		return
	}
	data.TwofaEnabled = true
	data.UserID = userID

	var (
		username string
		otp      sql.NullString // otp_secret is NULL until 2FA is set up
	)
	row := a.DB.QueryRowContext(r.Context(), "SELECT username, otp_secret FROM users WHERE id = ?", userID)
	if err := row.Scan(&username, &otp); err != nil {
		data.ErrorMessage = t.Get("Invalid 2FA code. Please try again.")
		renderLogin(w, http.StatusOK, data)
		return
	}

	if !totp.Validate(code, otp.String) || !claimTOTPCode(r.Context(), a, userID, code) {
		data.ErrorMessage = t.Get("Invalid 2FA code. Please try again.")
		renderLogin(w, http.StatusOK, data)
		return
	}
	g, ok := twofaGrant(r.Context(), sess, code)
	if !ok {
		data.ErrorMessage = t.Get("Invalid 2FA code. Please try again.")
		renderLogin(w, http.StatusOK, data)
		return
	}
	r = r.WithContext(grants.With(r.Context(), g))

	clearTwofaPending(sess)
	forgetTwofaGuesses(userID)
	completeLogin(a, w, r, sess, userID, username, "logged in with 2FA code", "2fa")
}

// loginNotifyMessage builds the "New login to OpenPanel" email, it needs "login from" for older OpenAdmin versions to pick the user template
func loginNotifyMessage(a *appctx.App, r *http.Request, kind, ip string) userEmail {
	method := map[string]string{"password": "password", "2fa": "password and 2FA code", "passkey": "passkey", "api": "API"}[kind]
	if method == "" {
		method = "password"
	}
	return securityEmail(a, r, "New login to OpenPanel",
		"New "+method+" login from IP "+ip+".",
		"If this wasn't you, change your password right away and turn on two-factor authentication.")
}

// browserFromUserAgent turns a User-Agent into something like "Chrome on Windows", order matters since Edge and Opera also say Chrome
func browserFromUserAgent(ua string) string {
	if ua == "" {
		return "Unknown"
	}
	browser := "Unknown browser"
	for _, b := range [][2]string{{"Edg/", "Edge"}, {"OPR/", "Opera"}, {"Firefox/", "Firefox"}, {"Chrome/", "Chrome"}, {"Safari/", "Safari"}, {"curl/", "curl"}} {
		if strings.Contains(ua, b[0]) {
			browser = b[1]
			break
		}
	}
	for _, o := range [][2]string{{"Android", "Android"}, {"iPhone", "iOS"}, {"iPad", "iPadOS"}, {"Windows", "Windows"}, {"Mac OS X", "macOS"}, {"Linux", "Linux"}} {
		if strings.Contains(ua, o[0]) {
			return browser + " on " + o[1]
		}
	}
	return browser
}

// completeLogin establishes the session, logs/notifies, and redirects to the dashboard - shared by password, 2FA, and browser-redirect passkey login. The fetch()-based passkey endpoint needs the same work but a JSON response, hence finishLoginSession below.
func completeLogin(a *appctx.App, w http.ResponseWriter, r *http.Request, sess *sessions.Session, userID int, username, action, notifyKind string) {
	finishLoginSession(a, w, r, sess, userID, username, action, notifyKind)
	http.Redirect(w, r, "/dashboard", http.StatusFound)
}

// finishLoginSession is the common tail for all three success paths: establish the session, append to .lastlogin, log the activity, clear rate-limit state, and fire the login notification. Writes no HTTP response - callers do that themselves.
func finishLoginSession(a *appctx.App, w http.ResponseWriter, r *http.Request, sess *sessions.Session, userID int, username, action, notifyKind string) {
	ip := reqip.ClientIP(r)
	knownIP := loginIPIsKnown(username, ip)

	sess.Values["user_id"] = userID
	sess.Values["user_ip"] = ip
	if err := logUserLogin(a, r, sess, userID, username, ip); err != nil {
		log.Printf("LOGIN - failed to record login session: %v", err)
	}
	if err := a.Sessions.Save(r, w, sess); err != nil {
		log.Printf("LOGIN - failed to save session: %v", err)
	}

	_ = logger.RecordUserAction(a.Config, username, action, ip)
	clearFailedAttempts(ip)
	notifyLogin(a, r.Context(), userID, username, loginNotifyMessage(a, r, notifyKind, ip), knownIP)
}

// logUserLogin creates the Redis-backed session record RequireLogin validates on every later request, the .lastlogin history is written in the background
func logUserLogin(a *appctx.App, r *http.Request, sess *sessions.Session, userID int, username, ip string) error {
	// the new login's grant first: the agents act for the account only with it, the folder below is written through one
	grants.Use(r.Context(), grants.From(r.Context()))
	userFolder := filepath.Join("/etc/openpanel/openpanel/core/users", username)
	if err := tenantfs.MkdirAll(userFolder, 0o755); err != nil {
		return err
	}
	maxRecords := web.AtoiDefault(a.Config.Get("max_login_records", ""), 20)
	loginTime := time.Now()
	// the country lookup can take seconds, the login shouldn't wait for it
	go appendLastLogin(a, filepath.Join(userFolder, ".lastlogin"), ip, loginTime, maxRecords)

	sessionToken := uuid.NewString()
	sessionKey := fmt.Sprintf("session:%d:%s", userID, sessionToken)
	data := map[string]any{
		"ip_address": ip,
		"created_at": time.Now().UTC().Format(isoLayout),
		"username":   username,
	}
	if g := grants.From(r.Context()); g != "" {
		data["grant"] = g
	}

	ctx := r.Context()
	if err := a.Cache.Raw().HSet(ctx, sessionKey, data).Err(); err != nil {
		log.Printf("LOGIN - Failed to write to Redis: %v", err)
		return nil // log and continue - a Redis hiccup shouldn't fail the login
	}
	a.Cache.Raw().Expire(ctx, sessionKey, a.SessionDuration)

	sess.Values["session_token"] = sessionToken
	return nil
}

var lastLoginMu sync.Mutex

// appendLastLogin adds one "IP - Country - Login Time" line to .lastlogin and trims it to maxRecords
func appendLastLogin(a *appctx.App, lastLoginFile, ip string, loginTime time.Time, maxRecords int) {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	country := getCountryCode(a, ctx, ip)

	lastLoginMu.Lock()
	defer lastLoginMu.Unlock()
	var records []string
	if data, err := tenantfs.ReadFile(lastLoginFile); err == nil {
		records = strings.Split(strings.TrimRight(string(data), "\n"), "\n")
	}
	records = append(records, fmt.Sprintf("IP: %s - Country: %s - Login Time: %s", ip, country, loginTime.Format("2006-01-02 15:04:05")))
	if len(records) > maxRecords {
		records = records[len(records)-maxRecords:]
	}
	if err := tenantfs.WriteFile(lastLoginFile, []byte(strings.Join(records, "\n")+"\n"), 0o644); err != nil {
		log.Printf("LOGIN - failed to write %s: %v", lastLoginFile, err)
	}
}

// getCountryCode looks up the country for an IP via a public geolocation API, cached for 6 minutes to avoid hitting it on every login
func getCountryCode(a *appctx.App, ctx context.Context, ip string) string {
	code, _ := cache.Memoize(ctx, a.Cache, "get_country_code:"+ip, 6*time.Minute, func() (string, error) {
		client := &http.Client{Timeout: 5 * time.Second}
		resp, err := client.Get("https://api.country.is/" + ip)
		if err != nil {
			return "UNKNOWN", nil //nolint:nilerr // request failure shouldn't fail the login; fall back to UNKNOWN
		}
		defer resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			return "UNKNOWN", nil
		}
		var body struct {
			Country string `json:"country"`
		}
		if err := json.NewDecoder(resp.Body).Decode(&body); err != nil || body.Country == "" {
			return "UNKNOWN", nil
		}
		return body.Country, nil
	})
	return code
}

func handleAutologin(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	sess, _ := a.Sessions.Get(r, session.CookieName)
	locale := resolveLocale(a, r, sess)
	t := a.I18n.Translator(locale)
	data := basePageData(a, r, t)

	_ = r.ParseForm()

	adminToken := firstNonEmpty(r.Form.Get("admin_token"), r.URL.Query().Get("admin_token"))
	usernameToLogin := firstNonEmpty(r.Form.Get("username"), r.URL.Query().Get("username"))
	impersonate := firstNonEmpty(r.Form.Get("impersonate"), r.URL.Query().Get("impersonate"))
	adminPort := firstNonEmpty(r.Form.Get("admin_port"), r.URL.Query().Get("admin_port"))
	next := firstNonEmpty(r.Form.Get("next"), r.URL.Query().Get("next"))

	if usernameToLogin == "" || !validAutologinUsername.MatchString(usernameToLogin) {
		data.ErrorMessage = t.Get("Autologin failed: Invalid username.")
		renderLogin(w, http.StatusOK, data)
		return
	}

	tokenPath := fmt.Sprintf("/etc/openpanel/openpanel/core/users/%s/logintoken.txt", usernameToLogin)
	// the broker compares OpenAdmin's token and signs the login, the panel can't read the token once grants are on
	rep, brokerErr := grants.Call(r.Context(), grants.Request{Op: "token", User: usernameToLogin, Secret: adminToken})
	switch {
	case brokerErr == nil:
		if adminToken == "" || rep.Err != "" || rep.Grant == "" {
			data.ErrorMessage = t.Get("Autologin failed: Invalid or expired token.")
			renderLogin(w, http.StatusOK, data)
			return
		}
		r = r.WithContext(grants.With(r.Context(), rep.Grant))
	case grants.Enforced():
		data.ErrorMessage = t.Get("Error reading token from user files.")
		renderLogin(w, http.StatusOK, data)
		return
	default:
		tokenBytes, err := tenantfs.ReadFile(tokenPath)
		if err != nil {
			data.ErrorMessage = t.Get("Error reading token from user files.")
			renderLogin(w, http.StatusOK, data)
			return
		}
		loginToken := strings.TrimSpace(string(tokenBytes))
		if adminToken == "" || !hmac.Equal([]byte(adminToken), []byte(loginToken)) {
			data.ErrorMessage = t.Get("Autologin failed: Invalid or expired token.")
			renderLogin(w, http.StatusOK, data)
			return
		}
	}

	var userID int
	row := a.DB.QueryRowContext(r.Context(), "SELECT id FROM users WHERE username = ?", usernameToLogin)
	if err := row.Scan(&userID); err != nil {
		data.ErrorMessage = t.Get("Autologin failed: User does not exist.")
		renderLogin(w, http.StatusOK, data)
		return
	}

	sess.Values["user_id"] = userID
	if impersonate != "" {
		sess.Values["impersonate"] = impersonate
		sess.Values["admin_port"] = adminPort
	} else {
		delete(sess.Values, "impersonate")
	}

	ip := reqip.ClientIP(r)
	loginUsername := usernameToLogin
	if rest, ok := strings.CutPrefix(loginUsername, "SUSPENDED_"); ok {
		loginUsername = rest
	} else if rest, ok := strings.CutPrefix(loginUsername, "suspended_"); ok {
		loginUsername = rest
	}

	_ = tenantfs.Remove(tokenPath)
	if err := logUserLogin(a, r, sess, userID, loginUsername, ip); err != nil {
		log.Printf("LOGIN - failed to record autologin session: %v", err)
	}
	_ = a.Sessions.Save(r, w, sess)
	_ = logger.RecordUserAction(a.Config, loginUsername, "logged in via admin API", ip)

	if !web.IsLocalPath(next) {
		next = "/dashboard"
	}
	http.Redirect(w, r, next, http.StatusFound)
}

// handleLogout only clears the browser-side session cookie - the server-side Redis record is left to expire on its own TTL instead of being deleted immediately
func handleLogout(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	sess, _ := a.Sessions.Get(r, session.CookieName)

	var username string
	if userID, ok := auth.UserID(r); ok && userID != 0 {
		if data, err := a.InjectData(r.Context(), userID); err == nil {
			username, _ = data["current_username"].(string)
		}
	}
	log.Printf("LOGOUT - /logout opened, terminating session for user: %s", username)
	if username != "" {
		_ = logger.RecordUserAction(a.Config, username, "logged out.", reqip.ClientIP(r))
	}

	// kill the server side record too, otherwise a copied cookie keeps working until the TTL runs out
	if userID, ok := auth.UserID(r); ok && userID != 0 {
		if token := auth.SessionToken(r); token != "" {
			_ = a.Cache.Raw().Del(r.Context(), fmt.Sprintf("session:%d:%s", userID, token)).Err()
		}
	}

	for k := range sess.Values {
		delete(sess.Values, k)
	}
	_ = a.Sessions.Save(r, w, sess)

	http.Redirect(w, r, logoutTarget(a), http.StatusFound)
}

// logoutTarget is where users land after logout, OpenAdmin saves it as logout_url and old configs had logout_redirect
func logoutTarget(a *appctx.App) string {
	for _, key := range []string{"logout_url", "logout_redirect"} {
		if v := strings.TrimSpace(a.Config.Get(key, "")); v != "" {
			return v
		}
	}
	return "/login"
}

var logoutConfirmPage = template.Must(template.New("logout").Parse(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Sign out</title></head>
<body style="font-family:sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0">
<form method="post" action="/logout"><input type="hidden" name="csrf_token" value="{{.}}"><button type="submit" style="padding:.6rem 1.2rem;font-size:1rem;cursor:pointer">Sign out</button></form>
</body></html>`))

// handleLogoutConfirm is the no-JS fallback for GET /logout, the layout JS turns logout links into a POST directly
func handleLogoutConfirm(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	if userID, ok := auth.UserID(r); !ok || userID == 0 {
		http.Redirect(w, r, logoutTarget(a), http.StatusFound)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	_ = logoutConfirmPage.Execute(w, csrf.Token(r))
}

func firstNonEmpty(vals ...string) string {
	for _, v := range vals {
		if v != "" {
			return v
		}
	}
	return ""
}

func renderLogin(w http.ResponseWriter, status int, data loginPageData) {
	if err := loginPage.Render(w, status, data); err != nil {
		log.Printf("LOGIN - template render error: %v", err)
	}
}

// resolveLocale determines the locale for the pre-auth login page: session value first, then Accept-Language/default - no per-account locale file yet since there's no logged-in user
func resolveLocale(a *appctx.App, r *http.Request, sess *sessions.Session) string {
	sessionLocale, _ := sess.Values["locale"].(string)
	return a.I18n.ResolveLocale(r.Context(), sessionLocale, "", r.Header.Get("Accept-Language"))
}
