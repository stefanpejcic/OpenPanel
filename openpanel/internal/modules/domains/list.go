package domains

import (
	"context"
	"net/http"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/parallel"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/traffic"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/waf"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// DomainRow is the per-row shape the domains list page renders.
type DomainRow struct {
	DomainID       int
	Docroot        string
	DomainURL      string
	PHPVersion     string
	SiteCount      int
	RedirectURL    string
	SuspendComment string
	SuspendedBy    string
	SuspendReason  string
	DNS            bool
	IsSubdomain    bool
	Cloudflare     bool
	HSTS           bool
	HSTSBlocker    string // why HSTS can't be enabled yet, empty when it can
	HTTPS          string
	SSL            SSLCertInfo
	Status         string
	WAF            string
	Traffic        *traffic.Graph // requests in the last 24 hours, nil before they are counted
	// values the filter dropdowns match against, keyed like DomainFilter.Key
	Filter map[string]string
}

// handleDomainsPage lists all domains for this account, paginated.
func handleDomainsPage(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)

	domainData, err := domainsWithSites(ctx, a, userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	subdomainURLs := subdomainURLSet(domainData)

	page := web.AtoiDefault(r.URL.Query().Get("page"), 1)
	if page < 1 {
		page = 1
	}
	perPage := web.AtoiDefault(a.Config.Get("domains_per_page", "100"), 100)
	if perPage < 1 {
		perPage = 100
	}

	totalDomains := len(domainData)
	startIndex := (page - 1) * perPage
	// a huge ?page= overflows
	if startIndex > totalDomains || startIndex < 0 {
		startIndex = totalDomains
	}
	endIndex := min(startIndex+perPage, totalDomains)
	paginated := parallel.Map(domainData[startIndex:endIndex], func(d DomainWithSite) DomainRow {
		return domainRow(ctx, a, d, subdomainURLs[d.DomainURL])
	})
	for i := range paginated {
		row := &paginated[i]
		if why := hstsBlocker(row.HTTPS, row.SSL, row.DomainURL); why != "" {
			row.HSTSBlocker = web.Tr(a, r, why)
		}
	}

	totalPages := (totalDomains + perPage - 1) / perPage

	renderDomainsPage(a, w, r, paginated, totalPages, page, startIndex+1, endIndex, totalDomains, totalDomains-len(subdomainURLs))
}

func domainRow(ctx context.Context, a *appctx.App, d DomainWithSite, isSubdomain bool) DomainRow {
	conf, confErr := tenantfs.ReadFile(domainConfPath(d.DomainURL))
	redirect, _ := redirectRuleIn(conf)
	status := isRewriteCondEnabled(ctx, a, d.DomainURL)
	_, zoneErr := tenantfs.Stat("/etc/bind/zones/" + d.DomainURL + ".zone")
	row := DomainRow{
		DomainID: d.DomainID, Docroot: d.Docroot, DomainURL: d.DomainURL,
		PHPVersion: d.PHPVersion, SiteCount: d.SiteCount,
		RedirectURL: redirect.To, DNS: zoneErr == nil, IsSubdomain: isSubdomain,
		HTTPS: status.HTTPS, Status: status.Suspended, SuspendComment: status.SuspendComment,
		SuspendedBy: status.SuspendedBy, SuspendReason: status.SuspendReason,
		Cloudflare: status.Cloudflare, HSTS: status.HSTS,
		SSL:     readSSLCertInfo(d.DomainURL, status.HTTPS),
		WAF:     waf.StatusFromConfig(string(conf), confErr),
		Traffic: traffic.For(d.DomainURL),
	}
	row.Filter = rowFilterValues(row)
	return row
}

func rowFilterValues(row DomainRow) map[string]string {
	f := map[string]string{"status": "active", "php": row.PHPVersion, "ssl": "auto", "type": "domain", "redirect": "no"}
	if row.Status == "Suspended" {
		f["status"] = "suspended"
	}
	if row.HTTPS == "Custom" {
		f["ssl"] = "custom"
	}
	if row.IsSubdomain {
		f["type"] = "subdomain"
	}
	if row.RedirectURL != "" {
		f["redirect"] = "yes"
	}
	return f
}

// subdomainURLSet reduces domain categorization to just the set of URLs classified as subdomains - the list page only needs is_subdomain, not the full main/sub split
func subdomainURLSet(domainData []DomainWithSite) map[string]bool {
	urls := make([]appctx.Domain, len(domainData))
	for i, d := range domainData {
		urls[i] = appctx.Domain{DomainURL: d.DomainURL}
	}
	_, subs := appctx.Categorize(urls)
	set := make(map[string]bool, len(subs))
	for _, s := range subs {
		set[s.DomainURL] = true
	}
	return set
}
