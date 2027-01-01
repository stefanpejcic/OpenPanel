package dashboard

import (
	"context"
	"encoding/json"
	"io/fs"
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
	"gist.github.com/stefanpejcic/openpanel/internal/core/webserver"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/domains"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/emails"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/malwarescan"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/mysql"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/php"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/summary"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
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
	// More is what else is wrong, MoreCount also counts the ones the list has no room for
	More      []HeroItem
	MoreCount int

	service string // the container it's about, so one service isn't named twice
	rest    int    // how many of the same kind weren't built
}

// HeroItem is one more problem in the list under the sentence, Href is empty when the plan has no page for it
type HeroItem struct{ Title, Href string }

// MoreRest is how many more there are after the list
func (h Hero) MoreRest() int { return h.MoreCount - len(h.More) }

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
	t          i18n.Translator
	locale     string
	page       DashboardPageData
	domains    []appctx.Domain
	sites      []UserWebsite
	facts      []summary.Fact
	containers containerList
	webserver  string // WEB_SERVER and MYSQL_TYPE of the account, empty when unknown
	database   string
	empty      bool // no website and no files in the docroot of any domain
	skipped    []string
	latest     []summary.Summary // yesterday's and the day before's
	now        time.Time
	phpEnded   func(version string) (time.Time, bool)
	// these read files and are only asked about a service or a site that isn't running
	hasDatabases func(server string) bool
	suspended    func(domain string) bool
	// starting is true right after the first domain, its web server and PHP are downloaded and started then
	starting func() bool
	// suspendedBy is "admin" or "user" by domain, for the websites on the page
	suspendedBy map[string]string
}

// heroRule is one situation, find returns nothing when it's not the case and the worst one first when there are more
type heroRule struct {
	problem bool // counted under the sentence, the others are steps, suggestions and good news
	find    func(in *heroInput) []*Hero
}

func problem(f func(in *heroInput) *Hero) heroRule    { return heroRule{true, one(f)} }
func problems(f func(in *heroInput) []*Hero) heroRule { return heroRule{true, f} }
func calm(f func(in *heroInput) *Hero) heroRule       { return heroRule{false, one(f)} }

func one(f func(in *heroInput) *Hero) func(in *heroInput) []*Hero {
	return func(in *heroInput) []*Hero {
		if h := f(in); h != nil {
			return []*Hero{h}
		}
		return nil
	}
}

// heroOrder is every situation from the most urgent to the calmest, the first one that is the case gets the sentence
var heroOrder = []heroRule{
	// websites or email don't work now, a full disk first since it stops the rest
	problem(heroDiskFull),
	problem(heroInodesFull),
	problem(heroWebserverDown),
	problems(heroDatabaseDown),
	problems(heroPHPDown),
	problems(heroSiteDown),
	problems(heroCrashing),
	problems(heroSuspended),
	problems(heroSSLExpired),
	problem(heroMailLimit),
	problems(heroMailboxFull),
	// soon they won't
	problem(heroDiskSoon),
	problem(heroInodesSoon),
	// security, errors and data that could be lost
	problem(heroMalware),
	problems(heroSiteErrors),
	problems(heroSSLDays),
	problems(heroVulnerable),
	problem(heroBackup),
	problem(heroNoBackup),
	// can wait
	problem(heroDisk),
	problem(heroInodes),
	problems(heroMailbox),
	problems(heroSSLSoon),
	problems(heroMemory),
	problems(heroCron),
	// first steps of a new account
	calm(heroNoDomain),
	calm(heroDNS),
	calm(heroNoSite),
	// from here on everything would claim that the services run
	calm(heroUnknown),
	// suggestions
	calm(heroPHPEnded),
	calm(heroSuspendedByUser),
	calm(heroPlanFull),
	calm(heroTwofa),
	// good news
	calm(heroVisitors),
	calm(heroAttacks),
}

const (
	heroSame = 5 // of one kind are built, the rest is only counted
	heroList = 8 // are listed under the sentence
)

func pickHero(in *heroInput) *Hero {
	var first *Hero
	services := map[string]bool{}
	for _, rule := range heroOrder {
		if first != nil && !rule.problem {
			break
		}
		for _, h := range rule.find(in) {
			if slices.Contains(in.skipped, h.Key) || h.service != "" && services[h.service] {
				continue
			}
			services[h.service] = true
			if first == nil {
				first = h
				first.MoreCount += h.rest
				continue
			}
			first.MoreCount += 1 + h.rest
			if len(first.More) < heroList {
				item := HeroItem{Title: h.Title}
				if len(h.Links) > 0 {
					item.Href = h.Links[0].Href
				}
				first.More = append(first.More, item)
			}
		}
	}
	if first == nil {
		return heroFine(in)
	}
	return first
}

// each builds a hero for the facts of a kind that want keeps, sorted by less, up to heroSame of them
func (in *heroInput) each(kind string, want func(f summary.Fact) bool, less func(a, b summary.Fact) int, build func(f summary.Fact) *Hero) []*Hero {
	var found []summary.Fact
	for _, f := range in.facts {
		if f.Kind == kind && want(f) {
			found = append(found, f)
		}
	}
	slices.SortStableFunc(found, less)
	return same(found, build)
}

func same[T any](found []T, build func(x T) *Hero) []*Hero {
	out := make([]*Hero, 0, min(len(found), heroSame))
	for _, x := range found[:min(len(found), heroSame)] {
		out = append(out, build(x))
	}
	if len(found) > heroSame {
		out[0].rest = len(found) - heroSame
	}
	return out
}

func anyFact(summary.Fact) bool      { return true }
func largest(a, b summary.Fact) int  { return b.N - a.N }
func earliest(a, b summary.Fact) int { return a.At.Compare(b.At) }
func between(lo, hi int) func(summary.Fact) bool {
	return func(f summary.Fact) bool { return f.N >= lo && f.N <= hi }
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
	if !ok || f.N < heroFull {
		return nil
	}
	return &Hero{Key: "disk_full", Tone: "bad", Art: "files", Title: in.t.Get("The disk is full"),
		Text:  in.t.Get("Websites can't save anything, new emails are refused and backups stop. %(used)s of %(total)s is used.", "used", f.Text, "total", f.Total),
		Links: append(in.links("disk_usage", "See what takes the space", "/disk-usage/"), in.upgrade("Get more space")...)}
}

// the levels of disk and files, full is the same problem for both
const (
	heroFull = 98
	heroNear = 95
)

func heroDiskSoon(in *heroInput) *Hero { return in.diskFrom(heroNear) }
func heroDisk(in *heroInput) *Hero     { return in.diskFrom(0) }

// diskFrom is nil under the percent and for what a rule before it already said
func (in *heroInput) diskFrom(least int) *Hero {
	f, ok := in.fact("disk")
	if !ok || f.N < least || f.N >= heroFull || least == 0 && f.N >= heroNear {
		return nil
	}
	return &Hero{Key: "disk", Tone: "warn", Art: "files", Title: in.t.Get("Disk is %(percent)s full", "percent", strconv.Itoa(f.N)+"%"),
		Text:  in.t.Get("When it fills up, websites can't save anything and new emails are refused."),
		Line:  &HeroLine{From: in.t.Get("Used"), FromSub: f.Text, To: in.t.Get("Plan"), ToSub: f.Total, Pct: f.N},
		Links: append(in.links("disk_usage", "See what takes the space", "/disk-usage/"), in.upgrade("Get more space")...)}
}

func heroInodesFull(in *heroInput) *Hero { return in.inodes(heroFull, 1<<30, "bad") }
func heroInodesSoon(in *heroInput) *Hero { return in.inodes(heroNear, heroFull, "warn") }
func heroInodes(in *heroInput) *Hero     { return in.inodes(0, heroNear, "warn") }

func (in *heroInput) inodes(least, below int, tone string) *Hero {
	f, ok := in.fact("inodes")
	if !ok || f.N < least || f.N >= below {
		return nil
	}
	return &Hero{Key: "inodes", Tone: tone, Art: "files", Title: in.t.Get("%(percent)s of the files limit is used", "percent", strconv.Itoa(f.N)+"%"),
		Text:  in.t.Get("When it's reached no new file can be saved, even with free disk space. Old cache is the usual reason."),
		Line:  &HeroLine{From: in.t.Get("Files"), FromSub: f.Text, To: in.t.Get("Limit"), ToSub: f.Total, Pct: min(f.N, 100)},
		Links: in.links("inodes", "Find folders with most files", "/inodes-explorer")}
}

var (
	heroWebservers = map[string]string{"apache": "Apache", "nginx": "Nginx", "openresty": "OpenResty", "openlitespeed": "OpenLiteSpeed", "litespeed": "LiteSpeed"}
	heroDatabases  = map[string]string{"mysql": "MySQL", "mariadb": "MariaDB", "percona": "Percona", "postgres": "PostgreSQL", "mongodb": "MongoDB"}
	heroOthers     = map[string]string{"redis": "Redis", "valkey": "Valkey", "memcached": "Memcached", "varnish": "Varnish", "elasticsearch": "Elasticsearch", "opensearch": "OpenSearch"}
)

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

// stopped is true when podman says it doesn't run, gone also counts a container that isn't there: turning a service off in the panel removes it
func (in *heroInput) stopped(name string, gone bool) bool {
	if !in.containers.OK {
		return false
	}
	switch in.containers.States[name] {
	case "":
		return gone
	case "running", "restarting", "starting", "stopping":
		return false
	}
	return true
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

// heroWebserverDown needs a domain, without one nothing uses the web server
func heroWebserverDown(in *heroInput) *Hero {
	name := in.webserver
	if len(in.domains) == 0 || heroWebservers[name] == "" || !in.stopped(name, true) || in.starting != nil && in.starting() {
		return nil
	}
	return &Hero{Key: "web_down", Tone: "bad", Art: "websites", service: name, Title: in.t.Get("Your websites are down"),
		Text: in.t.Get("%(name)s is stopped, visitors see an error until it runs again.", "name", serviceName(name)), Links: in.startLinks(name)}
}

// heroDatabaseDown needs a database, servers without one are stopped on purpose to save memory
func heroDatabaseDown(in *heroInput) []*Hero {
	var names []string
	if heroDatabases[in.database] != "" && in.stopped(in.database, true) {
		names = append(names, in.database)
	}
	if in.stopped("postgres", true) {
		names = append(names, "postgres")
	}
	if in.stopped("mongodb", false) {
		names = append(names, "mongodb")
	}
	names = slices.DeleteFunc(names, func(name string) bool { return in.hasDatabases == nil || !in.hasDatabases(name) })
	return same(names, func(name string) *Hero {
		return &Hero{Key: "db_down", Tone: "bad", Art: "databases", service: name, Title: in.t.Get("The database is stopped"),
			Text: in.t.Get("Websites that use %(name)s show an error until it runs again.", "name", serviceName(name)), Links: in.startLinks(name)}
	})
}

// heroPHPDown looks at the versions websites use. LiteSpeed has its own PHP and no containers for it
func heroPHPDown(in *heroInput) []*Hero {
	if strings.HasSuffix(in.webserver, "litespeed") {
		return nil
	}
	app, used := map[string]bool{}, map[string]bool{}
	for _, s := range in.sites {
		switch {
		case ownContainer(s.Type):
			app[s.DomainURL] = true
		case s.PHPVersion != "" && !strings.EqualFold(s.Type, "static"):
			// a website that surely needs it, so a missing container is a problem too
			used[s.PHPVersion] = true
		}
	}
	for _, d := range in.domains {
		// the domain may have PHP files that aren't listed as a website, or none at all
		if _, listed := used[d.PHPVersion]; d.PHPVersion != "" && !listed && !app[d.DomainURL] {
			used[d.PHPVersion] = false
		}
	}
	var names []string
	for v, sure := range used {
		if in.stopped("php-fpm-"+v, sure && in.webserver != "") {
			names = append(names, "php-fpm-"+v)
		}
	}
	if len(names) > 0 && in.starting != nil && in.starting() {
		return nil
	}
	slices.Sort(names)
	return same(names, func(name string) *Hero {
		return &Hero{Key: "php_down", Tone: "bad", Art: "php", service: name, Title: in.t.Get("%(name)s is stopped", "name", serviceName(name)),
			Text: in.t.Get("Websites that use it show an error until it runs again."), Links: in.startLinks(name)}
	})
}

// heroSiteDown is for apps that run on their own, like Node.js
func heroSiteDown(in *heroInput) []*Hero {
	var down []UserWebsite
	for _, s := range in.sites {
		if s.Container == "" || !ownContainer(s.Type) || !in.stopped(strings.ToLower(s.Container), true) {
			continue
		}
		// apps of a suspended domain are stopped with it
		if in.suspended == nil || !in.suspended(s.DomainURL) {
			down = append(down, s)
		}
	}
	return same(down, func(s UserWebsite) *Hero {
		return &Hero{Key: "site_down", Tone: "bad", Art: "websites", Title: in.t.Get("%(name)s is down", "name", s.SiteName),
			Text: in.t.Get("The app is stopped, visitors see an error until it runs again."), Links: []HeroLink{{Text: in.t.Get("Start the app"), Href: "/website?domain=" + url.QueryEscape(s.SiteName)}}}
	})
}

// heroCrashing is a service that stops again and again, once it holds for an hour it's over
func heroCrashing(in *heroInput) []*Hero {
	now := func(f summary.Fact) bool {
		return (f.At.IsZero() || in.now.Sub(f.At) < time.Hour) && (!in.containers.OK || in.containers.States[f.Name] != "")
	}
	return in.each("crash", now, largest, func(f summary.Fact) *Hero {
		name := serviceName(f.Name)
		if f.Name == "cron" {
			name = in.t.Get("The task scheduler")
		}
		return &Hero{Key: "crash", Tone: "bad", Art: serviceArt(f.Name), service: f.Name, Title: in.t.Get("%(name)s keeps stopping", "name", name),
			Text:  in.t.Get("It stopped %(count)s times in the last day. It starts again by itself, but what depends on it can fail in between.", "count", strconv.Itoa(f.N)),
			Links: in.links("docker", "See the log", "/containers/logs?container="+url.QueryEscape(f.Name)+"&lines=100&ctx=service", "services", "See the service", "/services/"+url.PathEscape(f.Name))}
	})
}

// heroUnknown stands in for "Everything is running" when podman didn't answer or the account's web server isn't known
func heroUnknown(in *heroInput) *Hero {
	if in.containers.OK && (in.webserver != "" || len(in.domains) == 0) {
		return nil
	}
	return &Hero{Key: "unknown", Tone: "warn", Art: "services", Title: in.t.Get("The state of your services isn't known"),
		Text: in.t.Get("The server didn't answer in time, your websites can still be fine. Open this page again in a few minutes and contact your hosting provider if it stays like this.")}
}

func (in *heroInput) suspendedSites(byUser bool) []DashboardSite {
	var out []DashboardSite
	for _, s := range in.page.Websites {
		if s.Suspended && (in.suspendedBy[s.Domain] == "user") == byUser {
			out = append(out, s)
		}
	}
	return out
}

func heroSuspended(in *heroInput) []*Hero {
	return same(in.suspendedSites(false), func(s DashboardSite) *Hero {
		text := in.t.Get("Visitors see a notice instead of the website.")
		if in.suspendedBy[s.Domain] == "admin" {
			text = in.t.Get("Your hosting provider suspended it, visitors see a notice instead of the website. Contact them to get it back.")
		}
		return &Hero{Key: "suspended", Tone: "warn", Art: "websites", Title: in.t.Get("%(name)s is suspended", "name", s.Name),
			Text: text, Links: in.links("domains", "See your domains", "/domains")}
	})
}

// heroSuspendedByUser is only a reminder, the user did it
func heroSuspendedByUser(in *heroInput) *Hero {
	sites := in.suspendedSites(true)
	if len(sites) == 0 {
		return nil
	}
	s := sites[0]
	return &Hero{Key: "suspended_user", Tone: "warn", Art: "websites", Title: in.t.Get("%(name)s is suspended", "name", s.Name),
		Text:  in.t.Get("You suspended it. Visitors see a notice instead of the website."),
		Links: in.links("domain_suspend", "Turn it back on", "/domains/unsuspend?domain="+url.QueryEscape(s.Domain), "domains", "See your domains", "/domains")}
}

func (in *heroInput) sslLinks() []HeroLink {
	return in.links("ssl", "Fix SSL", "/domains/ssl", "dns", "See the DNS records", "/domains/edit-dns-zone")
}

// heroSSLExpired doesn't say that visitors see a warning for sure, the domain can be on another server by now
func heroSSLExpired(in *heroInput) []*Hero {
	return in.each("ssl", func(f summary.Fact) bool { return f.At.Before(in.now) }, earliest, func(f summary.Fact) *Hero {
		text := in.t.Get("Visitors who open it on this server get a security warning. It couldn't renew, usually because the domain points to another server.")
		if f.Text == "custom" {
			text = in.t.Get("Visitors get a security warning. You added this certificate yourself, so it doesn't renew by itself.")
		}
		return &Hero{Key: "ssl_expired", Tone: "bad", Art: "security", Title: in.t.Get("The certificate of %(name)s expired", "name", f.Name), Text: text,
			Line:  &HeroLine{From: in.t.Get("Expired"), FromSub: in.day(f.At), To: in.t.Get("Today"), ToSub: in.day(in.now), Pct: 100},
			Links: in.sslLinks()}
	})
}

// heroSSLDays is the last three days, heroSSLSoon the two weeks before
func heroSSLDays(in *heroInput) []*Hero { return in.sslSoon(between(0, 3)) }
func heroSSLSoon(in *heroInput) []*Hero { return in.sslSoon(between(4, 99)) }

func (in *heroInput) sslSoon(days func(summary.Fact) bool) []*Hero {
	return in.each("ssl", func(f summary.Fact) bool { return !f.At.Before(in.now) && days(f) }, earliest, func(f summary.Fact) *Hero {
		title := in.t.Get("A certificate expires in %(days)s days", "days", strconv.Itoa(f.N))
		if f.N < 2 {
			title = in.t.Get("A certificate is about to expire")
		}
		h := &Hero{Key: "ssl", Tone: "warn", Art: "security", Title: title,
			Text:  in.t.Get("%(name)s couldn't renew it, usually because the domain points to another server.", "name", f.Name),
			Line:  &HeroLine{From: in.t.Get("Should have renewed"), FromSub: in.day(f.At.AddDate(0, 0, -30)), To: in.t.Get("Expires"), ToSub: in.day(f.At), Pct: min(100, max(0, 100-f.N*100/30))},
			Links: in.sslLinks()}
		if f.Text == "custom" {
			h.Text = in.t.Get("You added the certificate of %(name)s yourself, so it doesn't renew by itself. Add a new one before that.", "name", f.Name)
			h.Line = nil
		}
		return h
	})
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
		Links: in.links("malware_scan", "See the files", "/malware-scanner/quarantine", "backups_v2", "Restore a backup", "/backups-v2", "backups", "Restore a backup", "/backups")}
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

func heroMailboxFull(in *heroInput) []*Hero {
	return in.mailboxes(between(100, 1<<30), "New mail for it is refused until there is space.")
}

func heroMailbox(in *heroInput) []*Hero {
	return in.mailboxes(between(0, 99), "New mail is refused when it fills up.")
}

func (in *heroInput) mailboxes(want func(summary.Fact) bool, text string) []*Hero {
	return in.each("mailbox", want, largest, func(f summary.Fact) *Hero {
		return &Hero{Key: "mailbox", Tone: "warn", Art: "emails", Title: in.t.Get("%(name)s is %(percent)s full", "name", f.Name, "percent", strconv.Itoa(min(f.N, 100))+"%"),
			Text: in.t.Get(text), Links: in.links("emails", "Give it more space", "/emails", "webmail", "Open the mailbox", "/webmail/")}
	})
}

func serviceArt(name string) string {
	switch {
	case heroDatabases[name] != "":
		return "databases"
	case heroWebservers[name] != "":
		return "websites"
	case strings.HasPrefix(name, "php-fpm-"):
		return "php"
	case heroOthers[name] != "":
		return "cache"
	case name == "cron":
		return "cron"
	}
	return "services"
}

// heroMemory starts at three times a day, once or twice is a busy moment and stays in the daily summary
func heroMemory(in *heroInput) []*Hero {
	want := func(f summary.Fact) bool {
		return f.N >= 3 && (!in.containers.OK || in.containers.States[f.Name] != "")
	}
	return in.each("oom", want, largest, func(f summary.Fact) *Hero {
		return &Hero{Key: "memory", Tone: "warn", Art: serviceArt(f.Name), service: f.Name, Title: in.t.Get("%(name)s ran out of memory", "name", serviceName(f.Name)),
			Text:  in.t.Get("It happened %(count)s times in the last day. It started again by itself, but websites can be slow or down for a moment.", "count", strconv.Itoa(f.N)),
			Links: append(in.links("docker", "Give it more memory", "/containers", "usage", "See the usage", "/server/usage"), in.upgrade("See larger plans")...)}
	})
}

func heroCron(in *heroInput) []*Hero {
	return in.each("cron", anyFact, largest, func(f summary.Fact) *Hero {
		return &Hero{Key: "cron", Tone: "warn", Art: "cron", Title: in.t.Get("A scheduled task failed %(count)s times", "count", strconv.Itoa(f.N)),
			Text: in.t.Get("%(name)s didn't finish once in the last day.", "name", f.Name), Links: in.links("crons", "See the log", "/cronjobs/logs", "crons", "See the task", "/cronjobs")}
	})
}

func heroVulnerable(in *heroInput) []*Hero {
	return in.each("vuln", anyFact, largest, func(f summary.Fact) *Hero {
		return &Hero{Key: "vuln", Tone: "warn", Art: "websites", Title: in.t.Get("%(name)s has known security holes", "name", f.Name), Text: in.t.Get("Update %(names)s to close them.", "names", f.Text),
			Links: in.links("wordpress", "Update the website", "/website?domain="+url.QueryEscape(f.Name))}
	})
}

// heroSiteErrors is from yesterday's summary, a few errors happen so it takes ten and one in a hundred requests
func heroSiteErrors(in *heroInput) []*Hero {
	if len(in.latest) == 0 {
		return nil
	}
	var bad []summary.Website
	for _, w := range in.latest[0].Websites {
		domain, _, _ := strings.Cut(w.Name, "/")
		if w.ServerErrors >= 10 && w.ServerErrors*100 >= w.Requests && slices.ContainsFunc(in.domains, func(d appctx.Domain) bool { return d.DomainURL == domain }) {
			bad = append(bad, w)
		}
	}
	slices.SortStableFunc(bad, func(a, b summary.Website) int { return b.ServerErrors - a.ServerErrors })
	return same(bad, func(w summary.Website) *Hero {
		domain, _, _ := strings.Cut(w.Name, "/")
		links := in.links("error_logs", "See what went wrong", "/error-logs?domain="+url.QueryEscape(w.Name)+"&exact=1", "domain_logs", "See the visits", "/domains/log/"+url.PathEscape(domain))
		return &Hero{Key: "site_errors", Tone: "warn", Art: "websites", Title: in.t.Get("Visitors saw errors on %(name)s yesterday", "name", w.Name),
			Text: in.t.Get("The website answered with an error %(count)s times. Open it to see if it works now.", "count", strconv.Itoa(w.ServerErrors)), Links: links[:min(len(links), 2)]}
	})
}

func heroBackup(in *heroInput) *Hero {
	f, ok := in.fact("backup")
	if _, none := in.fact("no_backup"); !ok || none {
		return nil
	}
	return &Hero{Key: "backup", Tone: "warn", Art: "backups", Title: in.t.Get("No backup for %(days)s days", "days", strconv.Itoa(f.N)),
		Text:  in.t.Get("What changed since then can't be brought back if something breaks."),
		Line:  &HeroLine{From: in.t.Get("Last backup"), FromSub: in.day(f.At), To: in.t.Get("Today"), ToSub: in.day(in.now), Pct: 100},
		Links: in.links("backups_v2", "See the backups", "/backups-v2", "backups", "See the backups", "/backups")}
}

// heroNoBackup waits until there is something to lose, a new account gets its first steps
func heroNoBackup(in *heroInput) *Hero {
	_, none := in.fact("no_backup")
	if !none || (len(in.domains) == 0 || in.empty) && in.page.DBUsage == 0 {
		return nil
	}
	return &Hero{Key: "no_backup", Tone: "warn", Art: "backups", Title: in.t.Get("Your account has no backup set up"),
		Text:  in.t.Get("Without one, a deleted file or a broken update can't be undone from here. Choose where to keep backups and they are made by themselves."),
		Links: in.links("backups", "Set up backups", "/backups"), Skip: true}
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
		at, ok := in.phpEnded(d.PHPVersion)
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
	if !in.can("summary") || len(in.latest) == 0 || in.latest[0].TotalBlocked() < 100 {
		return nil
	}
	s := in.latest[0]
	return &Hero{Key: "attacks", Tone: "ok", Art: "security", Title: in.t.Get("%(count)s attacks blocked yesterday", "count", s.Num(s.TotalBlocked())),
		Text: in.t.Get("There is nothing you need to do."), Links: in.links("summary", "See what was blocked", "/summary")}
}

func heroVisitors(in *heroInput) *Hero {
	if !in.can("summary") || len(in.latest) < 2 {
		return nil
	}
	n, before := in.latest[0].TotalVisitors(), in.latest[1].TotalVisitors()
	if before == 0 || n < 200 || n < 2*before {
		return nil
	}
	return &Hero{Key: "visitors", Tone: "ok", Art: "stats", Title: in.t.Get("Twice as many visitors as the day before"),
		Text: in.t.Get("%(count)s people came yesterday.", "count", in.latest[0].Num(n)), Links: in.links("summary", "See the day", "/summary")}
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
	in := &heroInput{t: page.T, locale: page.Lang, page: page, domains: d.Domains, sites: d.UserWebsites, now: time.Now(), containers: containerStates(ctx, a, userContext),
		webserver: strings.ToLower(webserver.GetEnvFileValue(userContext, "WEB_SERVER")), database: strings.ToLower(webserver.GetEnvFileValue(userContext, "MYSQL_TYPE")),
		suspended: func(domain string) bool { return domains.IsSuspended(ctx, a, domain) }, suspendedBy: map[string]string{}, phpEnded: php.SupportEnded}
	in.hasDatabases = func(server string) bool { return hasDatabases(userContext, server, d.UserWebsites) }
	in.starting = func() bool {
		if len(d.Domains) != 1 {
			return false
		}
		info, err := tenantfs.Stat(web.CaddyDomainsDir + "/" + d.Domains[0].DomainURL + ".conf")
		return err == nil && time.Since(info.ModTime()) < 5*time.Minute
	}
	for _, s := range page.Websites {
		if s.Suspended {
			in.suspendedBy[s.Domain] = domains.SuspendedBy(ctx, a, s.Domain)
		}
	}
	in.empty = countedSites(d.UserWebsites) == 0 && len(d.Domains) > 0 && !anyFiles(userContext, d.Domains)
	if c, err := r.Cookie(heroSkipCookie); err == nil {
		in.skipped = strings.Split(c.Value, ".")
	}
	if a.Cache != nil {
		in.facts, _ = cache.Memoize(ctx, a.Cache, "dashboard_hero:"+page.CurrentUsername, time.Minute, func() ([]summary.Fact, error) { return summary.Now(ctx, a, u), nil })
		in.facts = append(slices.Clone(in.facts), slowFacts(ctx, a, u, page.IPAddress, in.empty)...)
	}
	if _, found := in.fact("malware"); found && malwarescan.QuarantineCount(userContext) == 0 {
		// deleted or put back since the scan
		in.facts = slices.DeleteFunc(in.facts, func(f summary.Fact) bool { return f.Kind == "malware" })
	}
	for i, date := range summary.Dates(page.CurrentUsername) {
		if i > 1 || date != in.now.AddDate(0, 0, -1-i).Format("2006-01-02") {
			break
		}
		s, ok := summary.Load(page.CurrentUsername, date)
		if !ok {
			break
		}
		in.latest = append(in.latest, s)
		// the day before is only for the good news, which needs the summary page
		if !page.UserAllowed["summary"] {
			break
		}
	}
	return pickHero(in)
}

// hasDatabases looks at the files of a stopped server, since it can't be asked
func hasDatabases(userContext, server string, sites []UserWebsite) bool {
	switch server {
	case "postgres":
		// databases made by people start at 16384, the lower ones come with PostgreSQL
		entries, _ := tenantfs.ReadDir("/home/" + userContext + "/docker-data/volumes/" + userContext + "_pg_data/_data/base")
		return slices.ContainsFunc(entries, func(e fs.DirEntry) bool { n, err := strconv.Atoi(e.Name()); return err == nil && n >= 16384 })
	case "mongodb":
		// its files don't tell and nothing stops it for saving memory, so a stopped one was in use
		return true
	}
	has, known := mysql.HasDatabases(userContext)
	return has || !known && slices.ContainsFunc(sites, func(s UserWebsite) bool { return strings.EqualFold(s.Type, "wordpress") })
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
