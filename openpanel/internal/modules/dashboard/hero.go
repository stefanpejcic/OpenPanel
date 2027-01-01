package dashboard

import (
	"context"
	"encoding/json"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/emails"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/malwarescan"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/php"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/summary"
)

// Hero is the first thing the dashboard says: the worst problem, the next step of a new account, or that all is well
type Hero struct {
	Key   string // names the situation for tests and for "Not now"
	Tone  string // ok, warn or bad
	Art   string // the drawing, a file of the theme's static/img/art
	Title string
	Text  string
	Line  *HeroLine
	Links []HeroLink
	// Skip shows "Not now", which hides this one for a month
	Skip bool
}

// HeroLine is a short time or usage line, Pct is how far along it is
type HeroLine struct {
	From, FromSub, To, ToSub string
	Pct                      int
}

// HeroLink is a button, the first one is the main one
type HeroLink struct{ Text, Href string }

// heroSkipCookie lists the keys the user said "Not now" to, separated by dots
const heroSkipCookie = "hero_skip"

// heroInput is everything the sentence is picked from
type heroInput struct {
	t       i18n.Translator
	locale  string
	page    DashboardPageData
	domains []appctx.Domain
	sites   []UserWebsite
	facts   []summary.Fact
	states  map[string]string
	empty   bool // no website and no files in the docroot of any domain
	skipped []string
	latest  []summary.Summary // yesterday's and the day before's
	now     time.Time
}

// heroRule is one situation, nil when it's not the case
type heroRule func(in *heroInput) *Hero

// heroRules from the most urgent to the calmest
var heroRules = []heroRule{
	heroDiskFull, heroWebserverDown, heroDatabaseDown, heroPHPDown, heroSiteDown, heroSSLExpired, heroMalware, heroSuspended,
	heroNoDomain, heroDNS, heroNoSite,
	heroMailLimit, heroDisk, heroInodes, heroSSLSoon, heroMailbox, heroMemory, heroCron, heroVulnerable, heroBackup, heroPlanFull, heroPHPEnded,
	heroAttacks, heroVisitors, heroTwofa,
}

func pickHero(in *heroInput) *Hero {
	for _, rule := range heroRules {
		if h := rule(in); h != nil && !slices.Contains(in.skipped, h.Key) {
			return h
		}
	}
	return heroFine(in)
}

func (in *heroInput) can(feature string) bool { return in.page.UserAllowed[feature] }

// fact is the first one of a kind
func (in *heroInput) fact(kind string) (summary.Fact, bool) {
	i := slices.IndexFunc(in.facts, func(f summary.Fact) bool { return f.Kind == kind })
	if i < 0 {
		return summary.Fact{}, false
	}
	return in.facts[i], true
}

// worst is the one of a kind with the largest N, and how many there are
func (in *heroInput) worst(kind string) (worst summary.Fact, count int) {
	for _, f := range in.facts {
		if f.Kind != kind {
			continue
		}
		if count == 0 || f.N > worst.N {
			worst = f
		}
		count++
	}
	return worst, count
}

// links keeps the ones the account may open, feature "" is for everybody
func (in *heroInput) links(feature, text, href string, more ...string) []HeroLink {
	var out []HeroLink
	all := append([]string{feature, text, href}, more...)
	for i := 0; i+2 < len(all); i += 3 {
		if all[i] == "" || in.can(all[i]) {
			out = append(out, HeroLink{Text: in.t.Get(all[i+1]), Href: all[i+2]})
		}
	}
	return out
}

// upgrade is the button for a larger plan, only when the plan has one
func (in *heroInput) upgrade(text string) []HeroLink {
	if in.page.UpsellPlanName == "" || in.page.UpsellURL == "" {
		return nil
	}
	return []HeroLink{{Text: in.t.Get(text), Href: "/dashboard/upgrade"}}
}

func (in *heroInput) day(d time.Time) string {
	if strings.HasPrefix(strings.ToLower(in.locale), "en") {
		return d.Format("2 Jan")
	}
	return d.Format("2006-01-02")
}

func heroDiskFull(in *heroInput) *Hero {
	f, ok := in.fact("disk")
	if !ok || f.N < 98 {
		return nil
	}
	return &Hero{Key: "disk_full", Tone: "bad", Art: "files", Title: in.t.Get("The disk is full"),
		Text:  in.t.Get("Websites can't save anything, new emails are refused and backups stop. %(used)s of %(total)s is used.", "used", f.Text, "total", f.Total),
		Links: append(in.links("disk_usage", "See what takes the space", "/disk-usage/"), in.upgrade("Get more space")...)}
}

func heroDisk(in *heroInput) *Hero {
	f, ok := in.fact("disk")
	if !ok {
		return nil
	}
	return &Hero{Key: "disk", Tone: "warn", Art: "files", Title: in.t.Get("Disk is %(percent)s full", "percent", strconv.Itoa(f.N)+"%"),
		Text:  in.t.Get("When it fills up, websites can't save anything and new emails are refused."),
		Line:  &HeroLine{From: in.t.Get("Used"), FromSub: f.Text, To: in.t.Get("Plan"), ToSub: f.Total, Pct: f.N},
		Links: append(in.links("disk_usage", "See what takes the space", "/disk-usage/"), in.upgrade("Get more space")...)}
}

func heroInodes(in *heroInput) *Hero {
	f, ok := in.fact("inodes")
	if !ok {
		return nil
	}
	tone := "warn"
	if f.N >= 98 {
		tone = "bad"
	}
	return &Hero{Key: "inodes", Tone: tone, Art: "files", Title: in.t.Get("%(percent)s of the files limit is used", "percent", strconv.Itoa(f.N)+"%"),
		Text:  in.t.Get("When it's reached no new file can be saved, even with free disk space. Old cache is the usual reason."),
		Line:  &HeroLine{From: in.t.Get("Files"), FromSub: f.Text, To: in.t.Get("Limit"), ToSub: f.Total, Pct: f.N},
		Links: in.links("inodes", "Find folders with most files", "/inodes-explorer")}
}

var (
	heroWebservers = map[string]string{"apache": "Apache", "nginx": "Nginx", "openresty": "OpenResty", "openlitespeed": "OpenLiteSpeed", "litespeed": "LiteSpeed"}
	heroDatabases  = map[string]string{"mysql": "MySQL", "mariadb": "MariaDB", "percona": "Percona", "postgres": "PostgreSQL", "mongodb": "MongoDB"}
	heroOthers     = map[string]string{"redis": "Redis", "valkey": "Valkey", "memcached": "Memcached", "varnish": "Varnish", "elasticsearch": "Elasticsearch", "opensearch": "OpenSearch"}
)

// serviceName is how people know a container
func serviceName(name string) string {
	for _, m := range []map[string]string{heroWebservers, heroDatabases, heroOthers} {
		if s, ok := m[name]; ok {
			return s
		}
	}
	if v, ok := strings.CutPrefix(name, "php-fpm-"); ok {
		return "PHP " + v
	}
	return name
}

// down is the first stopped one, one that was never started isn't a problem
func (in *heroInput) down(of map[string]string) string {
	names := make([]string, 0, len(of))
	for name := range of {
		if in.states[name] == "exited" {
			names = append(names, name)
		}
	}
	slices.Sort(names)
	if len(names) == 0 {
		return ""
	}
	return names[0]
}

func (in *heroInput) startLinks(name string) []HeroLink {
	start := in.t.Get("Start %(name)s", "name", serviceName(name))
	switch {
	case in.can("services"):
		return []HeroLink{{Text: start, Href: "/services"}}
	case in.can("docker"):
		return append([]HeroLink{{Text: start, Href: "/containers"}}, HeroLink{Text: in.t.Get("See the log"), Href: "/containers/logs"})
	}
	return nil
}

func heroWebserverDown(in *heroInput) *Hero {
	name := in.down(heroWebservers)
	if name == "" || len(in.domains) == 0 {
		return nil
	}
	return &Hero{Key: "web_down", Tone: "bad", Art: "websites", Title: in.t.Get("Your websites are down"),
		Text: in.t.Get("%(name)s is stopped, visitors see an error until it runs again.", "name", serviceName(name)), Links: in.startLinks(name)}
}

func heroDatabaseDown(in *heroInput) *Hero {
	name := in.down(heroDatabases)
	if name == "" {
		return nil
	}
	return &Hero{Key: "db_down", Tone: "bad", Art: "databases", Title: in.t.Get("The database is stopped"),
		Text: in.t.Get("Websites that use %(name)s show an error until it runs again.", "name", serviceName(name)), Links: in.startLinks(name)}
}

func heroPHPDown(in *heroInput) *Hero {
	used := map[string]string{}
	for _, d := range in.domains {
		if d.PHPVersion != "" {
			used["php-fpm-"+d.PHPVersion] = ""
		}
	}
	name := in.down(used)
	if name == "" {
		return nil
	}
	return &Hero{Key: "php_down", Tone: "bad", Art: "php", Title: in.t.Get("%(name)s is stopped", "name", serviceName(name)),
		Text: in.t.Get("Websites that use it show an error until it runs again."), Links: in.startLinks(name)}
}

// heroSiteDown is for apps that run on their own, like Node.js
func heroSiteDown(in *heroInput) *Hero {
	for _, s := range in.page.Websites {
		if !s.Suspended && s.State == "exited" {
			return &Hero{Key: "site_down", Tone: "bad", Art: "websites", Title: in.t.Get("%(name)s is down", "name", s.Name),
				Text: in.t.Get("The app is stopped, visitors see an error until it runs again."), Links: []HeroLink{{Text: in.t.Get("Start the app"), Href: s.Href}}}
		}
	}
	return nil
}

func heroSuspended(in *heroInput) *Hero {
	for _, s := range in.page.Websites {
		if s.Suspended {
			return &Hero{Key: "suspended", Tone: "warn", Art: "websites", Title: in.t.Get("%(name)s is suspended", "name", s.Name),
				Text: in.t.Get("Visitors see a notice instead of the website."), Links: in.links("domains", "See your domains", "/domains")}
		}
	}
	return nil
}

func (in *heroInput) certificate(expired bool) *summary.Fact {
	var out *summary.Fact
	for _, f := range in.facts {
		if f.Kind == "ssl" && f.At.Before(in.now) == expired && (out == nil || f.At.Before(out.At)) {
			out = &f
		}
	}
	return out
}

func (in *heroInput) sslLinks() []HeroLink {
	return in.links("ssl", "Fix SSL", "/domains/ssl", "dns", "See the DNS records", "/domains/edit-dns-zone")
}

func heroSSLExpired(in *heroInput) *Hero {
	f := in.certificate(true)
	if f == nil {
		return nil
	}
	return &Hero{Key: "ssl_expired", Tone: "bad", Art: "security", Title: in.t.Get("Visitors get a security warning"),
		Text:  in.t.Get("The certificate of %(name)s expired. It couldn't renew, usually because the domain points to another server.", "name", f.Name),
		Line:  &HeroLine{From: in.t.Get("Expired"), FromSub: in.day(f.At), To: in.t.Get("Today"), ToSub: in.day(in.now), Pct: 100},
		Links: in.sslLinks()}
}

func heroSSLSoon(in *heroInput) *Hero {
	f := in.certificate(false)
	if f == nil {
		return nil
	}
	title := in.t.Get("A certificate expires in %(days)s days", "days", strconv.Itoa(f.N))
	if f.N < 2 {
		title = in.t.Get("A certificate is about to expire")
	}
	return &Hero{Key: "ssl", Tone: "warn", Art: "security", Title: title,
		Text:  in.t.Get("%(name)s couldn't renew it, usually because the domain points to another server.", "name", f.Name),
		Line:  &HeroLine{From: in.t.Get("Should have renewed"), FromSub: in.day(f.At.AddDate(0, 0, -30)), To: in.t.Get("Expires"), ToSub: in.day(f.At), Pct: min(100, max(0, 100-f.N*100/30))},
		Links: in.sslLinks()}
}

func heroMalware(in *heroInput) *Hero {
	f, ok := in.fact("malware")
	if !ok {
		return nil
	}
	title := in.t.Get("Malware in %(count)s files", "count", strconv.Itoa(f.N))
	if f.N == 1 {
		title = in.t.Get("Malware in one file")
	}
	return &Hero{Key: "malware", Tone: "bad", Art: "security", Title: title,
		Text:  in.t.Get("Found on %(day)s and locked away, so it can't run. Check if a website needs a clean copy of those files.", "day", in.day(f.At)),
		Links: in.links("malware_scan", "See the files", "/malware-scanner/quarantine", "backups", "Restore a backup", "/backups")}
}

func heroNoDomain(in *heroInput) *Hero {
	if !in.can("domains") || len(in.domains) > 0 {
		return nil
	}
	text := in.t.Get("Your website can go live here as soon as you have one.")
	if in.page.IPAddress != "" {
		text = in.t.Get("Point it to %(ip)s and your website can go live here.", "ip", in.page.IPAddress)
	}
	return &Hero{Key: "no_domain", Tone: "ok", Art: "domains", Title: in.t.Get("Add your first domain"), Text: text, Links: in.links("domains", "Add a domain", "/domains/new")}
}

// heroDNS is only for an account that's still being set up, later a domain can be elsewhere on purpose
func heroDNS(in *heroInput) *Hero {
	f, ok := in.fact("dns")
	if !ok || !in.empty {
		return nil
	}
	return &Hero{Key: "dns", Tone: "warn", Art: "domains", Title: in.t.Get("%(name)s points to another server", "name", f.Name),
		Text:  in.t.Get("Visitors don't see what is on this account yet. Point it to %(ip)s, a change of DNS can take up to a day.", "ip", in.page.IPAddress),
		Links: in.links("dns", "See the DNS records", "/domains/edit-dns-zone", "domains", "See your domains", "/domains")}
}

func heroNoSite(in *heroInput) *Hero {
	if !in.empty || !in.page.ShowSites || len(in.domains) == 0 {
		return nil
	}
	links := in.links("wordpress", "Install WordPress", "/wordpress/install", "filemanager", "Upload files", "/files")
	return &Hero{Key: "no_site", Tone: "ok", Art: "websites", Title: in.t.Get("%(name)s is ready for a website", "name", in.domains[0].DomainURL),
		Text: in.t.Get("Install WordPress in about a minute or upload your own files."), Links: links}
}

func heroMailLimit(in *heroInput) *Hero {
	f, ok := in.fact("mail_limit")
	if !ok || !f.At.After(in.now) {
		return nil
	}
	return &Hero{Key: "mail_limit", Tone: "warn", Art: "emails", Title: in.t.Get("Emails wait until %(time)s", "time", f.At.Format("15:04")),
		Text:  in.t.Get("All %(count)s emails for this hour were sent. New ones are refused until then.", "count", strconv.Itoa(f.N)),
		Links: append(in.links("email_track", "See who sends them", "/emails/track"), in.upgrade("Get a higher limit")...)}
}

func heroMailbox(in *heroInput) *Hero {
	f, n := in.worst("mailbox")
	if n == 0 {
		return nil
	}
	return &Hero{Key: "mailbox", Tone: "warn", Art: "emails", Title: in.t.Get("%(name)s is %(percent)s full", "name", f.Name, "percent", strconv.Itoa(min(f.N, 100))+"%"),
		Text: in.t.Get("New mail is refused when it fills up."), Links: in.links("emails", "Give it more space", "/emails", "webmail", "Open the mailbox", "/webmail/")}
}

func heroMemory(in *heroInput) *Hero {
	f, n := in.worst("oom")
	if n == 0 {
		return nil
	}
	art := "services"
	switch {
	case heroDatabases[f.Name] != "":
		art = "databases"
	case heroWebservers[f.Name] != "":
		art = "websites"
	case strings.HasPrefix(f.Name, "php-fpm-"):
		art = "php"
	case heroOthers[f.Name] != "":
		art = "cache"
	}
	return &Hero{Key: "memory", Tone: "warn", Art: art, Title: in.t.Get("%(name)s ran out of memory", "name", serviceName(f.Name)),
		Text:  in.t.Get("It happened %(count)s times in the last day. It started again by itself, but websites can be slow or down for a moment.", "count", strconv.Itoa(f.N)),
		Links: append(in.links("docker", "Give it more memory", "/containers", "usage", "See the usage", "/server/usage"), in.upgrade("See larger plans")...)}
}

func heroCron(in *heroInput) *Hero {
	f, n := in.worst("cron")
	if n == 0 {
		return nil
	}
	return &Hero{Key: "cron", Tone: "warn", Art: "cron", Title: in.t.Get("A scheduled task failed %(count)s times", "count", strconv.Itoa(f.N)),
		Text: in.t.Get("%(name)s didn't finish once in the last day.", "name", f.Name), Links: in.links("crons", "See the log", "/cronjobs/logs", "crons", "See the task", "/cronjobs")}
}

func heroVulnerable(in *heroInput) *Hero {
	f, n := in.worst("vuln")
	if n == 0 {
		return nil
	}
	title := in.t.Get("%(name)s has known security holes", "name", f.Name)
	return &Hero{Key: "vuln", Tone: "warn", Art: "websites", Title: title, Text: in.t.Get("Update %(names)s to close them.", "names", f.Text),
		Links: in.links("wordpress", "Update the website", "/website?domain="+url.QueryEscape(f.Name))}
}

func heroBackup(in *heroInput) *Hero {
	f, ok := in.fact("backup")
	if !ok {
		return nil
	}
	return &Hero{Key: "backup", Tone: "warn", Art: "backups", Title: in.t.Get("No backup for %(days)s days", "days", strconv.Itoa(f.N)),
		Text:  in.t.Get("What changed since then can't be brought back if something breaks."),
		Line:  &HeroLine{From: in.t.Get("Last backup"), FromSub: in.day(f.At), To: in.t.Get("Today"), ToSub: in.day(in.now), Pct: 100},
		Links: in.links("backups", "See the backups", "/backups")}
}

// heroPlanFull only shows up when a larger plan would help, otherwise there's nothing the user can do about it
func heroPlanFull(in *heroInput) *Hero {
	if in.page.UpgradePlanName == "" {
		return nil
	}
	titles := map[string]string{"websites": "%(used)s of %(limit)s websites are used", "domains": "%(used)s of %(limit)s domains are used", "databases": "%(used)s of %(limit)s databases are used",
		"emails": "%(used)s of %(limit)s email accounts are used", "ftp": "%(used)s of %(limit)s FTP accounts are used"}
	art := map[string]string{"websites": "websites", "domains": "domains", "databases": "databases", "emails": "emails", "ftp": "files"}
	for _, p := range in.page.PlanTiles() {
		if p.Limit > 0 && p.Used >= p.Limit {
			return &Hero{Key: "plan_full", Tone: "warn", Art: art[p.Key], Title: in.t.Get(titles[p.Key], "used", strconv.Itoa(p.Used), "limit", strconv.Itoa(p.Limit)),
				Text: in.t.Get("%(plan)s has higher limits.", "plan", in.page.UpgradePlanName), Links: in.upgrade("See larger plans")}
		}
	}
	return nil
}

func heroPHPEnded(in *heroInput) *Hero {
	version, ended, count := "", time.Time{}, 0
	for _, d := range in.domains {
		at, ok := php.SupportEnded(d.PHPVersion)
		if !ok {
			continue
		}
		if version == "" || at.Before(ended) {
			version, ended, count = d.PHPVersion, at, 0
		}
		if d.PHPVersion == version {
			count++
		}
	}
	if version == "" || !in.can("php") {
		return nil
	}
	text := in.t.Get("%(count)s domains still use it. Try a newer version, most websites work without changes.", "count", strconv.Itoa(count))
	if count == 1 {
		text = in.t.Get("One domain still uses it. Try a newer version, most websites work without changes.")
	}
	return &Hero{Key: "php_ended", Tone: "warn", Art: "php", Title: in.t.Get("PHP %(version)s is no longer supported by php.net", "version", version), Text: text,
		Line:  &HeroLine{From: in.t.Get("Support ended"), FromSub: ended.Format("2006-01-02"), To: in.t.Get("Today"), ToSub: in.now.Format("2006-01-02"), Pct: 100},
		Links: in.links("php", "Change the version", "/php/domains"), Skip: true}
}

func heroAttacks(in *heroInput) *Hero {
	if len(in.latest) == 0 || in.latest[0].TotalBlocked() < 100 {
		return nil
	}
	s := in.latest[0]
	return &Hero{Key: "attacks", Tone: "ok", Art: "security", Title: in.t.Get("%(count)s attacks blocked yesterday", "count", s.Num(s.TotalBlocked())),
		Text: in.t.Get("There is nothing you need to do."), Links: in.links("summary", "See what was blocked", "/dashboard/summary")}
}

func heroVisitors(in *heroInput) *Hero {
	if len(in.latest) < 2 {
		return nil
	}
	n, before := in.latest[0].TotalVisitors(), in.latest[1].TotalVisitors()
	if before == 0 || n < 200 || n < 2*before {
		return nil
	}
	return &Hero{Key: "visitors", Tone: "ok", Art: "stats", Title: in.t.Get("Twice as many visitors as the day before"),
		Text: in.t.Get("%(count)s people came yesterday.", "count", in.latest[0].Num(n)), Links: in.links("summary", "See the day", "/dashboard/summary")}
}

func heroTwofa(in *heroInput) *Hero {
	if in.page.TwofaEnabled || !in.can("twofa") {
		return nil
	}
	return &Hero{Key: "twofa", Tone: "ok", Art: "accounts", Title: in.t.Get("Your password is the only lock"),
		Text: in.t.Get("Add a code from your phone, so a stolen password isn't enough to get in."), Links: in.links("twofa", "Turn on 2FA", "/account/2fa"), Skip: true}
}

// heroFine is the calm state, it only claims what was checked
func heroFine(in *heroInput) *Hero {
	var say []string
	if f, ok := in.fact("backup_ok"); ok {
		say = append(say, in.t.Get("Last backup was on %(day)s.", "day", in.day(f.At)))
	}
	if _, ok := in.fact("ssl_ok"); ok {
		say = append(say, in.t.Get("All certificates are valid."))
	}
	if len(say) == 0 {
		say = append(say, in.t.Get("There is nothing you need to do."))
	}
	art := "websites"
	if !in.page.ShowSites {
		art = "services"
		for _, x := range [][2]string{{"emails", "emails"}, {"mysql", "databases"}, {"postgresql", "databases"}, {"mongodb", "databases"}, {"domains", "domains"}, {"ftp", "files"}} {
			if in.can(x[0]) {
				art = x[1]
				break
			}
		}
	}
	return &Hero{Key: "fine", Tone: "ok", Art: art, Title: in.t.Get("Everything is running"), Text: strings.Join(say, " ")}
}

// buildHero gathers what the rules need, the page never waits for the slow checks
func buildHero(a *appctx.App, r *http.Request, page DashboardPageData, d DashboardData, userID int, userContext string) *Hero {
	ctx := r.Context()
	u := summary.Account{ID: userID, Username: page.CurrentUsername, Context: userContext, Allowed: page.UserAllowed, Domains: d.Domains}
	in := &heroInput{t: page.T, locale: page.Lang, page: page, domains: d.Domains, sites: d.UserWebsites, now: time.Now(), states: containerStates(ctx, a, userContext)}
	in.empty = countedSites(d.UserWebsites) == 0 && len(d.Domains) > 0 && !anyFiles(userContext, d.Domains)
	if c, err := r.Cookie(heroSkipCookie); err == nil {
		in.skipped = strings.Split(c.Value, ".")
	}
	if a.Cache != nil {
		in.facts, _ = cache.Memoize(ctx, a.Cache, "dashboard_hero:"+page.CurrentUsername, time.Minute, func() ([]summary.Fact, error) { return summary.Now(ctx, a, u), nil })
		in.facts = append(slices.Clone(in.facts), slowFacts(ctx, a, u, page.IPAddress, in.empty)...)
	}
	if malwarescan.QuarantineCount(userContext) == 0 {
		// deleted or put back since the scan
		in.facts = slices.DeleteFunc(in.facts, func(f summary.Fact) bool { return f.Kind == "malware" })
	}
	if page.UserAllowed["summary"] {
		for i, date := range summary.Dates(page.CurrentUsername) {
			if i > 1 || date != in.now.AddDate(0, 0, -1-i).Format("2006-01-02") {
				break
			}
			s, ok := summary.Load(page.CurrentUsername, date)
			if !ok {
				break
			}
			in.latest = append(in.latest, s)
		}
	}
	return pickHero(in)
}

// slowAnswer is the last result of the checks that take seconds
type slowAnswer struct {
	At    time.Time      `json:"at"`
	Facts []summary.Fact `json:"facts"`
}

// heroRunning has the accounts whose slow checks are running now
var heroRunning sync.Map

// slowFacts returns the last answer at once and gets a new one in the background when it's older than five minutes
func slowFacts(ctx context.Context, a *appctx.App, u summary.Account, ip string, empty bool) []summary.Fact {
	key := cache.KeyPrefix + "dashboard_hero_slow:" + u.Username
	var last slowAnswer
	if raw, err := a.Cache.Raw().Get(ctx, key).Bytes(); err == nil {
		_ = json.Unmarshal(raw, &last)
	}
	if time.Since(last.At) < 5*time.Minute {
		return last.Facts
	}
	if _, busy := heroRunning.LoadOrStore(u.Username, true); !busy {
		go func() {
			defer heroRunning.Delete(u.Username)
			bg, cancel := context.WithTimeout(context.WithoutCancel(ctx), 90*time.Second)
			defer cancel()
			now := slowAnswer{At: time.Now(), Facts: summary.NowSlow(bg, a, u)}
			if u.Allowed["emails"] {
				if limit, at := emails.HourLimitHit(bg, u.Username); limit > 0 {
					now.Facts = append(now.Facts, summary.Fact{Kind: "mail_limit", N: limit, At: at})
				}
			}
			if empty && pointsElsewhere(bg, u.Domains[0].DomainURL, ip) {
				now.Facts = append(now.Facts, summary.Fact{Kind: "dns", Name: u.Domains[0].DomainURL})
			}
			if raw, err := json.Marshal(now); err == nil {
				a.Cache.Raw().Set(bg, key, raw, time.Hour)
			}
		}()
	}
	return last.Facts
}

// pointsElsewhere is true when the domain has an address and it's neither ours nor Cloudflare's
func pointsElsewhere(ctx context.Context, domain, ip string) bool {
	if ip == "" {
		return false
	}
	lctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	found, err := net.DefaultResolver.LookupNetIP(lctx, "ip4", domain)
	return err == nil && elsewhere(found, ip)
}

func elsewhere(found []netip.Addr, ip string) bool {
	for _, a := range found {
		if a.Unmap().String() == ip || reqip.IsCloudflare(a) {
			return false
		}
	}
	return len(found) > 0
}

// anyFiles is true when a domain's docroot has something in it, a website doesn't have to be in the site list
func anyFiles(userContext string, domains []appctx.Domain) bool {
	for _, d := range domains {
		rel, ok := strings.CutPrefix(d.Docroot, "/var/www/html/")
		if !ok || strings.Contains(rel, "..") {
			continue
		}
		entries, err := tenantfs.ReadDir("/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/" + rel)
		if err != nil {
			continue
		}
		for _, e := range entries {
			if !strings.HasPrefix(e.Name(), ".") {
				return true
			}
		}
	}
	return false
}
