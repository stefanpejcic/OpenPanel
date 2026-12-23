package account

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/json"
	"log"
	"math/big"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/core/handover"
	"gist.github.com/stefanpejcic/openpanel/internal/core/mcptokens"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/sysinfo"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

var notifyConfigFilePath = "/etc/openpanel/openpanel/conf/openpanel.config"

// userEmail is a notification for the panel user, OpenAdmin shows Details as a table with bold values and Tips under it
type userEmail struct {
	Subject, Text, Tips string
	Details             []emailDetail
}

type emailDetail struct {
	Label string `json:"label"`
	Value string `json:"value"`
	URL   string `json:"url,omitempty"`
	Flag  string `json:"flag,omitempty"`
}

// securityEmail adds when, where and from what browser, so the user can tell if it was them
func securityEmail(a *appctx.App, r *http.Request, subject, text, ifNotYou string) userEmail {
	ip := reqip.ClientIP(r)
	country := getCountryCode(a, r.Context(), ip)
	// OpenAdmin shows the panel's /static/flags/<code>.png next to a 2 letter country code
	flag := ""
	if len(country) == 2 {
		flag = strings.ToLower(country)
	}
	return userEmail{Subject: subject, Text: text, Tips: ifNotYou, Details: []emailDetail{
		{Label: "Time", Value: time.Now().Format("2006-01-02 15:04:05 MST")},
		{Label: "IP address", Value: ip},
		{Label: "Country", Value: country, Flag: flag},
		{Label: "Browser", Value: browserFromUserAgent(r.UserAgent())},
	}}
}

// passkeyEmail is sent when a passkey is added or removed, removed also lists how many are left
func passkeyEmail(a *appctx.App, r *http.Request, username, name string, added bool) userEmail {
	if added {
		return securityEmail(a, r, "New passkey added to account "+username,
			"A passkey named \""+name+"\" was added. It can be used to log in without a password.",
			"If you didn't add it, delete it from Account > Passkeys and change your password right away.")
	}
	return securityEmail(a, r, "Passkey removed from account "+username,
		"The passkey named \""+name+"\" was removed and can't be used to log in anymore.",
		"If you didn't remove it, log in, check your passkeys on Account > Passkeys and change your password right away.")
}

// mcpTokenEmail is sent when an AI Assistant (MCP) token is created or revoked, a token gives the same access as logging in
func mcpTokenEmail(a *appctx.App, r *http.Request, username, name, scope string, created bool) userEmail {
	if created {
		return securityEmail(a, r, "New API token created for account "+username,
			"An AI Assistant (MCP) token named \""+name+"\" was created"+scope+". Anyone who has it can manage account "+username+" through the AI Assistant.",
			"If you didn't create it, revoke it right away on Account > AI Assistant (MCP) and change your password.")
	}
	return securityEmail(a, r, "API token revoked for account "+username,
		"The AI Assistant (MCP) token named \""+name+"\" was revoked and can't be used anymore.",
		"If you didn't revoke it, log in, check your tokens on Account > AI Assistant (MCP) and change your password right away.")
}

// tokenScope describes a new token's access for the email, like " with read-only access that expires in 30 days"
func tokenScope(scope mcptokens.Scope, userFeatures []string, expiresInDays int) string {
	text := " with full access"
	switch scope.Mode {
	case mcptokens.ModeReadOnly:
		text = " with read-only access"
	case mcptokens.ModeModify:
		text = " with access to make changes but not delete"
	}
	switch featuresSummary(scope, userFeatures) {
	case "":
	case "all":
		text += ", for all your current features,"
	case "default":
		text += ", for all your current features except account, 2FA, passkeys and phpMyAdmin,"
	default:
		text += ", limited to " + strings.Join(featureLabelList(scope.Features), "; ") + ","
	}
	if expiresInDays > 0 {
		return text + " that expires in " + strconv.Itoa(expiresInDays) + " days"
	}
	return text + " that never expires"
}

// featureLabelList turns feature names into the group names people see on the token page
func featureLabelList(features []string) []string {
	labels := mcpFeatureLabels()
	out := make([]string, 0, len(features))
	for _, f := range features {
		if l := labels[f]; l != "" {
			out = append(out, l)
		} else {
			out = append(out, f)
		}
	}
	return out
}

// featuresSummary is "all" or "default" when the list is one of the two presets, "list" for a hand-picked one and "" for no list
func featuresSummary(scope mcptokens.Scope, userFeatures []string) string {
	if scope.AllFeatures {
		return ""
	}
	if sameFeatures(scope.Features, mcptokens.FreezableFeatures(userFeatures)) {
		return "all"
	}
	if sameFeatures(scope.Features, mcptokens.DefaultFeatures(userFeatures)) {
		return "default"
	}
	return "list"
}

func sameFeatures(a, b []string) bool {
	a, b = mcptokens.CleanFeatures(a), mcptokens.CleanFeatures(b)
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return false
		}
	}
	return true
}

// tokenScopeNote is the short form for the activity log, like ", no deletes, features: dns, domains"
func tokenScopeNote(scope mcptokens.Scope, userFeatures []string) string {
	note := ""
	switch scope.Mode {
	case mcptokens.ModeReadOnly:
		note = ", read-only"
	case mcptokens.ModeModify:
		note = ", no deletes"
	}
	switch featuresSummary(scope, userFeatures) {
	case "all":
		note += ", all features"
	case "default":
		note += ", all features except account, 2FA, passkeys and phpMyAdmin"
	case "list":
		note += ", features: " + strings.Join(scope.Features, " ")
	}
	return note
}

// rowName reads a passkey or token name before it's deleted, so the email can say which one it was
func rowName(ctx context.Context, a *appctx.App, query string, id, userID int) string {
	var name sql.NullString
	_ = a.DB.QueryRowContext(ctx, query, id, userID).Scan(&name)
	if name.String == "" {
		return "#" + strconv.Itoa(id)
	}
	return name.String
}

// notificationsFilePath is the one key=value-per-line preferences file per user.
func notificationsFilePath(username string) string {
	return "/etc/openpanel/openpanel/core/users/" + username + "/notifications.yaml"
}

// parseNotificationsFile is a simple "k=v" line parser, distinct from notifications.go's own parser (which also skips "#" comment lines)
func parseNotificationsFile(content string) map[string]string {
	prefs := make(map[string]string)
	for _, line := range strings.Split(content, "\n") {
		line = strings.TrimSpace(line)
		k, v, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		prefs[strings.TrimSpace(k)] = strings.TrimSpace(v)
	}
	return prefs
}

// notificationDefault is used for keys the file doesn't have, username changes aren't on the page so they stay on
func notificationDefault(key string) int {
	for _, d := range notificationDefs {
		if d.Key == key {
			return int(d.Default[0] - '0')
		}
	}
	if key == "notify_username_change" {
		return 1
	}
	return 0
}

// getNotificationPreference reads one key from a user's notifications.yaml-shaped preferences file, cached for 5 minutes
func getNotificationPreference(ctx context.Context, a *appctx.App, username, key string) int {
	cacheKey := "get_from_file_value:" + username + ":" + key
	v, _ := cache.Memoize(ctx, a.Cache, cacheKey, 300*time.Second, func() (int, error) {
		content, err := tenantfs.ReadFile(notificationsFilePath(username))
		if err != nil {
			return notificationDefault(key), nil
		}
		prefs := parseNotificationsFile(string(content))
		if raw, ok := prefs[key]; ok {
			if n, convErr := strconv.Atoi(raw); convErr == nil {
				return n, nil
			}
		}
		return notificationDefault(key), nil
	})
	return v
}

// loginIPIsKnown reports whether ip is already in the user's .lastlogin history, call it before the new login is appended
func loginIPIsKnown(username, ip string) bool {
	data, err := tenantfs.ReadFile("/etc/openpanel/openpanel/core/users/" + username + "/.lastlogin")
	if err != nil || ip == "" {
		return false
	}
	for _, line := range strings.Split(string(data), "\n") {
		if strings.HasPrefix(line, "IP: "+ip+" -") {
			return true
		}
	}
	return false
}

// notifyLogin sends the login email, for an IP seen before only when notify_account_login_for_known_netblock is on
func notifyLogin(a *appctx.App, ctx context.Context, userID int, username string, message userEmail, knownIP bool) {
	if knownIP && getNotificationPreference(ctx, a, username, "notify_account_login_for_known_netblock") != 1 {
		return
	}
	checkIfUserShouldBeNotified(a, ctx, userID, username, "notify_account_login", message)
}

// checkIfUserShouldBeNotified fires an async notification email if "notifications" is enabled and the user opted into key (or key is the always-on "notify_always"). username is passed by the caller rather than re-derived, since some callers (like the username-change flow) already know a value that may not match InjectData's cached current_username yet.
func checkIfUserShouldBeNotified(a *appctx.App, ctx context.Context, userID int, username, key string, message userEmail) {
	data, err := a.InjectData(ctx, userID)
	if err != nil {
		return
	}

	userAllowedSlice, _ := data["user_allowed"].([]string)
	userAllowed := make(map[string]bool, len(userAllowedSlice))
	for _, m := range userAllowedSlice {
		userAllowed[m] = true
	}
	if !userAllowed["notifications"] {
		return
	}

	email, _ := data["current_email"].(string)

	fire := func() {
		handover.Go(func() { notifyUserOfChange(a, username, message, email) })
	}

	if key == "notify_always" {
		fire()
		return
	}
	if getNotificationPreference(ctx, a, username, key) == 1 {
		fire()
	}
}

// generateRandomTokenOnce rewrites the *existing* mail_security_token= line in openpanel.config in place - a no-op if that line isn't already there, never appends a missing key
func generateRandomTokenOnce() string {
	const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
	// this token authenticates us to OpenAdmin's /send_email, so crypto/rand
	b := make([]byte, 64)
	max := big.NewInt(int64(len(alphabet)))
	for i := range b {
		n, err := rand.Int(rand.Reader, max)
		if err != nil {
			return ""
		}
		b[i] = alphabet[n.Int64()]
	}
	token := string(b)

	content, err := tenantfs.ReadFile(notifyConfigFilePath)
	if err != nil {
		return token
	}

	lines := strings.Split(string(content), "\n")
	newValue := "mail_security_token=" + token
	changed := false
	for i, line := range lines {
		if strings.HasPrefix(line, "mail_security_token=") {
			lines[i] = newValue
			changed = true
		}
	}
	if changed {
		_ = tenantfs.WriteFile(notifyConfigFilePath, []byte(strings.Join(lines, "\n")), 0o644)
	}
	return token
}

// mailToken is the token OpenAdmin checks on /send_email: the one in openpanel.config, opencli changes it and the panel can only read the file
func mailToken() string {
	content, _ := tenantfs.ReadFile(notifyConfigFilePath)
	for _, line := range strings.Split(string(content), "\n") {
		if v, ok := strings.CutPrefix(line, "mail_security_token="); ok && len(strings.TrimSpace(v)) >= 32 {
			return strings.TrimSpace(v)
		}
	}
	return generateRandomTokenOnce()
}

// notifyUserOfChange looks up the recipient email if not already known, then POSTs to the local "openadmin" service's /send_email; meant to be called via `go notifyUserOfChange(...)`
func notifyUserOfChange(a *appctx.App, username string, message userEmail, currentEmail string) {
	ctx := context.Background()

	if currentEmail == "" {
		var email sql.NullString
		row := a.DB.QueryRowContext(ctx, "SELECT email FROM users WHERE username = ?", username)
		if err := row.Scan(&email); err == nil {
			currentEmail = email.String
		}
	}

	adminPort := sysinfo.GetOpenAdminPort()
	forceDomain := sysinfo.GetOpenPanelDomain(ctx, a.Cache)
	useHTTPS := forceDomain != "" && sysinfo.HasSSL(ctx, a.Cache, forceDomain)

	protocol, domain := "http", sysinfo.FetchPublicIP(ctx, a.Cache)
	if useHTTPS {
		protocol, domain = "https", forceDomain
	}

	targetURL := protocol + "://" + domain + ":" + adminPort + "/send_email"
	details, _ := json.Marshal(message.Details)
	form := url.Values{
		"recipient": {currentEmail},
		"subject":   {message.Subject},
		"body":      {message.Text},
		"type":      {"user"},
		"details":   {string(details)},
		"tips":      {message.Tips},
	}

	client := &http.Client{Timeout: 20 * time.Second}
	var resp *http.Response
	var err error
	// opencli may change the token between our read and the check, so a refused one is read again once
	for range 2 {
		form.Set("transient", mailToken())
		if resp, err = client.PostForm(targetURL, form); err != nil || resp.StatusCode != http.StatusUnauthorized {
			break
		}
		resp.Body.Close()
	}
	if err != nil {
		log.Printf("NOTIFICATIONS - Error sending notification to %s: %v", targetURL, err)
		return
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusOK {
		log.Printf("NOTIFICATIONS - Notification email sent successfully to user: %s", username)
	} else {
		log.Printf("NOTIFICATIONS - Failed to send notification. Status code: %d", resp.StatusCode)
	}
}
