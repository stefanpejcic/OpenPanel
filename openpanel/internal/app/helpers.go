package app

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"
	"unicode"

	"golang.org/x/net/idna"

	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/sysinfo"
)

// shared lookup helpers used across modules live here. The podman/docker-CLI dependent ones live in internal/modules/docker instead, to avoid an import cycle.

// AllDomainsForUser queries the domains table for userID's domains, uncached
func (a *App) AllDomainsForUser(ctx context.Context, userID int) ([]Domain, error) {
	rows, err := a.DB.QueryContext(ctx,
		"SELECT domain_id, docroot, domain_url, php_version FROM domains WHERE user_id = ?", userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var result []Domain
	for rows.Next() {
		var (
			d          Domain
			docroot    sql.NullString
			phpVersion sql.NullString
		)
		if err := rows.Scan(&d.DomainID, &docroot, &d.DomainURL, &phpVersion); err != nil {
			return nil, err
		}
		d.Docroot, d.PHPVersion = docroot.String, phpVersion.String
		result = append(result, d)
	}
	return result, rows.Err()
}

// CheckDomainBelongsToUser reports whether domainParam (a domain_id or domain name) belongs to userID; any error just means "no"
func (a *App) CheckDomainBelongsToUser(ctx context.Context, userID int, domainParam string) bool {
	// callers often use the whole value later, so anything that could leave the domain's own path or line is refused up front
	if strings.Contains(domainParam, "..") || strings.ContainsFunc(domainParam, func(r rune) bool { return r == '\\' || unicode.IsSpace(r) || unicode.IsControl(r) }) {
		return false
	}
	if idx := strings.Index(domainParam, "/"); idx != -1 {
		domainParam = domainParam[:idx]
	}

	isNumeric := domainParam != "" && strings.IndexFunc(domainParam, func(r rune) bool { return r < '0' || r > '9' }) == -1

	if !isNumeric {
		encoded, err := idna.ToASCII(domainParam)
		if err != nil {
			return false
		}
		domainParam = encoded
	}

	query := "SELECT user_id FROM domains WHERE domain_url = ?"
	if isNumeric {
		query = "SELECT user_id FROM domains WHERE domain_id = ?"
	}

	var gotUserID int
	if err := a.DB.QueryRowContext(ctx, query, domainParam).Scan(&gotUserID); err != nil {
		return false
	}
	return gotUserID == userID
}

// CheckExactDomainBelongsToUser is CheckDomainBelongsToUser for callers that use the value as a domain name, a site path like example.com/blog is refused
func (a *App) CheckExactDomainBelongsToUser(ctx context.Context, userID int, domain string) bool {
	return !strings.Contains(domain, "/") && a.CheckDomainBelongsToUser(ctx, userID, domain)
}

// ReadDedicatedIPFromFile reads a user's dedicated-IP file, returning ("", false) if it's missing or empty
func ReadDedicatedIPFromFile(username string) (string, bool) {
	path := fmt.Sprintf("/etc/openpanel/openpanel/core/users/%s/ip.json", username)
	data, err := os.ReadFile(path)
	if err != nil {
		return "", false
	}
	var parsed struct {
		IP string `json:"ip"`
	}
	if json.Unmarshal(data, &parsed) != nil || parsed.IP == "" {
		return "", false
	}
	return parsed.IP, true
}

// GetCachedIPForUserOrPublicIPv4 returns the user's dedicated IP if set, else the server's public IPv4, cached 10 minutes
func (a *App) GetCachedIPForUserOrPublicIPv4(ctx context.Context, username string) string {
	ip, _ := cache.Memoize(ctx, a.Cache, "get_cached_ip_for_user_or_public_ipv4:"+username, 600*time.Second, func() (string, error) {
		if ip, ok := ReadDedicatedIPFromFile(username); ok {
			return ip, nil
		}
		return sysinfo.FetchPublicIP(ctx, a.Cache), nil
	})
	return ip
}

// GetResourceUsage returns the last JSON line of /home/<context>/resource_usage.txt, cached 6 minutes
func (a *App) GetResourceUsage(ctx context.Context, username, userContext string) (map[string]any, error) {
	return cache.Memoize(ctx, a.Cache, "get_resource_usage:"+username, 360*time.Second, func() (map[string]any, error) {
		path := fmt.Sprintf("/home/%s/resource_usage.txt", userContext)
		lastLine, err := lastLineOf(path)
		if err != nil {
			return nil, nil //nolint:nilerr // deliberate: a read/parse failure means "no usage data yet", not an error response
		}
		var stats map[string]any
		if err := json.Unmarshal([]byte(lastLine), &stats); err != nil {
			return nil, nil //nolint:nilerr
		}
		return stats, nil
	})
}

func lastLineOf(path string) (string, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return "", err
	}
	lines := strings.Split(strings.TrimRight(string(data), "\n"), "\n")
	last := strings.TrimSpace(lines[len(lines)-1])
	if last == "" {
		return "", fmt.Errorf("empty file")
	}
	return last, nil
}

// PlanDetails is the full plans-table row returned by QueryPlanDetailsByID
type PlanDetails struct {
	Description   string
	DomainsLimit  string
	WebsitesLimit string
	DBLimit       string
	CPU           string
	RAM           string
	EmailLimit    string
	FTPLimit      string
	DiskLimit     string
	InodesLimit   string
	Bandwidth     string
	MaxEmailQuota string

	// upsell fields, set by openadmin's plan editor - UpsellPlanName/UpsellURL are only set when upsell_plan_id points at a plan that still exists
	UpsellPlanID   string
	UpsellPlanName string
	UpsellURL      string

	// the upsell plan's own limits, used to check it's actually an improvement before offering it - see HasHigherLimit
	UpsellDomainsLimit  string
	UpsellWebsitesLimit string
	UpsellDBLimit       string
	UpsellEmailLimit    string
	UpsellFTPLimit      string
}

// HasHigherLimit reports whether the upsell plan actually raises the given resource's limit over current, so callers don't offer an "upgrade" that wouldn't change anything; limit strings follow the plans table convention where "0" or non-numeric means unlimited
func (p PlanDetails) HasHigherLimit(current, upsell string) bool {
	if !p.HasUpsell() {
		return false
	}
	c, cErr := strconv.Atoi(strings.TrimSpace(current))
	if cErr != nil || c == 0 {
		return false // current is already unlimited (or unset), nothing to improve
	}
	u, uErr := strconv.Atoi(strings.TrimSpace(upsell))
	if uErr != nil || u == 0 {
		return true // upsell is unlimited
	}
	return u > c
}

// HasUpsell reports whether this plan has an upgrade target to offer when the user hits a limit
func (p PlanDetails) HasUpsell() bool {
	return p.UpsellPlanName != ""
}

// UpgradeMessage returns a sentence to append to a plan-limit message, or "" if no upsell plan is configured, so callers can just do `msg + plan.UpgradeMessage()`
func (p PlanDetails) UpgradeMessage() string {
	if !p.HasUpsell() {
		return ""
	}
	if p.UpsellURL != "" {
		return fmt.Sprintf(" Upgrade to the %s plan for higher limits: %s", p.UpsellPlanName, p.UpsellURL)
	}
	return fmt.Sprintf(" Upgrade to the %s plan for higher limits.", p.UpsellPlanName)
}

// ScanListedMark sits in admin_email on rows Scan listed without an installer (plain PHP and static sites)
const ScanListedMark = "listed-by-scan"

// ScanListedSQL matches those rows, the type check is there because clone forms store a posted admin_email as is
const ScanListedSQL = "(COALESCE(admin_email, '') = '" + ScanListedMark + "' AND type IN ('PHP', 'static'))"

// SitesCountedSQL filters sites down to the ones that use up the plan's website limit
const SitesCountedSQL = "NOT " + ScanListedSQL

// ScanListed is ScanListedSQL for a row already read
func ScanListed(adminEmail, siteType string) bool {
	return adminEmail == ScanListedMark && (siteType == "PHP" || siteType == "static")
}

// WebsitesLimitError is non-nil once the account's plan has no room for another website, 0 or an unreadable plan means unlimited
func (a *App) WebsitesLimitError(ctx context.Context, userID int) error {
	return a.WebsitesLimitErrorPending(ctx, userID, 0)
}

// WebsitesLimitErrorPending is WebsitesLimitError with pending sites that installs still running will add, they aren't in the sites table yet
func (a *App) WebsitesLimitErrorPending(ctx context.Context, userID, pending int) error {
	injected, _ := a.InjectData(ctx, userID)
	planID, _ := injected["hosting_plan"].(int)
	plan, err := a.QueryPlanDetailsByID(ctx, planID)
	if err != nil {
		return nil
	}
	limit, _ := strconv.Atoi(strings.TrimSpace(plan.WebsitesLimit))
	if limit <= 0 {
		return nil
	}
	// not cached, the dashboard's 30s cached list would let a quick second install through
	var count int
	if err := a.DB.QueryRowContext(ctx, "SELECT COUNT(*) FROM sites WHERE "+SitesCountedSQL+" AND domain_id IN (SELECT domain_id FROM domains WHERE user_id = ?)", userID).Scan(&count); err != nil {
		return nil
	}
	if count+pending >= limit {
		if pending > 0 {
			return fmt.Errorf("Website limit reached for your hosting plan (%d of %d, %d more being installed).%s", count, limit, pending, plan.UpgradeMessage())
		}
		return fmt.Errorf("Website limit reached for your hosting plan (%d of %d).%s", count, limit, plan.UpgradeMessage())
	}
	return nil
}

// QueryPlanDetailsByID returns the full plans row for planID, cached 5 minutes; columns are nullable so a NULL doesn't fail the scan, just comes back empty
func (a *App) QueryPlanDetailsByID(ctx context.Context, planID int) (PlanDetails, error) {
	return cache.Memoize(ctx, a.Cache, fmt.Sprintf("query_plan_details_by_id:%d", planID), 300*time.Second, func() (PlanDetails, error) {
		var (
			description, domainsLimit, websitesLimit, dbLimit sql.NullString
			cpu, ram, emailLimit, ftpLimit, diskLimit         sql.NullString
			inodesLimit, bandwidth, maxEmailQuota             sql.NullString
			upsellPlanID, upsellPlanName, upsellURL           sql.NullString
			upsellDomainsLimit, upsellWebsitesLimit           sql.NullString
			upsellDBLimit, upsellEmailLimit, upsellFTPLimit   sql.NullString
		)
		row := a.DB.QueryRowContext(ctx, `
			SELECT plans.description, plans.domains_limit, plans.websites_limit, plans.db_limit,
			       plans.cpu, plans.ram, plans.email_limit, plans.ftp_limit, plans.disk_limit,
			       plans.inodes_limit, plans.bandwidth, plans.max_email_quota,
			       plans.upsell_plan_id, upsell.name, plans.upsell_url,
			       upsell.domains_limit, upsell.websites_limit, upsell.db_limit,
			       upsell.email_limit, upsell.ftp_limit
			FROM plans
			LEFT JOIN plans AS upsell ON upsell.id = plans.upsell_plan_id
			WHERE plans.id = ?`, planID)
		err := row.Scan(&description, &domainsLimit, &websitesLimit, &dbLimit,
			&cpu, &ram, &emailLimit, &ftpLimit, &diskLimit,
			&inodesLimit, &bandwidth, &maxEmailQuota,
			&upsellPlanID, &upsellPlanName, &upsellURL,
			&upsellDomainsLimit, &upsellWebsitesLimit, &upsellDBLimit,
			&upsellEmailLimit, &upsellFTPLimit)
		if err != nil {
			// upsell_plan_id/upsell_url are added by openadmin's migration - fall back to the old column set if that hasn't run yet, rather than losing every plan limit
			row := a.DB.QueryRowContext(ctx, `
				SELECT description, domains_limit, websites_limit, db_limit,
				       cpu, ram, email_limit, ftp_limit, disk_limit,
				       inodes_limit, bandwidth, max_email_quota
				FROM plans WHERE id = ?`, planID)
			if err := row.Scan(&description, &domainsLimit, &websitesLimit, &dbLimit,
				&cpu, &ram, &emailLimit, &ftpLimit, &diskLimit,
				&inodesLimit, &bandwidth, &maxEmailQuota); err != nil {
				return PlanDetails{}, nil //nolint:nilerr // deliberate: a missing plan returns a zero-value result, not an error
			}
		}
		plan := PlanDetails{
			Description: description.String, DomainsLimit: domainsLimit.String,
			WebsitesLimit: websitesLimit.String, DBLimit: dbLimit.String,
			CPU: cpu.String, RAM: ram.String,
			EmailLimit: emailLimit.String, FTPLimit: ftpLimit.String, DiskLimit: diskLimit.String,
			InodesLimit: inodesLimit.String, Bandwidth: bandwidth.String, MaxEmailQuota: maxEmailQuota.String,
		}
		// upsell offers are Enterprise-only, leave the fields unset on any other license so HasUpsell()/UpgradeMessage() stay silent regardless of what's configured in the plans table
		if strings.HasPrefix(a.LicenseKey, "enterprise") {
			plan.UpsellPlanID = upsellPlanID.String
			plan.UpsellPlanName = upsellPlanName.String
			plan.UpsellURL = upsellURL.String
			plan.UpsellDomainsLimit = upsellDomainsLimit.String
			plan.UpsellWebsitesLimit = upsellWebsitesLimit.String
			plan.UpsellDBLimit = upsellDBLimit.String
			plan.UpsellEmailLimit = upsellEmailLimit.String
			plan.UpsellFTPLimit = upsellFTPLimit.String
		}
		return plan, nil
	})
}

// UpgradeMessageForUser is a shortcut for call sites that only have userID/ctx and want an upgrade message without looking up the plan themselves
func (a *App) UpgradeMessageForUser(ctx context.Context, userID int) string {
	injectedData, _ := a.InjectData(ctx, userID)
	planID, _ := injectedData["hosting_plan"].(int)
	plan, _ := a.QueryPlanDetailsByID(ctx, planID)
	return plan.UpgradeMessage()
}

// QueryPlanEmailMailboxLimits returns the (email_limit, max_email_quota) pair for a plan, cached 6 minutes
func (a *App) QueryPlanEmailMailboxLimits(ctx context.Context, planID int) (emailLimit, maxEmailQuota string, err error) {
	type limits struct{ EmailLimit, MaxEmailQuota string }
	result, err := cache.Memoize(ctx, a.Cache, fmt.Sprintf("query_plan_email_mailbox_limits:%d", planID), 360*time.Second, func() (limits, error) {
		var el, meq sql.NullString
		row := a.DB.QueryRowContext(ctx, "SELECT email_limit, max_email_quota FROM plans WHERE id = ?", planID)
		if scanErr := row.Scan(&el, &meq); scanErr != nil {
			return limits{}, nil //nolint:nilerr // deliberate: a missing plan returns empty limits, not an error
		}
		return limits{EmailLimit: el.String, MaxEmailQuota: meq.String}, nil
	})
	return result.EmailLimit, result.MaxEmailQuota, err
}

// LastLogin is one parsed entry returned by GetLastLoginData.
type LastLogin struct {
	IP          string
	CountryCode string
	LoginTime   string
}

// GetLastLoginData returns a user's parsed login history, cached 10 minutes
func (a *App) GetLastLoginData(ctx context.Context, username string) ([]LastLogin, error) {
	return cache.Memoize(ctx, a.Cache, "get_last_login_data:"+username, 600*time.Second, func() ([]LastLogin, error) {
		path := fmt.Sprintf("/etc/openpanel/openpanel/core/users/%s/.lastlogin", username)
		data, err := os.ReadFile(path)
		if err != nil {
			_ = os.WriteFile(path, nil, 0o644) // create the empty file if missing, so later reads don't need to special-case it
			return nil, nil
		}
		return parseLastLoginLines(strings.Split(string(data), "\n")), nil
	})
}

// parseLastLoginLines parses "IP: <ip> - Country: <cc> - Login Time: <ts>" lines, split out as a pure function so it's testable without the filesystem/cache
func parseLastLoginLines(lines []string) []LastLogin {
	var entries []LastLogin
	for _, line := range lines {
		line = strings.TrimSpace(line)
		if line == "" {
			continue
		}
		parts := strings.Split(line, " - ")
		if len(parts) != 3 ||
			!strings.HasPrefix(parts[0], "IP: ") ||
			!strings.HasPrefix(parts[1], "Country: ") ||
			!strings.HasPrefix(parts[2], "Login Time: ") {
			continue
		}
		entries = append(entries, LastLogin{
			IP:          strings.TrimPrefix(parts[0], "IP: "),
			CountryCode: strings.TrimSpace(strings.TrimPrefix(parts[1], "Country: ")),
			LoginTime:   strings.TrimPrefix(parts[2], "Login Time: "),
		})
	}
	return entries
}

// GetUID returns the numeric UID that owns /home/<username>, cached 2h - podmanmanager.GetUID does the same lookup uncached for latency-sensitive callers
func (a *App) GetUID(ctx context.Context, username string) (int, error) {
	return cache.Memoize(ctx, a.Cache, "get_uid:"+username, 2*time.Hour, func() (int, error) {
		uid, err := podmanmanager.GetUID(username)
		if err != nil {
			return 0, nil //nolint:nilerr // deliberate: a lookup failure returns 0, not an error
		}
		return uid, nil
	})
}
