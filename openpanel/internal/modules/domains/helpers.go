package domains

import (
	"bufio"
	"bytes"
	"context"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

// DomainWithSite is one row of a user's domains joined with their site count.
type DomainWithSite struct {
	DomainID   int
	Docroot    string
	DomainURL  string
	PHPVersion string
	SiteCount  int
}

// domainsWithSites lists a user's domains along with their site count.
func domainsWithSites(ctx context.Context, a *appctx.App, userID int) ([]DomainWithSite, error) {
	rows, err := a.DB.QueryContext(ctx, `
		SELECT d.domain_id, d.docroot, d.domain_url, d.php_version, COUNT(s.id) AS site_count
		FROM domains d
		LEFT JOIN sites s ON d.domain_id = s.domain_id
		WHERE d.user_id = ?
		GROUP BY d.domain_id, d.docroot, d.domain_url, d.php_version
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var result []DomainWithSite
	for rows.Next() {
		var d DomainWithSite
		if err := rows.Scan(&d.DomainID, &d.Docroot, &d.DomainURL, &d.PHPVersion, &d.SiteCount); err != nil {
			return nil, err
		}
		result = append(result, d)
	}
	return result, rows.Err()
}

// getRedirectURL returns the first "redir <url>" line (not a comment) inside a domain's Caddy config, if any
func getRedirectURL(domainURL string) string {
	rule, _ := getRedirectRule(domainURL)
	return rule.To
}

// getRedirectRule reads the redirect the panel wrote into a domain's conf, ok is false when there's none
func getRedirectRule(domainURL string) (redirectRule, bool) {
	content, err := tenantfs.ReadFile(domainConfPath(domainURL))
	if err != nil {
		return redirectRule{}, false
	}
	return redirectRuleIn(content)
}

func redirectRuleIn(conf []byte) (redirectRule, bool) {
	scanner := bufio.NewScanner(bytes.NewReader(conf))
	for scanner.Scan() {
		if rule, ok := parseRedirectLine(scanner.Text()); ok {
			return rule, true
		}
	}
	return redirectRule{}, false
}

// SSLStatus is a domain's SSL/suspend state as shown on the domains list.
type SSLStatus struct {
	HTTPS          string // "Unknown" | "Automatic" | "Custom"
	Suspended      string // "Not Suspended" | "Suspended"
	SuspendComment string
	SuspendedBy    string // "admin" locks the domain for the user
	SuspendReason  string
	Cloudflare     bool // conf imports the cloudflare-only snippet
	HSTS           bool // conf sends Strict-Transport-Security
}

// IsSuspended reports whether a domain is suspended, for pages outside this module that list domains
func IsSuspended(ctx context.Context, a *appctx.App, domainURL string) bool {
	return isRewriteCondEnabled(ctx, a, domainURL).Suspended == "Suspended"
}

// SuspendedBy is "admin" or "user" for a suspended domain, empty when the conf doesn't say
func SuspendedBy(ctx context.Context, a *appctx.App, domainURL string) string {
	return isRewriteCondEnabled(ctx, a, domainURL).SuspendedBy
}

// SiteStatus is a domain's suspension state plus its certificate, for the site manager headers
func SiteStatus(ctx context.Context, a *appctx.App, domainURL string) (suspended bool, https string, cert SSLCertInfo) {
	st := isRewriteCondEnabled(ctx, a, domainURL)
	return st.Suspended == "Suspended", st.HTTPS, readSSLCertInfo(domainURL, st.HTTPS)
}

// isRewriteCondEnabled reads a domain's SSL/suspend status from its Caddy config, cached 30s
func isRewriteCondEnabled(ctx context.Context, a *appctx.App, domainURL string) SSLStatus {
	status, _ := cache.Memoize(ctx, a.Cache, "is_rewrite_cond_enabled:"+domainURL, 30*time.Second, func() (SSLStatus, error) {
		conf, err := tenantfs.ReadFile(domainConfPath(domainURL))
		return sslStatusIn(conf, err), nil
	})
	return status
}

// sslStatusIn reads the state out of a domain's conf, err is what reading it gave
func sslStatusIn(conf []byte, err error) SSLStatus {
	status := SSLStatus{HTTPS: "Unknown", Suspended: "Not Suspended"}
	if err != nil {
		return status
	}

	onDemandFound := false
	scanner := bufio.NewScanner(bytes.NewReader(conf))
	lineNum := 0
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())

		if lineNum == 0 && strings.HasPrefix(line, "# comment:") {
			status.SuspendComment = strings.TrimSpace(strings.SplitN(line, ":", 2)[1])
		}
		if v, ok := strings.CutPrefix(line, "# suspended_by:"); ok {
			status.SuspendedBy = strings.TrimSpace(v)
		} else if v, ok := strings.CutPrefix(line, "# reason:"); ok {
			status.SuspendReason = strings.TrimSpace(v)
		}
		if cloudflareOnlyRE.MatchString(line) {
			status.Cloudflare = true
		}
		if strings.Contains(strings.ToLower(line), "strict-transport-security") {
			status.HSTS = true
		}
		if strings.Contains(line, "on_demand") {
			onDemandFound = true
		}
		if strings.HasPrefix(line, "reverse_proxy") {
			status.Suspended = "Not Suspended"
		} else if strings.HasPrefix(line, "file_server") {
			status.Suspended = "Suspended"
		}
		lineNum++
	}

	if onDemandFound {
		status.HTTPS = "Automatic"
	} else {
		status.HTTPS = "Custom"
	}
	return status
}

// invalidateRewriteCondCache busts isRewriteCondEnabled's cache entry for one domain.
func invalidateRewriteCondCache(ctx context.Context, a *appctx.App, domainURL string) {
	_ = a.Cache.Delete(ctx, "is_rewrite_cond_enabled:"+domainURL)
}

func injected(a *appctx.App, ctx context.Context, userID int) (username, userContext string, err error) {
	data, err := a.InjectData(ctx, userID)
	if err != nil {
		return "", "", err
	}
	username, _ = data["current_username"].(string)
	userContext, _ = data["context"].(string)
	return username, userContext, nil
}
