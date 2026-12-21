// Package ftp implements FTP sub-account list/create/delete/password/path management, backed by the `opencli ftp-*` CLI tools and the FTP container's own /etc/openpanel/ftp/users/ flat-file account list.
package ftp

import (
	"context"
	"encoding/json"
	"net/http"
	"net/url"
	"os/exec"
	"path"
	"regexp"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/flash"
	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/validators"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

const ftpContainerName = "openadmin_ftp"

// Register wires the FTP account routes onto mux, gated behind the "ftp" feature flag
func Register(mux *http.ServeMux, a *appctx.App) {
	requireLogin := func(h http.HandlerFunc) http.Handler {
		return auth.RequireLogin(a, "ftp")(h)
	}

	mux.Handle("GET /ftp", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleFTPAccounts(a, w, r) }))
	mux.Handle("/ftp/connections", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleListFTPConnections(a, w, r) }))
	mux.Handle("/ftp/new", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleAddFTPAccount(a, w, r) }))
	mux.Handle("POST /ftp/delete", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleDeleteFTPAccount(a, w, r) }))
	mux.Handle("POST /ftp/bulk", requireLogin(func(w http.ResponseWriter, r *http.Request) {
		web.ServeBulkDispatch(a, mux, w, r, ftpBulkActions(web.RequestTranslator(a, r)), func(action, value, account string) (*web.BulkCall, web.BulkResult) {
			switch action {
			case "password":
				return web.Call(web.BulkCall{Method: http.MethodPost, Path: "/ftp/password/" + url.PathEscape(account), Form: url.Values{"new_password": {value}}})
			case "path":
				return web.Call(web.BulkCall{Method: http.MethodPost, Path: "/ftp/path/" + url.PathEscape(account), Form: url.Values{"username": {account}, "new_path": {value}}})
			case "quota":
				return web.Call(web.BulkCall{Method: http.MethodPost, Path: "/ftp/quota/" + url.PathEscape(account), Form: url.Values{"quota": {value}}})
			case "quota_remove":
				return web.Call(web.BulkCall{Method: http.MethodPost, Path: "/ftp/quota/" + url.PathEscape(account), Form: url.Values{"quota": {"unlimited"}}})
			case "delete":
				return web.Call(web.BulkCall{Method: http.MethodPost, Path: "/ftp/delete", Form: url.Values{"username": {account}}})
			}
			return web.Skip("Unknown bulk action.")
		})
	}))
	mux.Handle("/ftp/password/{username}", requireLogin(func(w http.ResponseWriter, r *http.Request) {
		handleChangeFTPPassword(a, w, r, r.PathValue("username"))
	}))
	mux.Handle("/ftp/path/{username}", requireLogin(func(w http.ResponseWriter, r *http.Request) {
		handleChangeFTPPath(a, w, r, r.PathValue("username"))
	}))
	mux.Handle("/ftp/quota/{username}", requireLogin(func(w http.ResponseWriter, r *http.Request) {
		handleChangeFTPQuota(a, w, r, r.PathValue("username"))
	}))
	mux.Handle("GET /ftp/configuration/{type}/{account}", requireLogin(func(w http.ResponseWriter, r *http.Request) {
		handleFTPConfiguration(a, w, r, r.PathValue("type"), r.PathValue("account"))
	}))
}

// legalUsernameChars is the set of characters allowed in an FTP username.
const legalUsernameChars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_@."

// isValidUsername reports whether username has exactly one "@", a non-empty local part and domain, and only characters drawn from the legal set
func isValidUsername(username string) bool {
	if username == "" || !strings.Contains(username, "@") {
		return false
	}
	if strings.Count(username, "@") != 1 {
		return false
	}
	local, domain, _ := strings.Cut(username, "@")
	if local == "" || domain == "" {
		return false
	}
	for _, c := range username {
		if !strings.ContainsRune(legalUsernameChars, c) {
			return false
		}
	}
	return true
}

const ftpRoot = "/var/www/html/"

// plain path characters only, opencli puts it into usermod and a sed replacement
var ftpPathRE = regexp.MustCompile(`^/var/www/html/[A-Za-z0-9._/-]*$`)

// cleanFTPPath is the path for opencli, false unless it is plainly inside /var/www/html/
func cleanFTPPath(p string) (string, bool) {
	if !ftpPathRE.MatchString(p) || strings.Contains(p, "..") {
		return "", false
	}
	clean := path.Clean(p)
	if clean == strings.TrimSuffix(ftpRoot, "/") {
		return ftpRoot, true
	}
	if !strings.HasPrefix(clean, ftpRoot) {
		return "", false
	}
	return clean, true
}

// ftpPathInput turns a typed path into a full one, anything not already under the web root is taken as relative to it
func ftpPathInput(p string) string {
	p = strings.TrimSpace(p)
	if p == strings.TrimSuffix(ftpRoot, "/") {
		return ftpRoot
	}
	if strings.HasPrefix(p, ftpRoot) {
		return p
	}
	return ftpRoot + strings.TrimLeft(p, "/")
}

// isFTPContainerRunning reports whether the FTP container is currently running
func isFTPContainerRunning(ctx context.Context, containerName string) bool {
	out, err := exec.CommandContext(ctx, "podman", "ps", "--filter", "name="+containerName, "--format", "{{.Names}}").Output()
	if err != nil {
		return false
	}
	for _, line := range strings.Split(string(out), "\n") {
		if line == containerName {
			return true
		}
	}
	return false
}

func flashAndRedirectToAccounts(a *appctx.App, w http.ResponseWriter, r *http.Request, category, message string) {
	sess, _ := a.Sessions.Get(r, session.CookieName)
	flash.Add(sess, category, message)
	_ = a.Sessions.Save(r, w, sess)
	http.Redirect(w, r, "/ftp", http.StatusFound)
}

func requireFTPRunning(a *appctx.App, w http.ResponseWriter, r *http.Request) bool {
	if isFTPContainerRunning(r.Context(), ftpContainerName) {
		return true
	}
	flashAndRedirectToAccounts(a, w, r, "info", "FTP service is not yet started, please contact Administrator to enable it.")
	return false
}

// Account is one users.list row, QuotaMB 0 means unlimited.
type Account struct {
	Username, Path, UID, GID string
	QuotaMB                  int
	UsedKB                   int64
	HasUsage, OverQuota      bool
}

// loadAccounts parses an FTP users.list file into Account records.
func loadAccounts(usersListFile string) []Account {
	content, err := tenantfs.ReadFile(usersListFile)
	if err != nil {
		return nil
	}

	var accounts []Account
	for _, line := range strings.Split(string(content), "\n") {
		line = strings.TrimRight(line, "\r\n")
		if line == "" {
			continue
		}
		parts := strings.Split(line, "|")
		switch {
		case len(parts) >= 5:
			acc := Account{Username: parts[0], Path: parts[2], UID: parts[3], GID: parts[4]}
			if len(parts) >= 6 {
				acc.QuotaMB = parseQuotaMB(parts[5])
			}
			accounts = append(accounts, acc)
		case len(parts) == 3:
			accounts = append(accounts, Account{Username: parts[0], Path: parts[2]})
		default:
			continue
		}
	}

	usage := loadQuotaUsage(usersListFile)
	for i := range accounts {
		if u, ok := usage[accounts[i].Username]; ok && accounts[i].HasQuota() {
			accounts[i].UsedKB, accounts[i].OverQuota, accounts[i].HasUsage = u.UsedKB, u.Over, true
		}
	}
	return accounts
}

// handleFTPAccounts renders the FTP accounts list page.
func handleFTPAccounts(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	dedicatedIP := "Unknown"
	if ip, ok := appctx.ReadDedicatedIPFromFile(currentUsername); ok {
		dedicatedIP = ip
	}
	serverIP := a.GetCachedIPForUserOrPublicIPv4(r.Context(), currentUsername)

	defaultHost := serverIP
	if dedicatedIP != "Unknown" {
		defaultHost = dedicatedIP
	}
	ftpHost, ftpPort := resolveFTPHostPort(defaultHost)

	userFolder := "/etc/openpanel/ftp/users/" + userContext
	usersListFile := userFolder + "/users.list"
	_ = tenantfs.MkdirAll(userFolder, 0o755)

	accounts := loadAccounts(usersListFile)

	renderFTPAccountsPage(a, w, r, serverIP, dedicatedIP, ftpHost, ftpPort, accounts)
}

// handleListFTPConnections renders the page listing currently active FTP connections for the user
func handleListFTPConnections(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	_, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	// a stopped FTP server (sentinel stops it while no account exists) just has no connections
	if !isFTPContainerRunning(r.Context(), ftpContainerName) {
		flashAndRedirectToAccounts(a, w, r, "info", "No currently active FTP connections")
		return
	}

	out, cmdErr := exec.CommandContext(r.Context(), "opencli", "ftp-connections", currentUsername).Output()
	if cmdErr != nil {
		flashAndRedirectToAccounts(a, w, r, "info", "No currently active FTP connections")
		return
	}

	renderFTPConnectionsPage(a, w, r, string(out))
}

// handleAddFTPAccount handles both the new-FTP-account form page and its submission
func handleAddFTPAccount(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	// no running check: sentinel stops the FTP server while no account exists and ftp-add starts it again for the first one

	userDomains, _ := a.AllDomainsForUser(ctx, userID)

	usersListFile := "/etc/openpanel/ftp/users/" + userContext + "/users.list"

	if r.Method == http.MethodPost {
		_ = r.ParseForm()
		ftpUsername := strings.TrimSpace(r.Form.Get("username"))
		ftpPassword := r.Form.Get("password")
		ftpDomain := strings.TrimSpace(r.Form.Get("domain"))
		ftpPath := strings.TrimSpace(r.Form.Get("path"))
		ftpQuota, quotaOK := normalizeQuota(r.Form.Get("quota"), r.Form.Get("quota_unit"))
		back := newAccountBack(ftpUsername, ftpDomain, ftpPath)

		if ftpUsername == "" {
			web.FlashRedirect(a, w, r, "error", "FTP username not provided.", back)
			return
		}
		if ftpDomain == "" {
			web.FlashRedirect(a, w, r, "error", "FTP domain not provided.", back)
			return
		}
		if !a.CheckDomainBelongsToUser(ctx, userID, ftpDomain) {
			http.Error(w, "You do not own this domain.", http.StatusForbidden)
			return
		}
		if ftpLimitReached(ctx, a, userID, userContext) {
			web.FlashRedirect(a, w, r, "error", ftpLimitMessage, back)
			return
		}
		if ftpPath == "" {
			web.FlashRedirect(a, w, r, "error", "FTP path not provided.", back)
			return
		}
		if ftpPassword == "" {
			web.FlashRedirect(a, w, r, "error", "FTP password not provided.", back)
			return
		}
		if !quotaOK {
			web.FlashRedirect(a, w, r, "error", "Invalid quota, use a whole number of MB or GB.", back)
			return
		}

		cleanPath, pathOK := cleanFTPPath(ftpPathInput(ftpPath))
		if !pathOK {
			web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "The FTP path must start with %(real_path)s", "real_path", ftpRoot), back)
			return
		}
		ftpPath = cleanPath

		threshold := validators.ClampPasswordStrength(a.Config.Get("password_strength", ""), 50)
		if msg := newAccountProblem(ftpUsername, ftpDomain, ftpPassword, threshold, loadAccounts(usersListFile)); msg != "" {
			web.FlashRedirect(a, w, r, "error", web.Tr(a, r, msg, "ftp_username", ftpUsername+"@"+ftpDomain), back)
			return
		}

		ftpUsername = ftpUsername + "@" + ftpDomain
		if !isValidUsername(ftpUsername) {
			web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "Username %(ftp_username)s contains invalid characters, only allowed: BCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_@.", "ftp_username", ftpUsername), back)
			return
		}

		args := []string{"ftp-add", ftpUsername, ftpPassword, ftpPath, currentUsername}
		if ftpQuota != "unlimited" {
			args = append(args, "--quota="+ftpQuota)
		}
		out, cmdErr := exec.CommandContext(ctx, "opencli", args...).CombinedOutput()
		if cmdErr != nil {
			web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "Error creating FTP user %(ftp_username)s: %(output)s", "ftp_username", ftpUsername, "output", string(out)), back)
			return
		}
		if strings.Contains(string(out), "Success: FTP user") {
			_ = logger.RecordUserAction(a.Config, currentUsername, "created FTP account "+ftpUsername, reqip.ClientIP(r))
			_ = a.Cache.Delete(ctx, "count_ftp_accounts:"+userContext)
			http.Redirect(w, r, "/ftp?created="+url.QueryEscape(ftpUsername), http.StatusFound)
			return
		}
		web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "Failed to create FTP account %(ftp_username)s: %(output)s", "ftp_username", ftpUsername, "output", string(out)), back)
		return
	}

	renderNewFTPAccountPage(a, w, r, userDomains, newFTPForm(a, r, currentUsername, userDomains, loadAccounts(usersListFile)))
}

// handleDeleteFTPAccount deletes an FTP account by username.
func handleDeleteFTPAccount(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	_ = r.ParseForm()
	usernameToDelete := r.Form.Get("username")
	if !isValidUsername(usernameToDelete) {
		flashAndRedirectToAccounts(a, w, r, "error", "Invalid FTP username.")
		return
	}

	if !requireFTPRunning(a, w, r) {
		return
	}

	out, _ := exec.CommandContext(r.Context(), "opencli", "ftp-delete", usernameToDelete, currentUsername).CombinedOutput()
	if strings.Contains(string(out), "Success") {
		_ = logger.RecordUserAction(a.Config, currentUsername, "deleted FTP account "+usernameToDelete, reqip.ClientIP(r))
		_ = a.Cache.Delete(r.Context(), "count_ftp_accounts:"+userContext)
		flashAndRedirectToAccounts(a, w, r, "success", web.Tr(a, r, "FTP account %(username_to_delete)s deleted successfully!", "username_to_delete", usernameToDelete))
		return
	}
	flashAndRedirectToAccounts(a, w, r, "error", web.Tr(a, r, "Failed to delete FTP account %(username_to_delete)s. Output: %(output)s", "username_to_delete", usernameToDelete, "output", string(out)))
}

// handleChangeFTPPassword handles both the change-password form page and its submission for one FTP account
func handleChangeFTPPassword(a *appctx.App, w http.ResponseWriter, r *http.Request, username string) {
	if !isValidUsername(username) {
		flashAndRedirectToAccounts(a, w, r, "error", "Invalid FTP username.")
		return
	}

	if !requireFTPRunning(a, w, r) {
		return
	}

	if r.Method == http.MethodPost {
		_ = r.ParseForm()
		newPassword := r.Form.Get("new_password")
		if newPassword == "" {
			flashAndRedirectToAccounts(a, w, r, "error", "Missing new password")
			return
		}
		if !validators.IsPasswordStrongEnough(newPassword, validators.ClampPasswordStrength(a.Config.Get("password_strength", ""), 50)) {
			flashAndRedirectToAccounts(a, w, r, "error", web.Tr(a, r, "Password does not meet the required strength."))
			return
		}
		if validators.IsBreachedPassword(r.Context(), newPassword) {
			flashAndRedirectToAccounts(a, w, r, "error", web.Tr(a, r, "This password has appeared in a data breach, please choose a different one."))
			return
		}

		_, currentUsername, _, err := auth.Injected(a, r)
		if err != nil {
			http.Error(w, "internal error", http.StatusInternalServerError)
			return
		}

		out, cmdErr := exec.CommandContext(r.Context(), "opencli", "ftp-password", username, newPassword, currentUsername).CombinedOutput()
		if cmdErr != nil {
			flashAndRedirectToAccounts(a, w, r, "error", web.Tr(a, r, "Error changing FTP password: %(output)s", "output", string(out)))
			return
		}
		if strings.Contains(string(out), "Success: FTP user") {
			_ = logger.RecordUserAction(a.Config, currentUsername, "changed password for FTP account "+username, reqip.ClientIP(r))
			flashAndRedirectToAccounts(a, w, r, "success", web.Tr(a, r, "FTP password changed successfully for user %(username)s", "username", username))
		} else {
			flashAndRedirectToAccounts(a, w, r, "error", web.Tr(a, r, "Failed to change FTP password: %(output)s", "output", string(out)))
		}
		return
	}

	renderFTPPasswordPage(a, w, r, username)
}

// handleChangeFTPPath handles both the change-path form page and its submission for one FTP account
func handleChangeFTPPath(a *appctx.App, w http.ResponseWriter, r *http.Request, username string) {
	_, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	if !requireFTPRunning(a, w, r) {
		return
	}

	if r.Method == http.MethodPost {
		_ = r.ParseForm()
		usernameToModify := r.Form.Get("username")
		newPath := r.Form.Get("new_path")
		if !isValidUsername(usernameToModify) {
			flashAndRedirectToAccounts(a, w, r, "error", "Invalid FTP username.")
			return
		}
		cleanPath, pathOK := cleanFTPPath(ftpPathInput(newPath))
		if !pathOK {
			flashAndRedirectToAccounts(a, w, r, "error", web.Tr(a, r, "The FTP path must start with %(real_path)s", "real_path", ftpRoot))
			return
		}
		newPath = cleanPath

		out, cmdErr := exec.CommandContext(r.Context(), "opencli", "ftp-path", usernameToModify, newPath, currentUsername).CombinedOutput()
		if cmdErr != nil {
			flashAndRedirectToAccounts(a, w, r, "error", web.Tr(a, r, "Error changing FTP path for user %(username_to_modify)s: %(output)s", "username_to_modify", usernameToModify, "output", string(out)))
			return
		}
		if strings.Contains(string(out), "Success: FTP path for user") {
			_ = logger.RecordUserAction(a.Config, currentUsername, "changed path for FTP account "+usernameToModify, reqip.ClientIP(r))
			flashAndRedirectToAccounts(a, w, r, "success", web.Tr(a, r, "FTP path changed successfully for user %(username_to_modify)s", "username_to_modify", usernameToModify))
		} else {
			flashAndRedirectToAccounts(a, w, r, "error", web.Tr(a, r, "Failed to change FTP path for user %(username_to_modify)s: %(output)s", "username_to_modify", usernameToModify, "output", string(out)))
		}
		return
	}

	renderFTPPathPage(a, w, r, username)
}

// handleFTPConfiguration generates a Cyberduck/FileZilla bookmark file for one account and streams it back as a download
func handleFTPConfiguration(a *appctx.App, w http.ResponseWriter, r *http.Request, clientType, account string) {
	if clientType != "cyberduck" && clientType != "filezilla" {
		flashAndRedirectToAccounts(a, w, r, "danger", "Invalid configuration type, please use cyberduck or filezilla only!")
		return
	}

	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	usersListFile := "/etc/openpanel/ftp/users/" + userContext + "/users.list"
	content, readErr := tenantfs.ReadFile(usersListFile)
	if readErr != nil {
		flashAndRedirectToAccounts(a, w, r, "danger", "User has no FTP accounts.")
		return
	}

	var accountData *Account
	for _, line := range strings.Split(string(content), "\n") {
		line = strings.TrimRight(line, "\r\n")
		if line == "" {
			continue
		}
		parts := strings.Split(line, "|")
		if len(parts) >= 3 && parts[0] == account {
			accountData = &Account{Username: parts[0], Path: parts[2]}
			break
		}
	}
	if accountData == nil {
		flashAndRedirectToAccounts(a, w, r, "danger", "FTP account not found.")
		return
	}

	defaultHost := a.GetCachedIPForUserOrPublicIPv4(r.Context(), currentUsername)
	dedicatedIPPath := "/etc/openpanel/openpanel/core/users/" + currentUsername + "/ip.json"
	if data, err := tenantfs.ReadFile(dedicatedIPPath); err == nil {
		var parsed struct {
			IP string `json:"ip"`
		}
		if json.Unmarshal(data, &parsed) == nil && parsed.IP != "" {
			defaultHost = parsed.IP
		}
	}
	host, port := resolveFTPHostPort(defaultHost)

	var content2, filename, mimeType string
	switch clientType {
	case "cyberduck":
		filename = account + "_cyberduck.ftpbookmark"
		mimeType = "application/xml"
		content2 = ftpClientConfig("cyberduck", host, port, accountData.Username, accountData.Path)
	case "filezilla":
		filename = account + "_filezilla.xml"
		mimeType = "application/xml"
		content2 = ftpClientConfig("filezilla", host, port, accountData.Username, accountData.Path)
	}

	_ = logger.RecordUserAction(a.Config, currentUsername, "downloaded "+clientType+" configuration for FTP account "+account, reqip.ClientIP(r))

	w.Header().Set("Content-Type", mimeType)
	w.Header().Set("Content-Disposition", "attachment; filename=\""+filename+"\"")
	w.Header().Set("Last-Modified", time.Now().UTC().Format(http.TimeFormat))
	_, _ = w.Write([]byte(content2))
}

// domainOption is one ftp_new.html <select> entry.
type domainOption struct {
	DomainURL, Docroot string
}

func domainOptions(list []appctx.Domain) []domainOption {
	opts := make([]domainOption, len(list))
	for i, d := range list {
		opts[i] = domainOption{DomainURL: d.DomainURL, Docroot: d.Docroot}
	}
	return opts
}

func ftpBulkActions(t i18n.Translator) []web.BulkAction {
	return []web.BulkAction{
		{Key: "password", Label: t.Get("Change password"), Confirm: t.Get("Set this password for the selected FTP accounts:"), Input: &web.BulkInput{Type: "password", Placeholder: t.Get("New password")}},
		{Key: "path", Label: t.Get("Change path"), Confirm: t.Get("New home folder for the selected FTP accounts:"), Input: &web.BulkInput{Type: "text", Default: "/var/www/html/", Placeholder: "/var/www/html/"}},
		{Key: "quota", Label: t.Get("Change quota"), Confirm: t.Get("Disk quota for the selected FTP accounts, e.g. 500M or 2G:"), Input: &web.BulkInput{Type: "text", Placeholder: "500M"}},
		{Key: "quota_remove", Label: t.Get("Remove quota"), Confirm: t.Get("Remove the disk quota from the selected FTP accounts?")},
		{Key: "delete", Label: t.Get("Delete"), Confirm: t.Get("Delete the selected FTP accounts? Their files are kept."), Danger: true},
	}
}
