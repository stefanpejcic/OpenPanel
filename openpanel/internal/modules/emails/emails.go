// Package emails handles email account CRUD, quota management, aliases, catch-all addresses, SPF/DKIM/DMARC deliverability checks, CSV/XLSX export/import, Sieve filters, and webmail single-sign-on
package emails

import (
	"context"
	cryptorand "crypto/rand"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/core/flash"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
	"gist.github.com/stefanpejcic/openpanel/internal/core/sysinfo"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/validators"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// emailRegex mirrors EMAIL_REGEX.
var emailRegex = regexp.MustCompile(`^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$`)

func isValidEmail(s string) bool {
	if !emailRegex.MatchString(s) {
		return false
	}
	// the regex allows "." or ".." as local part, which resolveSievePath turns into a path outside the mailbox, refuse leading, trailing and double dots
	local, _, _ := strings.Cut(s, "@")
	if strings.HasPrefix(local, ".") || strings.HasSuffix(local, ".") || strings.Contains(local, "..") {
		return false
	}
	return true
}

// baseMailPath is read once from admin.ini at package init.
var baseMailPath = readEmailStorageLocation()

const adminIniPath = "/etc/openpanel/openadmin/config/admin.ini"

// readEmailStorageLocation reads admin.ini's [EMAIL] email_storage_location value (default "/var/mail") - a minimal single-purpose INI reader since this is the only place that needs admin.ini's [EMAIL] section
func readEmailStorageLocation() string {
	const fallback = "/var/mail"
	data, err := tenantfs.ReadFile(adminIniPath)
	if err != nil {
		return fallback
	}
	section := ""
	for _, line := range strings.Split(string(data), "\n") {
		line = strings.TrimSpace(line)
		if line == "" || strings.HasPrefix(line, "#") || strings.HasPrefix(line, ";") {
			continue
		}
		if strings.HasPrefix(line, "[") && strings.HasSuffix(line, "]") {
			section = strings.TrimSpace(line[1 : len(line)-1])
			continue
		}
		if section != "EMAIL" {
			continue
		}
		idx := strings.Index(line, "=")
		if idx == -1 {
			continue
		}
		key := strings.TrimSpace(line[:idx])
		if key == "email_storage_location" {
			return strings.TrimSpace(line[idx+1:])
		}
	}
	return fallback
}

// randomURLToken mirrors secrets.token_urlsafe(nBytes).
func randomURLToken(nBytes int) string {
	b := make([]byte, nBytes)
	_, _ = cryptorand.Read(b)
	return base64.RawURLEncoding.EncodeToString(b)
}

// email list cache

// listLocks keeps one refresh of an account's email or alias list at a time: of two at once the older one could finish last and
// put the old list back, and a page read during a refresh could cache it for an hour
var listLocks sync.Map

func listLock(key string) *sync.RWMutex {
	mu, _ := listLocks.LoadOrStore(key, &sync.RWMutex{})
	return mu.(*sync.RWMutex)
}

// staleLists has the lists whose last refresh failed, their file on disk is older than the last change
var staleLists sync.Map

func markList(key string, err error) error {
	if err == nil {
		staleLists.Delete(key)
		return nil
	}
	staleLists.Store(key, true)
	log.Printf("EMAIL - could not refresh the %s list: %v", key, err)
	return err
}

// mailList reads the mail server's email or alias list, tried again since a reload or restart of the mail server can fail it
func mailList(ctx context.Context, kind string) (out []byte, err error) {
	ctx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	for i := range 3 {
		if i > 0 {
			select {
			case <-ctx.Done():
				return nil, err
			case <-time.After(mailListRetry):
			}
		}
		if out, err = exec.CommandContext(ctx, "opencli", "email-setup", kind, "list").Output(); err == nil {
			return out, nil
		}
	}
	return nil, err
}

var mailListRetry = 500 * time.Millisecond

func emailsCacheKey(username string) string { return "email_list:" + username }

func cachedEmailsFile(username string) string {
	return "/etc/openpanel/openpanel/core/users/" + username + "/emails.yml"
}

// readEmailsFile mirrors _read_emails_file(): lines starting with '*' whose domain (the part after '@' up to the next space) is in userDomains
func readEmailsFile(username string, userDomains map[string]bool) []string {
	data, err := tenantfs.ReadFile(cachedEmailsFile(username))
	if err != nil {
		return nil
	}
	var out []string
	for _, line := range strings.Split(string(data), "\n") {
		if !strings.HasPrefix(line, "*") {
			continue
		}
		atIdx := strings.Index(line, "@")
		if atIdx == -1 {
			continue
		}
		rest := line[atIdx+1:]
		domain := rest
		if sp := strings.Index(rest, " "); sp != -1 {
			domain = rest[:sp]
		}
		if userDomains[domain] {
			out = append(out, line)
		}
	}
	return out
}

// GetEmailList mirrors get_email_list(), cached 1h.
func GetEmailList(ctx context.Context, a *appctx.App, userID int, username string, userDomains map[string]bool) []string {
	mu := listLock("email:" + username)
	mu.RLock()
	defer mu.RUnlock()
	result, err := cache.Memoize(ctx, a.Cache, emailsCacheKey(username), time.Hour, func() ([]string, error) {
		path := cachedEmailsFile(username)
		info, statErr := tenantfs.Stat(path)
		_, stale := staleLists.Load("email:" + username)
		if statErr != nil || info.Size() == 0 || stale {
			if err := refreshEmails(ctx, a, userID, username); err != nil {
				return nil, err
			}
		}
		return readEmailsFile(username, userDomains), nil
	})
	if err != nil {
		// not cached, the next page load tries again
		result = readEmailsFile(username, userDomains)
	}
	return result
}

func domainSet(domains []appctx.Domain) map[string]bool {
	set := make(map[string]bool, len(domains))
	for _, d := range domains {
		set[d.DomainURL] = true
	}
	return set
}

// GetEmailCount mirrors get_email_count().
func GetEmailCount(ctx context.Context, a *appctx.App, userID int, username string, userDomains map[string]bool) int {
	return len(GetEmailList(ctx, a, userID, username, userDomains))
}

// InvalidateEmailCache mirrors invalidate_email_cache().
func InvalidateEmailCache(ctx context.Context, a *appctx.App, userID int, username string) {
	// the browser may leave the page meanwhile, a canceled refresh would leave the old list cached
	ctx = context.WithoutCancel(ctx)
	mu := listLock("email:" + username)
	mu.Lock()
	defer mu.Unlock()
	_ = refreshEmails(ctx, a, userID, username)
	// drop the cache only after the file is rewritten, otherwise a request in between caches the old list for an hour
	_ = a.Cache.Delete(ctx, emailsCacheKey(username))
	_ = a.Cache.Delete(ctx, mailboxesCacheKey(username))
}

// refreshEmails is refreshAliases for the email list
func refreshEmails(ctx context.Context, a *appctx.App, userID int, username string) error {
	domains, err := a.AllDomainsForUser(ctx, userID)
	if err == nil {
		err = ImportUserEmails(ctx, username, domainSet(domains))
	}
	return markList("email:"+username, err)
}

// ImportUserEmails mirrors import_user_emails(): (re)writes the per-user on-disk email cache file from `opencli email-setup email list`
func ImportUserEmails(ctx context.Context, currentUsername string, userDomains map[string]bool) error {
	path := cachedEmailsFile(currentUsername)
	out, err := mailList(ctx, "email")
	if err != nil {
		return err
	}

	var filtered []string
	for _, line := range strings.Split(string(out), "\n") {
		if !strings.HasPrefix(line, "*") {
			continue
		}
		fields := strings.Fields(line)
		if len(fields) < 2 {
			continue
		}
		atIdx := strings.Index(fields[1], "@")
		if atIdx == -1 {
			continue
		}
		domain := fields[1][atIdx+1:]
		if userDomains[domain] {
			filtered = append(filtered, line)
		}
	}

	_ = tenantfs.MkdirAll(strings.TrimSuffix(path, "/emails.yml"), 0o755)
	return tenantfs.WriteFile(path, []byte(strings.Join(filtered, "\n")+"\n"), 0o644)
}

// quota helpers

var quotaUnitMultipliers = map[byte]float64{'B': 1, 'K': 1024, 'M': 1024 * 1024, 'G': 1024 * 1024 * 1024, 'T': 1024 * 1024 * 1024 * 1024}

// quotaToBytes mirrors quota_to_bytes().
func quotaToBytes(value string) (float64, error) {
	value = strings.ToUpper(strings.TrimSpace(value))
	if value == "" {
		return 0, fmt.Errorf("invalid quota unit")
	}
	unit := value[len(value)-1]
	mult, ok := quotaUnitMultipliers[unit]
	if !ok {
		return 0, fmt.Errorf("invalid quota unit")
	}
	num, err := strconv.ParseFloat(value[:len(value)-1], 64)
	if err != nil {
		return 0, err
	}
	return num * mult, nil
}

// emailQuotaFor works out the quota to apply, "" means unlimited, ok=false means an invalid format
func emailQuotaFor(gb, format, maxEmailQuota string, maxEmailQuotaNumeric float64, allocatedUnit string) (string, bool) {
	planMax := fmt.Sprintf("%s%s", trimFloat(maxEmailQuotaNumeric), allocatedUnit)
	if gb == "0" {
		// 0 means unlimited, which a plan with a quota limit doesn't allow
		if maxEmailQuota != "0" {
			return planMax, true
		}
		return "", true
	}

	validFormats := map[string]bool{"B": true, "k": true, "M": true, "G": true, "T": true}
	if !validFormats[format] {
		return "", false
	}

	requestedQuota := gb + format

	if maxEmailQuota != "0" {
		reqBytes, reqErr := quotaToBytes(requestedQuota)
		maxBytes, maxErr := quotaToBytes(maxEmailQuota)
		if reqErr != nil || maxErr != nil || reqBytes > maxBytes {
			requestedQuota = planMax
		}
	}
	return requestedQuota, true
}

// emailSetQuota returns (message, ok); ok=false with an empty message means "invalid quota format"
func emailSetQuota(email, gb, format, maxEmailQuota string, maxEmailQuotaNumeric float64, allocatedUnit string) (string, bool) {
	quota, ok := emailQuotaFor(gb, format, maxEmailQuota, maxEmailQuotaNumeric, allocatedUnit)
	if !ok {
		return "", false
	}
	if quota == "" {
		_ = exec.Command("opencli", "email-setup", "quota", "del", email).Run()
		return "deleted quota", true
	}
	_ = exec.Command("opencli", "email-setup", "quota", "set", email, quota).Run()
	return "set quota to " + quota, true
}

// trimFloat formats a float without a trailing ".0" when it's a whole number - the max quota value is often a whole number in practice
func trimFloat(f float64) string {
	if f == float64(int64(f)) {
		return strconv.FormatInt(int64(f), 10)
	}
	return strconv.FormatFloat(f, 'g', -1, 64)
}

var maxQuotaRE = regexp.MustCompile(`(?i)^([\d.]+)([BKMGTP])`)

// parseMaxQuota mirrors _parse_max_quota().
func parseMaxQuota(maxEmailQuota string) (float64, string) {
	if maxEmailQuota == "0" {
		return 0, "T"
	}
	if m := maxQuotaRE.FindStringSubmatch(maxEmailQuota); m != nil {
		n, _ := strconv.ParseFloat(m[1], 64)
		return n, strings.ToUpper(m[2])
	}
	n, _ := strconv.ParseFloat(maxEmailQuota, 64)
	return n, "G"
}

// getDedicatedOrSharedIP mirrors _get_dedicated_or_shared_ip(): a standalone, uncached IP lookup distinct from appctx.GetCachedIPForUserOrPublicIPv4 (its own fresh curl call, not the shared 1h-cached fallback chain)
func getDedicatedOrSharedIP(ctx context.Context, currentUsername string) string {
	if ip, ok := appctx.ReadDedicatedIPFromFile(currentUsername); ok {
		return ip
	}
	publicIPCache.mu.Lock()
	defer publicIPCache.mu.Unlock()
	if publicIPCache.ip != "" && time.Since(publicIPCache.at) < publicIPTTL {
		return publicIPCache.ip
	}
	out, err := exec.CommandContext(ctx, "curl", "-4", "https://ip.openpanel.com").Output()
	if err != nil {
		return "mail.example.com"
	}
	ipStr := strings.TrimSpace(string(out))
	if ipStr == "" {
		return "mail.example.com"
	}
	publicIPCache.ip, publicIPCache.at = ipStr, time.Now()
	return ipStr
}

// the shared public ip was fetched with curl on every email page load, it practically never changes
const publicIPTTL = 10 * time.Minute

var publicIPCache struct {
	mu sync.Mutex
	ip string
	at time.Time
}

// NEW EMAIL

var quotaNumberRE = regexp.MustCompile(`^\d+(\.\d+)?$`)

// planMaxQuotaBytes turns the plan's max_email_quota into bytes, 0 means no cap
func planMaxQuotaBytes(maxEmailQuota string) float64 {
	if maxEmailQuota == "0" || maxEmailQuota == "" {
		return 0
	}
	n, unit := parseMaxQuota(maxEmailQuota)
	if unit == "P" {
		return n * quotaUnitMultipliers['T'] * 1024
	}
	return n * quotaUnitMultipliers[unit[0]]
}

// newEmailQuotaError checks the quota picked on the create form before the mailbox is made, "" means fine
func newEmailQuotaError(gb, format string, maxBytes float64) string {
	if gb == "" {
		return ""
	}
	if !quotaNumberRE.MatchString(gb) {
		return "Enter a number."
	}
	n, _ := strconv.ParseFloat(gb, 64)
	if n == 0 {
		if maxBytes > 0 {
			return "0 means unlimited, which your plan doesn't allow. Pick a size up to %(max)s."
		}
		return ""
	}
	if format != "B" && format != "k" && format != "M" && format != "G" && format != "T" {
		return "ERROR: Invalid quota format. e.g. (B (byte), k (kibibyte), M (mebibyte), G (gibibyte) or T (tebibyte))"
	}
	if maxBytes > 0 && n*quotaUnitMultipliers[strings.ToUpper(format)[0]] > maxBytes {
		return "Your plan allows up to %(max)s per mailbox."
	}
	return ""
}

// newEmailFieldError checks username and password the same way the create form does, "" means fine
func newEmailFieldError(username, password string, threshold int) string {
	switch {
	case len(username) > 60:
		return "Username can be at most 60 characters."
	case !validators.IsValidEmailUsername(username):
		return "Username can only contain letters, numbers, and . _ % + - (no @)."
	case len(password) < 8 || len(password) > 30:
		return "Password must be between 8 and 30 characters."
	case !validators.IsPasswordStrongEnough(password, threshold):
		return "Password does not meet the required strength."
	case validators.IsBreachedPassword(context.Background(), password):
		return "This password has appeared in a data breach, please choose a different one."
	}
	return ""
}

// addFailureReason picks what to show when opencli email add fails, some errors (no license, no mailserver) only go to stdout
func addFailureReason(stderr, stdout string) string {
	if s := strings.TrimSpace(stderr); s != "" {
		return s
	}
	for _, line := range strings.Split(stdout, "\n") {
		if line = strings.TrimSpace(line); line != "" {
			return strings.TrimPrefix(line, "Error: ")
		}
	}
	return "command failed"
}

func addressTaken(lines []string, email string) bool {
	for _, addr := range addressesOf(lines) {
		if strings.EqualFold(addr, email) {
			return true
		}
	}
	return false
}

// mailConnectHost is the server name and TLS mode mail apps get, same as the Connect Devices page, falling back to the server IP when no panel domain is set
func mailConnectHost(ctx context.Context, a *appctx.App, username string) (string, bool) {
	c := currentMailConnection(ctx, a, username)
	return c.Host, c.SSL
}

// docker-mailserver colors its errors even without a terminal
var emailAnsiRE = regexp.MustCompile(`\x1b\[[0-9;]*m`)

// emailAddFailure reads the result of `opencli email-setup email add`: a non-zero exit always failed, and so does stdout without one since success prints nothing, except the known harmless quota messages
func emailAddFailure(cmdErr error, stdout, stderr string) (string, bool) {
	stdout, stderr = strings.TrimSpace(emailAnsiRE.ReplaceAllString(stdout, "")), strings.TrimSpace(emailAnsiRE.ReplaceAllString(stderr, ""))
	if cmdErr == nil && stdout == "" {
		return "", false
	}
	if cmdErr == nil && (strings.Contains(stderr, "Supplied non-number argument") || strings.Contains(stderr, "User doesn't exist")) {
		return "", false
	}
	switch {
	case stderr != "":
		return stderr, true
	case stdout != "":
		return stdout, true
	}
	return "command failed", true
}

// handleEmailsNew mirrors emails_new().
func handleEmailsNew(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	_, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	domains, _ := a.AllDomainsForUser(ctx, userID)
	userDomains := domainSet(domains)

	injectedData, _ := a.InjectData(ctx, userID)
	planID, _ := injectedData["hosting_plan"].(int)
	emailLimitStr, maxEmailQuota, _ := a.QueryPlanEmailMailboxLimits(ctx, planID)
	maxEmailQuotaNumeric, allocatedUnit := parseMaxQuota(maxEmailQuota)
	maxBytes := planMaxQuotaBytes(maxEmailQuota)
	emailLimit, _ := strconv.Atoi(emailLimitStr)

	if r.Method == http.MethodPost {
		_ = r.ParseForm()
		domain := r.Form.Get("domain")
		username := r.Form.Get("username")
		password := r.Form.Get("password")
		gb := strings.TrimSpace(r.Form.Get("gb"))
		format := r.Form.Get("format")

		var missing []string
		if domain == "" {
			missing = append(missing, "domain")
		}
		if username == "" {
			missing = append(missing, "username")
		}
		if password == "" {
			missing = append(missing, "password")
		}
		if len(missing) > 0 {
			sess, _ := a.Sessions.Get(r, session.CookieName)
			for _, field := range missing {
				flash.Add(sess, "error", web.Tr(a, r, "Error: %(field)s not provided.", "field", field))
			}
			_ = a.Sessions.Save(r, w, sess)
			http.Redirect(w, r, "/emails/new", http.StatusFound)
			return
		}

		if !a.CheckExactDomainBelongsToUser(ctx, userID, domain) {
			http.Error(w, "You do not own this domain.", http.StatusForbidden)
			return
		}

		// keep domain and username on the form after a rejected submit
		back := "/emails/new?" + url.Values{"domain": {domain}, "username": {username}}.Encode()
		email := username + "@" + domain

		threshold := validators.ClampPasswordStrength(a.Config.Get("password_strength", ""), 50)
		if msg := newEmailFieldError(username, password, threshold); msg != "" {
			web.FlashRedirect(a, w, r, "error", web.Tr(a, r, msg), back)
			return
		}
		if msg := newEmailQuotaError(gb, format, maxBytes); msg != "" {
			web.FlashRedirect(a, w, r, "error", web.Tr(a, r, msg, "max", formatBytes(maxBytes)), back)
			return
		}

		existing := GetEmailList(ctx, a, userID, currentUsername, userDomains)
		if emailLimit != 0 && len(existing) >= emailLimit {
			web.FlashRedirect(a, w, r, "error", "Error: reached max number of email accounts on the hosting plan.", "/emails/new")
			return
		}
		if addressTaken(existing, email) {
			web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "%(email)s already exists. Pick another username or domain.", "email", email), back)
			return
		}

		args := []string{"email-setup", "email", "add", email, password}
		if maxEmailQuota != "0" {
			args = append(args, "--wait")
		}
		welcome := r.Form.Get("send_welcome") != ""
		if welcome {
			args = append(args, "--send-welcome")
		}

		cmd := exec.CommandContext(ctx, "opencli", args...)
		var stderrBuf strings.Builder
		cmd.Stderr = &stderrBuf
		stdout, cmdErr := cmd.Output()
		if msg, failed := emailAddFailure(cmdErr, string(stdout), stderrBuf.String()); failed {
			web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "Failed to add email %(email)s: %(msg)s", "email", email, "msg", msg), back)
			return
		}

		if gb != "" {
			_, _ = emailSetQuota(email, gb, format, maxEmailQuota, maxEmailQuotaNumeric, allocatedUnit)
		} else if maxEmailQuota != "0" {
			_ = exec.CommandContext(ctx, "opencli", "email-setup", "quota", "set", email, fmt.Sprintf("%s%s", trimFloat(maxEmailQuotaNumeric), allocatedUnit)).Run()
		}

		ipAddress := reqip.ClientIP(r)
		_ = logger.RecordUserAction(a.Config, currentUsername, "created email "+email, ipAddress)
		InvalidateEmailCache(ctx, a, userID, currentUsername)
		next := url.Values{"created": {email}}
		if welcome {
			next.Set("welcome", "1")
		}
		web.FlashRedirect(a, w, r, "success", web.Tr(a, r, "Email %(email)s added successfully.", "email", email), "/emails?"+next.Encode())
		return
	}

	existing := GetEmailList(ctx, a, userID, currentUsername, userDomains)
	host, secure := mailConnectHost(ctx, a, currentUsername)
	renderNewEmailPage(a, w, r, NewEmailPageData{
		Domains: domains, MaxEmailQuotaNumeric: maxEmailQuotaNumeric, AllocatedUnit: allocatedUnit,
		MaxQuotaBytes: maxBytes, EmailLimit: emailLimit, EmailCount: len(existing), Taken: addressesOf(existing),
		Domain: r.URL.Query().Get("domain"), Username: r.URL.Query().Get("username"),
		MailHost: host, MailSecure: secure, Wait: maxEmailQuota != "0",
	})
}

// quota-line parsing (mirrors accounts.html's and single_account.html's inline Jinja parsing of one `opencli email-setup email list` line, e.g. "* info@demo.rs ( 0 / 2.0G ) [0%]")

func isAllDigits(s string) bool {
	if s == "" {
		return false
	}
	for _, r := range s {
		if r < '0' || r > '9' {
			return false
		}
	}
	return true
}

// EmailListRow is one row of emails/accounts.html's table.
type EmailListRow struct {
	Address      string
	QuotaDisplay string
	// Used and Limit are the readable sizes ("28 MB", "2.0 GB"), empty when the line has no quota
	Used       string
	Limit      string
	UsedBytes  float64
	PercentVal int
	CappedVal  int
	BarColor   string
	Suspended  bool
	HasFilter  bool
	NearQuota  bool
	IsNew      bool // the mailbox the create form just made
}

// parseEmailListRow mirrors accounts.html's per-row quota parsing.
func parseEmailListRow(entry string) EmailListRow {
	parts := strings.Split(entry, " ")
	address := ""
	if len(parts) > 1 {
		address = parts[1]
	}
	quota := ""
	if len(parts) > 2 {
		quota = strings.Join(parts[2:], " ")
	}

	quotaParts := strings.Split(quota, "[")
	percentageStr := "0%"
	if len(quotaParts) > 1 {
		percentageStr = strings.Split(quotaParts[1], "]")[0]
	}

	rawPercent := "0%"
	if percentageStr != "" && isAllDigits(strings.Trim(percentageStr, "%")) {
		rawPercent = percentageStr
	}
	percentVal, _ := strconv.Atoi(strings.Trim(rawPercent, "%"))

	cappedVal := percentVal
	if cappedVal > 100 {
		cappedVal = 100
	}

	barColor := "bg-blue-500"
	switch {
	case percentVal >= 90:
		barColor = "bg-red-500"
	case percentVal >= 70:
		barColor = "bg-yellow-500"
	}

	_, used, limit := ParseMailboxQuota(entry)
	row := EmailListRow{Address: address, QuotaDisplay: quota, Used: readableQuotaSize(used), Limit: readableQuotaSize(limit), PercentVal: percentVal, CappedVal: cappedVal, BarColor: barColor, NearQuota: percentVal > 80}
	_, row.UsedBytes = humanQuota(used)
	return row
}

// readableQuotaSize turns docker-mailserver's "28M" / "2.0G" / "0" / "~" into "28 MB" / "2.0 GB" / "0 B" / "no limit"
func readableQuotaSize(v string) string {
	switch {
	case v == "":
		return ""
	case v == "~":
		return "no limit"
	case v == "0":
		return "0 B"
	}
	if u := v[len(v)-1]; u == 'K' || u == 'M' || u == 'G' || u == 'T' {
		return v[:len(v)-1] + " " + string(u) + "B"
	}
	return v
}

// ParseMailboxQuota splits one `opencli email-setup email list` line ("* info@demo.rs ( 28M / 2.0G ) [1%]") into the address and docker-mailserver's "( used / limit )", "~" being no limit; used and limit are empty when the line shows no quota
func ParseMailboxQuota(line string) (address, used, limit string) {
	parts := strings.Fields(strings.TrimLeft(line, "* "))
	if len(parts) == 0 {
		return "", "", ""
	}
	if len(parts) >= 6 && parts[1] == "(" && parts[3] == "/" && parts[5] == ")" {
		return parts[0], parts[2], parts[4]
	}
	return parts[0], "", ""
}

const dmsConfigDir = "/usr/local/mail/openmail/docker-data/dms/config"

// readRestrictedAddresses returns the addresses listed in a postfix access file (lines like "user@domain REJECT")
func readRestrictedAddresses(path string) map[string]bool {
	data, err := tenantfs.ReadFile(path)
	if err != nil {
		return map[string]bool{}
	}
	return restrictedAddresses(string(data))
}

// restrictedAddresses returns the lowercased addresses of a postfix access file's lines, which is also what `opencli email-setup email restrict list` prints
func restrictedAddresses(text string) map[string]bool {
	set := map[string]bool{}
	for _, line := range strings.Split(text, "\n") {
		fields := strings.Fields(line)
		if len(fields) == 0 || strings.HasPrefix(fields[0], "#") {
			continue
		}
		set[strings.ToLower(fields[0])] = true
	}
	return set
}

// annotateEmailRows fills in the suspended and has-filter flags used by the accounts page filters
func annotateEmailRows(rows []EmailListRow) {
	send := readRestrictedAddresses(filepath.Join(dmsConfigDir, "postfix-send-access.cf"))
	receive := readRestrictedAddresses(filepath.Join(dmsConfigDir, "postfix-receive-access.cf"))
	for i := range rows {
		addr := strings.ToLower(rows[i].Address)
		rows[i].Suspended = send[addr] || receive[addr]
		user, domain, ok := strings.Cut(rows[i].Address, "@")
		if !ok || strings.Contains(user, "/") || strings.Contains(domain, "/") || strings.Contains(rows[i].Address, "..") {
			continue
		}
		if fi, err := tenantfs.Stat(filepath.Join(baseMailPath, domain, user, "home", ".dovecot.sieve")); err == nil && fi.Size() > 0 {
			rows[i].HasFilter = true
		}
	}
}

// SingleEmailQuota is single_account.html's parsed quota-line view-model.
type SingleEmailQuota struct {
	Address        string
	QuotaDisplay   string
	PercentVal     int
	CappedVal      int
	AllocatedQuota string
	AllocatedValue string
	// Used and Limit are the readable sizes the accounts list shows, empty when the line has no quota
	Used  string
	Limit string
}

// parseSingleEmailQuota mirrors single_account.html's inline parsing.
func parseSingleEmailQuota(entry string) SingleEmailQuota {
	parts := strings.Split(entry, " ")
	address := ""
	if len(parts) > 1 {
		address = parts[1]
	}
	quota := ""
	if len(parts) > 2 {
		quota = strings.Join(parts[2:], " ")
	}

	quotaParts := strings.Split(quota, "[")
	percentageStr := "0"
	if len(quotaParts) > 1 {
		percentageStr = strings.Split(quotaParts[1], "]")[0]
	}
	percentVal, _ := strconv.Atoi(strings.Trim(percentageStr, "%"))
	cappedVal := percentVal
	if cappedVal > 100 {
		cappedVal = 100
	}

	allocatedQuota := "0"
	allocatedValue := ""
	quotaMatch := strings.Split(strings.Trim(quotaParts[0], "() "), "/")
	if len(quotaMatch) > 1 {
		allocatedQuotaWithUnit := strings.TrimSpace(quotaMatch[1])
		if allocatedQuotaWithUnit != "" {
			allocatedQuota = allocatedQuotaWithUnit[:len(allocatedQuotaWithUnit)-1]
			allocatedValue = allocatedQuotaWithUnit[len(allocatedQuotaWithUnit)-1:]
		}
	}

	_, used, limit := ParseMailboxQuota(entry)
	return SingleEmailQuota{
		Address: address, QuotaDisplay: quota, PercentVal: percentVal, CappedVal: cappedVal,
		AllocatedQuota: allocatedQuota, AllocatedValue: allocatedValue,
		Used: readableQuotaSize(used), Limit: readableQuotaSize(limit),
	}
}

// SINGLE EMAIL: LIST, EDIT, DELETE

// handleEmails handles GET /emails, GET/POST/DELETE /emails and /emails/edit/{email} (email is "" when hit at the bare /emails path)
func handleEmails(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	_, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	domains, _ := a.AllDomainsForUser(ctx, userID)
	userDomains := domainSet(domains)

	email := r.PathValue("email")
	if email != "" {
		handleSingleEmail(a, w, r, email, userID, currentUsername, userDomains)
		return
	}

	currentEmailsList := GetEmailList(ctx, a, userID, currentUsername, userDomains)
	injectedData, _ := a.InjectData(ctx, userID)
	planID, _ := injectedData["hosting_plan"].(int)
	emailLimitStr, maxEmailQuota, _ := a.QueryPlanEmailMailboxLimits(ctx, planID)
	emailLimit, _ := strconv.Atoi(emailLimitStr)
	aliases := func() []AliasEntry { return GetAliasList(ctx, a, userID, currentUsername, userDomains) }
	var connect AccountsConnect
	// ?created= comes from the create form's redirect and opens the mail app settings for that mailbox
	if created := r.URL.Query().Get("created"); isValidEmail(created) {
		if _, domain, _ := strings.Cut(created, "@"); userDomains[domain] {
			connect.Created, connect.Welcome = created, r.URL.Query().Get("welcome") == "1"
		}
	}
	if web.Theme(r) == web.ThemeModern {
		connect.Host, connect.Secure = mailConnectHost(ctx, a, currentUsername)
		if connect.Created != "" {
			connect.Host = mailConnectionForAddress(ctx, a, currentUsername, connect.Created).Host
		}
	}
	// classic shows the same mailbox through its own Created block
	created := createdMailboxFromRequest(r, userDomains)
	if created.Address != "" {
		created.Conn = mailConnectionForAddress(ctx, a, currentUsername, created.Address)
	}
	userContext, _ := injectedData["context"].(string)
	orphans := orphanRows(UserMailboxes(ctx, a, userID, currentUsername, userContext))
	renderAccountsPage(a, w, r, currentEmailsList, domains, emailLimit, maxEmailQuota, aliases, connect, created, orphans)
}

// createdMailboxFromRequest reads ?created=&welcome=, ignoring addresses on domains this account doesn't own
func createdMailboxFromRequest(r *http.Request, userDomains map[string]bool) CreatedMailbox {
	address := r.URL.Query().Get("created")
	if !isValidEmail(address) {
		return CreatedMailbox{}
	}
	_, domain, _ := strings.Cut(address, "@")
	if !userDomains[domain] {
		return CreatedMailbox{}
	}
	return CreatedMailbox{Address: address, Welcome: r.URL.Query().Get("welcome") == "1"}
}

func handleSingleEmail(a *appctx.App, w http.ResponseWriter, r *http.Request, email string, userID int, currentUsername string, userDomains map[string]bool) {
	ctx := r.Context()

	if !isValidEmail(email) {
		http.Error(w, "Invalid email format", http.StatusBadRequest)
		return
	}

	_, domain, _ := strings.Cut(email, "@")
	if !a.CheckExactDomainBelongsToUser(ctx, userID, domain) {
		http.Error(w, "You do not own this domain.", http.StatusForbidden)
		return
	}

	injectedData, _ := a.InjectData(ctx, userID)
	planID, _ := injectedData["hosting_plan"].(int)
	_, maxEmailQuota, _ := a.QueryPlanEmailMailboxLimits(ctx, planID)
	maxEmailQuotaNumeric, allocatedUnit := parseMaxQuota(maxEmailQuota)

	switch r.Method {
	case http.MethodGet:
		getSingleEmail(a, w, r, email, userID, currentUsername, userDomains, maxEmailQuotaNumeric, allocatedUnit)
	case http.MethodPost:
		postSingleEmail(a, w, r, email, userID, currentUsername, maxEmailQuota, maxEmailQuotaNumeric, allocatedUnit)
	case http.MethodDelete:
		deleteSingleEmail(a, w, r, email, userID, currentUsername)
	}
}

// isMailboxLine reports whether line, one `opencli email-setup email list` line ("* info@demo.rs ( 0 / 2.0G ) [0%]"), is email's own; "a@b.com" is also inside "data@b.com"'s line
func isMailboxLine(line, email string) bool {
	f := strings.Fields(strings.TrimLeft(line, "* "))
	return len(f) > 0 && strings.EqualFold(f[0], email)
}

func getEmailRestriction(direction, email string) string {
	out, err := exec.Command("opencli", "email-setup", "email", "restrict", "list", direction).CombinedOutput()
	if err != nil {
		return "Error: " + strings.TrimSpace(string(out))
	}
	if restrictedAddresses(string(out))[strings.ToLower(email)] {
		return "REJECT"
	}
	return "ACCEPT"
}

func getSingleEmail(a *appctx.App, w http.ResponseWriter, r *http.Request, email string, userID int, currentUsername string, userDomains map[string]bool, maxEmailQuotaNumeric float64, allocatedUnit string) {
	ctx := r.Context()
	// each of these shells out, side by side the page waits for the slowest one instead of all of them
	var (
		sendRestriction, receiveRestriction, serverIP, dedicatedIP string
		emailLines                                                 []string
		wg                                                         sync.WaitGroup
	)
	wg.Add(5)
	go func() { defer wg.Done(); sendRestriction = getEmailRestriction("send", email) }()
	go func() { defer wg.Done(); receiveRestriction = getEmailRestriction("receive", email) }()
	go func() { defer wg.Done(); serverIP = a.GetCachedIPForUserOrPublicIPv4(ctx, currentUsername) }()
	go func() { defer wg.Done(); dedicatedIP = getDedicatedOrSharedIP(ctx, currentUsername) }()
	go func() { defer wg.Done(); emailLines = GetEmailList(ctx, a, userID, currentUsername, userDomains) }()
	wg.Wait()

	currentEmailsList := ""
	for _, line := range emailLines {
		if isMailboxLine(line, email) {
			currentEmailsList = line
			break
		}
	}

	if r.URL.Query().Get("output") == "json" {
		web.WriteJSON(w, http.StatusOK, map[string]any{
			"title": email, "current_emails_list": currentEmailsList,
			"max_email_quota_numeric": maxEmailQuotaNumeric, "allocated_unit": allocatedUnit,
			"server_ip": serverIP, "dedicated_ip": dedicatedIP,
			"send_restriction": sendRestriction, "receive_restriction": receiveRestriction,
		})
		return
	}

	renderSingleAccountPage(a, w, r, currentEmailsList, maxEmailQuotaNumeric, allocatedUnit, serverIP, dedicatedIP, sendRestriction, receiveRestriction)
}

func postSingleEmail(a *appctx.App, w http.ResponseWriter, r *http.Request, email string, userID int, currentUsername, maxEmailQuota string, maxEmailQuotaNumeric float64, allocatedUnit string) {
	ctx := r.Context()
	_ = r.ParseForm()
	gb := r.Form.Get("gb")
	format := r.Form.Get("format")
	incoming := r.Form.Get("incoming")
	outgoing := r.Form.Get("outgoing")
	emailPassword := r.Form.Get("email_password")

	var actionsTaken []string

	if gb != "" {
		msg, ok := emailSetQuota(email, gb, format, maxEmailQuota, maxEmailQuotaNumeric, allocatedUnit)
		if !ok {
			http.Error(w, "ERROR: Invalid quota format. e.g. (B (byte), k (kibibyte), M (mebibyte), G (gibibyte) or T (tebibyte))", http.StatusBadRequest)
			return
		}
		actionsTaken = append(actionsTaken, msg)
	}

	type restrictionCmd struct {
		field, value, verb, direction, logMsg string
	}
	for _, c := range []restrictionCmd{
		{"incoming", "suspend", "add", "receive", "suspended incoming emails"},
		{"incoming", "allow", "del", "receive", "unsuspended incoming emails"},
		{"outgoing", "suspend", "add", "send", "suspended outgoing emails"},
		{"outgoing", "allow", "del", "send", "unsuspended outgoing emails"},
	} {
		formVal := incoming
		if c.field == "outgoing" {
			formVal = outgoing
		}
		if formVal == c.value {
			_ = exec.CommandContext(ctx, "opencli", "email-setup", "email", "restrict", c.verb, c.direction, email).Run()
			actionsTaken = append(actionsTaken, c.logMsg)
		}
	}

	if emailPassword != "" {
		threshold := validators.ClampPasswordStrength(a.Config.Get("password_strength", ""), 50)
		if !validators.IsPasswordStrongEnough(emailPassword, threshold) {
			http.Error(w, "ERROR: Password does not meet the required strength.", http.StatusBadRequest)
			return
		}
		if validators.IsBreachedPassword(ctx, emailPassword) {
			http.Error(w, "ERROR: "+web.Tr(a, r, "This password has appeared in a data breach, please choose a different one."), http.StatusBadRequest)
			return
		}
		_ = exec.CommandContext(ctx, "opencli", "email-setup", "email", "update", email, emailPassword).Run()
		actionsTaken = append(actionsTaken, "updated password")
	}

	ipAddress := reqip.ClientIP(r)
	_ = logger.RecordUserAction(a.Config, currentUsername, strings.Join(actionsTaken, "; ")+" for email "+email, ipAddress)
	InvalidateEmailCache(ctx, a, userID, currentUsername)
	web.FlashRedirect(a, w, r, "success", web.Tr(a, r, "Settings saved for email %(email)s", "email", email), r.URL.Path)
}

// delete_emails from JSON, form or query, off when missing so stored mail is kept unless asked
func deleteEmailsRequested(r *http.Request) bool {
	on := func(v string) bool {
		v = strings.ToLower(strings.TrimSpace(v))
		return v == "1" || v == "true" || v == "on" || v == "yes"
	}
	if on(r.URL.Query().Get("delete_emails")) {
		return true
	}
	if strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") && r.Body != nil {
		var body struct {
			DeleteEmails any `json:"delete_emails"`
		}
		if json.NewDecoder(io.LimitReader(r.Body, 1<<16)).Decode(&body) == nil {
			switch v := body.DeleteEmails.(type) {
			case bool:
				return v
			case string:
				return on(v)
			case float64:
				return v == 1
			}
		}
		return false
	}
	return on(r.PostFormValue("delete_emails"))
}

// emailDelArgs is the opencli call for one account: -y also removes the mailbox data, -n keeps it
func emailDelArgs(email string, deleteEmails bool) []string {
	flag := "-n"
	if deleteEmails {
		flag = "-y"
	}
	return []string{"email-setup", "email", "del", flag, email}
}

func deleteSingleEmail(a *appctx.App, w http.ResponseWriter, r *http.Request, email string, userID int, currentUsername string) {
	ctx := r.Context()

	deleteEmails := deleteEmailsRequested(r)
	out, err := exec.CommandContext(ctx, "opencli", emailDelArgs(email, deleteEmails)...).CombinedOutput()
	if err == nil {
		ipAddress := reqip.ClientIP(r)
		action := "deleted email " + email + ", kept its stored emails"
		if deleteEmails {
			action = "deleted email " + email + " and its stored emails"
		}
		_ = logger.RecordUserAction(a.Config, currentUsername, action, ipAddress)
		InvalidateEmailCache(ctx, a, userID, currentUsername)
		web.FlashRedirect(a, w, r, "success", web.Tr(a, r, "Email %(email)s deleted successfully.", "email", email), "/emails")
		return
	}
	web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "ERROR: Failed to delete email %(email)s: %(output)s", "email", email, "output", strings.TrimSpace(string(out))), "/emails")
}

// DELETE (select-then-confirm page)

// handleEmailsDelete mirrors emails_delete().
func handleEmailsDelete(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	_, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	address := r.PathValue("address")
	var currentEmailsList []string
	if address == "" {
		domains, _ := a.AllDomainsForUser(ctx, userID)
		currentEmailsList = GetEmailList(ctx, a, userID, currentUsername, domainSet(domains))
	} else if !isValidEmail(address) {
		http.Error(w, "Invalid email format", http.StatusBadRequest)
		return
	}

	renderDeletePage(a, w, r, address, currentEmailsList)
}

// SERVER INFO

// handleEmailsServerInfo mirrors emails_server_info().
func handleEmailsServerInfo(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	address := r.PathValue("address")
	if !isValidEmail(address) {
		http.Error(w, "Invalid email format", http.StatusBadRequest)
		return
	}

	_, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	conn := mailConnectionForAddress(r.Context(), a, currentUsername, address)
	scheme := "http"
	if conn.SSL {
		scheme = "https"
	}

	renderInfoPage(a, w, r, address, scheme, conn.Host)
}

// CONNECT DEVICES

// MailConnection is how a mail app reaches this server, there's one mode per server and clients can't pick another
type MailConnection struct {
	Host     string
	IMAPPort int
	SMTPPort int
	Security string
	SSL      bool
}

// mailConnectionFor maps the server's mode to its settings, without a certificate the mailserver has no TLS at all
func mailConnectionFor(ssl bool, host string) MailConnection {
	if ssl {
		return MailConnection{Host: host, IMAPPort: 993, SMTPPort: 465, Security: "SSL/TLS", SSL: true}
	}
	return MailConnection{Host: host, IMAPPort: 143, SMTPPort: 587, Security: "No encryption"}
}

// currentMailConnection uses the panel domain when it has a certificate since that's what the cert covers, otherwise the IP
func currentMailConnection(ctx context.Context, a *appctx.App, username string) MailConnection {
	if a.ForceDomain != "" && sysinfo.HasSSL(ctx, a.Cache, a.ForceDomain) {
		return mailConnectionFor(true, a.ForceDomain)
	}
	host := getDedicatedOrSharedIP(ctx, username)
	if host == "mail.example.com" && a.ForceDomain != "" {
		host = a.ForceDomain
	}
	return mailConnectionFor(false, host)
}

// appleSSLValue is the plist value for the mobileconfig UseSSL keys
func (c MailConnection) appleSSLValue() string {
	if c.SSL {
		return "<true />"
	}
	return "<false />"
}

// handleEmailConfiguration mirrors email_configuration().
func handleEmailConfiguration(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	_, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	account := r.PathValue("account")
	if !isValidEmail(account) {
		http.Error(w, "Invalid email format", http.StatusBadRequest)
		return
	}
	userID, _ := auth.UserID(r)
	if _, accountDomain, _ := strings.Cut(account, "@"); !a.CheckExactDomainBelongsToUser(ctx, userID, accountDomain) {
		http.Error(w, "You do not own this domain.", http.StatusForbidden)
		return
	}

	configType := strings.ToLower(r.PathValue("type"))
	if configType != "thunderbird" && configType != "outlook" && configType != "apple" {
		web.FlashRedirect(a, w, r, "error", "Error: Invalid configuration type.", "/emails")
		return
	}

	conn := mailConnectionForAddress(ctx, a, currentUsername, account)
	mailHost, incomingPort, outgoingPort, encryption, sslTrueFalse := conn.Host, conn.IMAPPort, conn.SMTPPort, conn.Security, conn.appleSSLValue()
	username, domain, _ := strings.Cut(account, "@")

	var content, filename, mimetype string

	switch configType {
	case "thunderbird":
		content = fmt.Sprintf(
			"[InternetEmail]\nEmailAddress=%s\nUserName=%s\nIncomingServer=%s\nIncomingProtocol=IMAP\nIncomingPort=%d\nIncomingSecurity=%s\nOutgoingServer=%s\nOutgoingPort=%d\nOutgoingSecurity=%s\nAuthentication=normal password\nDescription=Thunderbird Profile\nNote=Password will be requested on first login.\n",
			account, account, mailHost, incomingPort, encryption, mailHost, outgoingPort, encryption,
		)
		filename = username + "_thunderbird_profile.txt"
		mimetype = "text/plain"

	case "outlook":
		content = fmt.Sprintf(
			"Outlook Email Configuration:\n\nEmail Address: %s\nUsername: %s\n\nIncoming Server (IMAP): %s\nPort: %d\nEncryption: %s\n\nOutgoing Server (SMTP): %s\nPort: %d\nEncryption: %s\n\nAuthentication: Normal Password\nNote: Password is not stored. You will be prompted on first send/receive.\n",
			account, account, mailHost, incomingPort, encryption, mailHost, outgoingPort, encryption,
		)
		filename = username + "_outlook_profile.txt"
		mimetype = "text/plain"

	default: // apple
		payloadUUID := uuid.New().String()
		innerUUID := uuid.New().String()
		outerUUID := uuid.New().String()
		payloadIdentifierBase := mailHost + "." + domain
		description := account + " Email Setup"
		content = fmt.Sprintf(`<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
    <dict>
        <key>PayloadContent</key>
        <array>
            <dict>
                <key>EmailAccountDescription</key>
                <string>%s</string>
                <key>EmailAccountName</key>
                <string>%s</string>
                <key>EmailAccountType</key>
                <string>EmailTypeIMAP</string>
                <key>EmailAddress</key>
                <string>%s</string>
                <key>IncomingMailServerAuthentication</key>
                <string>EmailAuthPassword</string>
                <key>IncomingMailServerHostName</key>
                <string>%s</string>
                <key>IncomingMailServerPortNumber</key>
                <integer>%d</integer>
                <key>IncomingMailServerUseSSL</key>
                %s
                <key>IncomingMailServerUsername</key>
                <string>%s</string>
                <key>OutgoingMailServerAuthentication</key>
                <string>EmailAuthPassword</string>
                <key>OutgoingMailServerHostName</key>
                <string>%s</string>
                <key>OutgoingMailServerPortNumber</key>
                <integer>%d</integer>
                <key>OutgoingMailServerUseSSL</key>
                %s
                <key>OutgoingMailServerUsername</key>
                <string>%s</string>
                <key>OutgoingPasswordSameAsIncomingPassword</key>
                <true />
                <key>PayloadDescription</key>
                <string>%s</string>
                <key>PayloadDisplayName</key>
                <string>%s</string>
                <key>PayloadIdentifier</key>
                <string>%s.%s</string>
                <key>PayloadOrganization</key>
                <string>%s</string>
                <key>PayloadType</key>
                <string>com.apple.mail.managed</string>
                <key>PayloadUUID</key>
                <string>%s</string>
                <key>PayloadVersion</key>
                <integer>1</integer>
                <key>IncomingMailServerIMAPPathPrefix</key>
                <string>INBOX</string>
            </dict>
        </array>
        <key>PayloadDescription</key>
        <string>%s</string>
        <key>PayloadDisplayName</key>
        <string>%s</string>
        <key>PayloadIdentifier</key>
        <string>%s.%s</string>
        <key>PayloadOrganization</key>
        <string>%s</string>
        <key>PayloadType</key>
        <string>Configuration</string>
        <key>PayloadUUID</key>
        <string>%s</string>
        <key>PayloadVersion</key>
        <integer>1</integer>
    </dict>
</plist>`,
			account, username, account, mailHost, incomingPort, sslTrueFalse, account,
			mailHost, outgoingPort, sslTrueFalse, account,
			description, description, payloadIdentifierBase, innerUUID, domain, innerUUID,
			description, description, payloadIdentifierBase, outerUUID, domain, payloadUUID,
		)
		filename = username + "_apple_mail.mobileconfig"
		mimetype = "application/x-apple-aspen-config"
	}

	ipAddress := reqip.ClientIP(r)
	_ = logger.RecordUserAction(a.Config, currentUsername, "downloaded "+configType+" configuration for email "+username, ipAddress)

	w.Header().Set("Content-Type", mimetype)
	w.Header().Set("Content-Disposition", `attachment; filename="`+filename+`"`)
	_, _ = w.Write([]byte(content))
}
