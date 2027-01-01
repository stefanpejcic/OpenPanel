package dns

import (
	"log"
	"net/http"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/parallel"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

func loadPage(files ...string) *web.Page {
	return web.LoadPage(append([]string{"domains/_shared.html"}, files...)...)
}

var dnsPage = loadPage("domains/dns.html")

// DNSPageData is domains/dns.html's template context, covering all three states the page can render: the domain-list landing page (Domain == ""), the table view (ViewMode == "table"), and the raw code view (ViewMode == "code")
type DNSPageData struct {
	web.LayoutData
	Domain       string
	ViewMode     string
	Domains      []appctx.Domain // zone-having domains only, for the selector
	Picks        []web.DomainPick
	ZoneOf       map[string]any // list page: the summary of a domain that has a zone
	ZoneRecords  int            // list page: records across all zones
	Rows         []ZoneRow
	Serial       string
	ZoneContent  string
	Issues       []HealthIssue
	TotalRecords int
	Zones        []ZoneSummary   // list page: every zone with its record counts
	Nameservers  []string        // list page: the server's ns1-ns4, for the footer
	RecordTypes  []string        // add form dropdown
	EditTypes    []string        // edit dropdown, no DMARC helper there
	EditableType map[string]bool // rows of other types show no Edit button
}

// ZoneSummary is one row of the zone list: the domain, how many records its zone holds and how many of each type
type ZoneSummary struct {
	Domain  string
	Records int
	Types   []TypeCount
}

// TypeCount is how many records of one type a zone holds
type TypeCount struct {
	Type  string
	Count int
}

// summarizeZone counts a zone file's records by type, in the order the types first appear
func summarizeZone(domain, content string) ZoneSummary {
	rows := buildZoneRows(parseZoneWithLineNumbers(content))
	z := ZoneSummary{Domain: domain, Records: len(rows)}
	idx := map[string]int{}
	for _, r := range rows {
		if i, ok := idx[r.Type]; ok {
			z.Types[i].Count++
			continue
		}
		idx[r.Type] = len(z.Types)
		z.Types = append(z.Types, TypeCount{Type: r.Type, Count: 1})
	}
	return z
}

func renderDNSListPage(a *appctx.App, w http.ResponseWriter, r *http.Request, domainRows []DomainZoneRow) {
	layout, _, err := web.BuildLayoutData(a, w, r, "DNS zone editor")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	var withZone []appctx.Domain
	var picks []web.DomainPick
	var zones []ZoneSummary
	total := 0
	// every zone is read once and a few at a time, one by one 2000 domains take 9 seconds
	type zoneInfo struct {
		count string
		sum   ZoneSummary
	}
	read := parallel.Map(domainRows, func(d DomainZoneRow) (z zoneInfo) {
		if !d.ZoneFileExists {
			return z
		}
		content, err := tenantfs.ReadFile(zoneFilePath(d.DomainURL))
		if err == nil {
			z.count = zoneRecords(string(content))
		}
		z.sum = summarizeZone(d.DomainURL, string(content))
		return z
	})
	for i, d := range domainRows {
		if d.ZoneFileExists {
			withZone = append(withZone, appctx.Domain{DomainURL: d.DomainURL})
			picks = append(picks, web.DomainPick{Domain: d.DomainURL, Detail: read[i].count})
			z := read[i].sum
			zones = append(zones, z)
			total += z.Records
		} else {
			note := "No zone file"
			if hasSubdomainLabel(d.DomainURL) {
				note = "Uses the main domain's zone"
			}
			picks = append(picks, web.DomainPick{Domain: d.DomainURL, Disabled: true, Note: note})
		}
	}
	zoneOf := make(map[string]any, len(zones))
	for _, z := range zones {
		zoneOf[z.Domain] = z
	}
	data := DNSPageData{LayoutData: layout, Domains: withZone, Picks: picks, Zones: zones, ZoneOf: zoneOf, ZoneRecords: total}
	for _, v := range web.Nameservers(a.Config, auth.UserContext(r)) {
		if v != "" {
			data.Nameservers = append(data.Nameservers, v)
		}
	}
	if err := dnsPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("DNS - list template render error: %v", err)
	}
}

func renderDNSTablePage(a *appctx.App, w http.ResponseWriter, r *http.Request, domain string, rows []ZoneRow, serial string, issues []HealthIssue, zoneDomains []appctx.Domain) {
	layout, _, err := web.BuildLayoutData(a, w, r, "Edit DNS zone")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	layout.BulkActions = dnsBulkActions(layout.T)
	data := DNSPageData{
		LayoutData: layout, Domain: domain, ViewMode: "table", Rows: rows,
		Serial: serial, Issues: issues, TotalRecords: len(rows), Domains: zoneDomains,
	}
	data.RecordTypes = allowedDNSRecordTypes(a.Config)
	data.EditTypes = editableRecordTypes(data.RecordTypes)
	data.EditableType = recordTypeSet(data.RecordTypes)
	if err := dnsPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("DNS - table template render error: %v", err)
	}
}

func renderDNSCodePage(a *appctx.App, w http.ResponseWriter, r *http.Request, domain, zoneContent string, issues []HealthIssue) {
	layout, _, err := web.BuildLayoutData(a, w, r, "Edit DNS file")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	data := DNSPageData{LayoutData: layout, Domain: domain, ViewMode: "code", ZoneContent: zoneContent, Issues: issues}
	if err := dnsPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("DNS - code template render error: %v", err)
	}
}
