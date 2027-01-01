package dashboard

import (
	"context"
	"html/template"
	"net/http"
	"net/url"
	"slices"
	"sort"
	"strconv"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/traffic"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/domains"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/summary"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// HowToTopic mirrors one entry of how_to_topics.
type HowToTopic struct {
	Link  string
	Title string
}

// CustomSectionItem is a link the admin added, it embeds SectionItem so Tools draws it like the others
type CustomSectionItem struct {
	SectionItem
	// URL is only read by the external themes
	URL string
}

// DashboardPageData is everything dashboard.html and its includes need, combining the shared app-shell data (web.LayoutData) with dashboard()'s own render_template kwargs
type DashboardPageData struct {
	web.LayoutData

	Sections       []Section
	View           string // "overview" or "tools", rendered server-side so the page doesn't jump on load
	TourShow       bool
	OnboardingShow bool
	OnboardingSkip OnboardingSkip

	BackupsAdminManaged bool

	CustomMessage template.HTML

	CustomSectionTitle    string
	CustomSectionItems    []CustomSectionItem
	CustomSectionPosition string

	TwofaEnabled       bool
	TwofaNag           string
	TwofaStatusMessage template.HTML

	IPAddress string
	LastIP    string
	// IPCountyFlag is only read by the external themes
	IPCountyFlag string
	// LastCountry is the flag file name, empty when unknown or flags are off
	LastCountry string
	// LastLoginAgo is LastLoginTime as "2 hours ago"
	LastLoginAgo, LastLoginTime string
	NS1, NS2, NS3, NS4          string

	HowToGuides       string
	HowToTopics       []HowToTopic
	KnowledgeBaseLink string

	UserWebsitesCount int
	MainDomainsCount  int
	// Websites is the newest few sites for the Overview's websites card
	Websites   []DashboardSite
	HasTraffic bool
	// HourTile is set when the last answer had an hourly limit, so the tile has its place from the start
	HourTile bool
	// ShowSites is false on plans without sites, AltList then fills that card
	ShowSites  bool
	AltList    *DashboardList
	Quick      *QuickForms
	DBUsage    int
	EmailCount int
	FTPCount   int

	WebsitesLimit int
	DomainsLimit  int
	DBLimit       int
	EmailLimit    int
	FTPLimit      int

	// LimitReached is true when something is at its plan limit, the upgrade fields are only set when there's an upsell plan
	LimitReached    bool
	UpgradePlanName string
	UpgradeURL      string

	// Hero is only filled in for themes that draw it
	Hero *Hero
}

// twofaStatusMessage builds the "2FA is <b>{status}</b> for your account." message, translating status through the same "enabled"/"disabled" catalog keys twofa_settings.html already uses
func twofaStatusMessage(t i18n.Translator, enabled bool) template.HTML {
	status := t.Get("disabled")
	if enabled {
		status = t.Get("enabled")
	}
	msg := t.Get("2FA is <b>{status}</b> for your account.")
	return template.HTML(strings.Replace(msg, "{status}", status, 1)) //nolint:gosec // msg is a translation-catalog string plus a translated status word, not user input
}

// DashboardSite is one row of the Overview's websites card
type DashboardSite struct {
	Name, Type, PHP, Href string
	Kit                   string // web.ThemeClassic or web.ThemeModern, which icon set TileIcon returns
	Suspended             bool
	// Service and Port are set for apps in their own container, State is its podman state when known
	Service, Port, State string
	Domain               string
	Traffic              *traffic.Graph
}

// Tile is the op_icon name and hue of the site's type tile
func (s DashboardSite) Tile() (icon, hue string) {
	switch s.Type {
	case "WordPress":
		return "wordpress", "green"
	case "Node.js":
		return "terminal", "green"
	case "Python":
		return "terminal", "yellow"
	case "Ruby":
		return "terminal", "red"
	case "Java":
		return "terminal", "orange"
	case ".NET":
		return "terminal", "indigo"
	case "PHP":
		return "php", "purple"
	case "n8n", "Docker":
		return "box", "cyan"
	case "Website Builder":
		return "layout", "indigo"
	}
	return "apps", "blue"
}

// plannerTileIcon is the classic theme's Remix icon for the site's type
func (s DashboardSite) plannerTileIcon() string {
	switch s.Type {
	case "WordPress":
		return "ri-wordpress-line"
	case "Node.js":
		return "ri-nodejs-line"
	case "Java":
		return "ri-java-line"
	case ".NET":
		return "ri-code-box-line"
	case "Python", "Ruby":
		return "ri-terminal-box-line"
	case "PHP":
		return "ri-php-line"
	case "n8n", "Docker":
		return "ri-box-3-line"
	case "Website Builder":
		return "ri-layout-line"
	}
	return "ri-global-line"
}

// TileIcon is the site type's icon, an op_icon name in Modern and a Remix class in the classic theme
func (s DashboardSite) TileIcon() string {
	i, _ := s.Tile()
	return web.ByKit(s.Kit, i, s.plannerTileIcon())
}

// TileHue is the tile colour Modern uses
func (s DashboardSite) TileHue() string { _, h := s.Tile(); return h }

// RunsOn is the PHP version, or the runtime for apps in their own container
func (s DashboardSite) RunsOn() string {
	if s.PHP != "" {
		return "PHP " + s.PHP
	}
	if s.Service != "" {
		if s.Port != "" {
			return s.Service + ":" + s.Port
		}
		return s.Service
	}
	return s.Type
}

// StateLabel is Running or Stopped for a container app, empty when the state is unknown
func (s DashboardSite) StateLabel() string {
	switch s.State {
	case "":
		return ""
	case "running":
		return "Running"
	}
	return "Stopped"
}

// dashboardSites keeps the six busiest sites by the latest daily summary, newest first on a tie, and marks the ones whose domain is suspended
func dashboardSites(ctx context.Context, a *appctx.App, username, userContext, kit string, sites []UserWebsite) []DashboardSite {
	sites = byTraffic(sites, siteRequests(username))
	if len(sites) > 6 {
		sites = sites[:6]
	}
	rows := make([]DashboardSite, 0, len(sites))
	var states containerList
	for _, s := range sites {
		php := s.PHPVersion
		row := DashboardSite{
			Name: s.SiteName, Type: siteTypeLabel(s.Type), Kit: kit,
			Href:      "/website?domain=" + url.QueryEscape(s.SiteName),
			Suspended: s.DomainURL != "" && domains.IsSuspended(ctx, a, s.DomainURL),
			Domain:    s.DomainURL, Traffic: traffic.ForSite(s.SiteName, s.DomainURL),
		}
		// apps in their own runtime container don't use the domain's PHP version
		if ownContainer(s.Type) {
			php = ""
			if s.Container != "" {
				row.Service, row.Port = strings.ToLower(s.Container), s.Ports
				if states.States == nil {
					states = containerStates(ctx, a, userContext)
				}
				row.State = states.States[row.Service]
				// stopping an app in the panel removes its container
				if row.State == "" && states.OK {
					row.State = "stopped"
				}
			}
		}
		row.PHP = php
		rows = append(rows, row)
	}
	return rows
}

// ownContainer is true for site types that run in their own container instead of the domain's PHP
func ownContainer(siteType string) bool {
	t := strings.ToLower(siteType)
	return slices.ContainsFunc([]string{"node", "python", "ruby", "java", "dotnet", "n8n", "docker"}, func(s string) bool { return strings.Contains(t, s) })
}

// containerList is the account's containers, OK is false when podman didn't answer and nothing can be said about them
type containerList struct {
	OK     bool              `json:"ok"`
	States map[string]string `json:"states"`
}

// containerStates is one podman ps for all of the account's containers, name to state, cached 30s
func containerStates(ctx context.Context, a *appctx.App, userContext string) containerList {
	none := containerList{States: map[string]string{}}
	if userContext == "" || a.Cache == nil {
		return none
	}
	list, err := cache.Memoize(ctx, a.Cache, "dashboard_containers:"+userContext, 30*time.Second, func() (containerList, error) {
		// a visitor who leaves the page must not get "no answer" cached
		pctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
		defer cancel()
		cs, err := podmanmanager.ListContainers(pctx, userContext, true)
		if err != nil {
			return none, nil //nolint:nilerr // OK stays false
		}
		out := containerList{OK: true, States: map[string]string{}}
		for _, c := range cs {
			state := strings.ToLower(c.State)
			out.States[strings.ToLower(c.Name())] = state
			// the compose file can give a container another name than its service
			if svc := strings.ToLower(c.Labels["com.docker.compose.service"]); svc != "" && out.States[svc] == "" {
				out.States[svc] = state
			}
		}
		return out, nil
	})
	if err != nil || list.States == nil {
		return none
	}
	return list
}

// timeAgo turns a "2006-01-02 15:04:05" login time into "2 hours ago" using the base.html relative-date strings
func timeAgo(t i18n.Translator, stamp string, now time.Time) string {
	then, err := time.ParseInLocation("2006-01-02 15:04:05", strings.TrimSpace(stamp), time.Local)
	if err != nil {
		return ""
	}
	d := max(now.Sub(then), 0)
	unit := func(n int, one, many string) string {
		if n == 1 {
			return t.Get(one)
		}
		return strings.Replace(t.Get(many), "%%(n)s", strconv.Itoa(n), 1)
	}
	switch {
	case d < time.Minute:
		return unit(max(int(d.Seconds()), 1), "1 second ago", "%%(n)s seconds ago")
	case d < time.Hour:
		return unit(int(d.Minutes()), "1 minute ago", "%%(n)s minutes ago")
	case d < 24*time.Hour:
		return unit(int(d.Hours()), "1 hour ago", "%%(n)s hours ago")
	case d < 7*24*time.Hour:
		return unit(int(d.Hours()/24), "1 day ago", "%%(n)s days ago")
	case d < 30*24*time.Hour:
		return unit(int(d.Hours()/24/7), "1 week ago", "%%(n)s weeks ago")
	case d < 365*24*time.Hour:
		return unit(int(d.Hours()/24/30), "1 month ago", "%%(n)s months ago")
	}
	return unit(int(d.Hours()/24/365), "1 year ago", "%%(n)s years ago")
}

// siteTypeLabel turns the stored site type into the product name people know
func siteTypeLabel(t string) string {
	names := map[string]string{"wordpress": "WordPress", "nodejs": "Node.js", "python": "Python", "ruby": "Ruby", "java": "Java", "dotnet": ".NET", "n8n": "n8n",
		"php": "PHP", "drupal": "Drupal", "joomla": "Joomla", "websitebuilder": "Website Builder", "website builder": "Website Builder", "docker": "Docker"}
	if n, ok := names[strings.ToLower(strings.TrimSpace(t))]; ok {
		return n
	}
	if t == "" {
		return t
	}
	return strings.ToUpper(t[:1]) + t[1:]
}

// dashboardView picks the open view from ?view= or the dashboard_view cookie, overview by default
func dashboardView(r *http.Request) string {
	ok := func(v string) bool { return v == "overview" || v == "tools" }
	if v := r.URL.Query().Get("view"); ok(v) {
		return v
	}
	if c, err := r.Cookie("dashboard_view"); err == nil && ok(c.Value) {
		return c.Value
	}
	return "overview"
}

// PlanTile is one usage tile on the Overview view
type PlanTile struct {
	// Key names the tile for tests and links: websites, domains, databases, emails, ftp
	Key, Label, Href, Icon string
	Used, Limit, Pct       int
}

// PlanTiles feeds the Overview tiles, a limit of 0 means unlimited
func (d DashboardPageData) PlanTiles() []PlanTile {
	allowed := d.UserAllowed
	tile := func(key, label, href, icon string, used, limit int) PlanTile {
		t := PlanTile{Key: key, Label: d.T.Get(label), Href: href, Icon: icon, Used: used, Limit: limit}
		if limit > 0 {
			t.Pct = min(100, used*100/limit)
		}
		return t
	}
	var tiles []PlanTile
	if sitesAllowed(allowed) {
		tiles = append(tiles, tile("websites", "Websites", "/sites", web.ByKit(d.ThemeKit, "browser", "ri-window-line"), d.UserWebsitesCount, d.WebsitesLimit))
	}
	if allowed["domains"] {
		tiles = append(tiles, tile("domains", "Domains", "/domains", web.ByKit(d.ThemeKit, "globe", "ri-global-line"), d.MainDomainsCount, d.DomainsLimit))
	}
	if allowed["mysql"] || allowed["postgresql"] {
		href := "/postgresql"
		if allowed["mysql"] {
			href = "/mysql"
		}
		tiles = append(tiles, tile("databases", "Databases", href, web.ByKit(d.ThemeKit, "db", "ri-database-2-line"), d.DBUsage, d.DBLimit))
	}
	if allowed["emails"] {
		tiles = append(tiles, tile("emails", "Email accounts", "/emails", web.ByKit(d.ThemeKit, "mail", "ri-mail-line"), d.EmailCount, d.EmailLimit))
	}
	if allowed["ftp"] {
		tiles = append(tiles, tile("ftp", "FTP accounts", "/ftp", web.ByKit(d.ThemeKit, "ftp", "ri-folder-shared-line"), d.FTPCount, d.FTPLimit))
	}
	return tiles
}

// QuickActions is a fixed pick of common tools for the Overview, or the first usable item of each section when the plan has few of them
func (d DashboardPageData) QuickActions() []SectionItem {
	var out []SectionItem
	for _, href := range []string{"/files", "/phpmyadmin", "/domains/edit-dns-zone", "/domains/ssl", "/cronjobs", "/backups", "/webmail/"} {
	find:
		for _, s := range d.Sections {
			for _, it := range s.Items {
				if it.Href == href && !it.Disabled {
					out = append(out, it)
					break find
				}
			}
		}
	}
	if len(out) >= 3 {
		return out
	}
	out = nil
	for _, s := range d.Sections {
		for _, it := range s.Items {
			if !it.Disabled {
				out = append(out, it)
				break
			}
		}
		if len(out) == 8 {
			break
		}
	}
	return out
}

// DomainsFull is true when the plan's domain limit is used up, 0 means unlimited
func (d DashboardPageData) DomainsFull() bool {
	return d.DomainsLimit > 0 && d.MainDomainsCount >= d.DomainsLimit
}

// SitesFull is true when the plan's website limit is used up, 0 means unlimited
func (d DashboardPageData) SitesFull() bool {
	return d.WebsitesLimit > 0 && d.UserWebsitesCount >= d.WebsitesLimit
}

// siteRequests is each site's request count from the newest saved daily summary, empty when there's none yet
func siteRequests(username string) map[string]int {
	out := map[string]int{}
	if username == "" {
		return out
	}
	dates := summary.Dates(username)
	if len(dates) == 0 {
		return out
	}
	if s, ok := summary.Load(username, dates[0]); ok {
		for _, w := range s.Websites {
			out[w.Name] = w.Requests
		}
	}
	return out
}

// byTraffic sorts sites by requests, the input order (newest first) breaks ties
func byTraffic(sites []UserWebsite, req map[string]int) []UserWebsite {
	out := append([]UserWebsite(nil), sites...)
	sort.SliceStable(out, func(i, j int) bool { return req[out[i].SiteName] > req[out[j].SiteName] })
	return out
}
