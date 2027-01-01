package dashboard

import (
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/summary"
)

// HeroCase is one situation with the plan features it can have buttons for
type HeroCase struct {
	Key   string
	Title string
	Set   func(in *heroInput)
}

func fact(kind, name string, n int, at time.Duration) func(*heroInput) {
	return func(in *heroInput) {
		in.facts = append(in.facts, summary.Fact{Kind: kind, Name: name, N: n, At: in.now.Add(at), Text: "8.5 GB", Total: "10.0 GB"})
	}
}

func state(name, s string) func(*heroInput) {
	return func(in *heroInput) { in.containers.States[name] = s }
}

func yesterday(sites ...summary.Website) func(*heroInput) {
	return func(in *heroInput) {
		in.latest = []summary.Summary{{Websites: sites}, {Websites: []summary.Website{{UniqueIPs: 100}}}}
	}
}

func plan(change func(p *DashboardPageData)) func(*heroInput) {
	return func(in *heroInput) { change(&in.page) }
}

const day = 24 * time.Hour

// HeroCases has every situation in the order it has to win, a pair of neighbours is enough to see a wrong order
var HeroCases = []HeroCase{
	{"disk_full", "The disk is full", fact("disk", "", 99, 0)},
	{"inodes", "100% of the files limit is used", fact("inodes", "", 100, 0)},
	{"web_down", "Your websites are down", state("nginx", "exited")},
	{"db_down", "The database is stopped", state("mariadb", "exited")},
	{"php_down", "PHP 8.5 is stopped", state("php-fpm-8.5", "exited")},
	{"site_down", "app.example.com is down", func(in *heroInput) {
		in.sites = append(in.sites, UserWebsite{SiteName: "app.example.com", Type: "NodeJS", Container: "App", DomainURL: "app.example.com"})
	}},
	{"crash", "Redis keeps stopping", func(in *heroInput) { state("redis", "running")(in); fact("crash", "redis", 40, -time.Minute)(in) }},
	{"suspended", "old.example.com is suspended", func(in *heroInput) {
		in.page.Websites = append(in.page.Websites, DashboardSite{Name: "old.example.com", Domain: "old.example.com", Suspended: true})
		in.suspendedBy["old.example.com"] = "admin"
	}},
	{"ssl_expired", "The certificate of example.com expired", fact("ssl", "example.com", -2, -2*day)},
	{"mail_limit", "Emails wait until ", fact("mail_limit", "", 300, time.Hour)},
	{"mailbox", "full@example.com is 100% full", fact("mailbox", "full@example.com", 104, 0)},
	{"disk", "Disk is 96% full", fact("disk", "", 96, 0)},
	{"inodes", "95% of the files limit is used", fact("inodes", "", 95, 0)},
	{"malware", "Malware in 3 files", fact("malware", "", 3, -day)},
	{"site_errors", "Visitors saw errors on example.com yesterday", yesterday(summary.Website{Name: "example.com", Requests: 500, ServerErrors: 50})},
	{"ssl", "A certificate expires in 3 days", fact("ssl", "three.example.com", 3, 3*day+time.Hour)},
	{"vuln", "example.com has known security holes", fact("vuln", "example.com", 2, 0)},
	{"backup", "No backup for 12 days", fact("backup", "", 12, -12*day)},
	{"no_backup", "Your account has no backup set up", fact("no_backup", "", 0, 0)},
	{"disk", "Disk is 86% full", fact("disk", "", 86, 0)},
	{"inodes", "85% of the files limit is used", fact("inodes", "", 85, 0)},
	{"mailbox", "info@example.com is 91% full", fact("mailbox", "info@example.com", 91, 0)},
	{"ssl", "A certificate expires in 9 days", fact("ssl", "nine.example.com", 9, 9*day+time.Hour)},
	{"memory", "MariaDB ran out of memory", fact("oom", "mariadb", 3, 0)},
	{"cron", "A scheduled task failed 598 times", fact("cron", "job", 598, 0)},
	{"no_domain", "Add your first domain", func(in *heroInput) { in.domains = nil }},
	{"dns", "example.com points to another server", func(in *heroInput) { in.empty = true; fact("dns", "example.com", 0, 0)(in) }},
	{"no_site", "example.com is ready for a website", func(in *heroInput) { in.empty = true }},
	{"unknown", "The state of your services isn't known", func(in *heroInput) { in.containers = containerList{} }},
	{"php_ended", "PHP 7.4 is no longer supported by php.net", func(in *heroInput) {
		in.domains = append(in.domains, appctx.Domain{DomainURL: "php.example.com", PHPVersion: "7.4"})
	}},
	{"suspended_user", "mine.example.com is suspended", func(in *heroInput) {
		in.page.Websites = append(in.page.Websites, DashboardSite{Name: "mine.example.com", Domain: "mine.example.com", Suspended: true})
		in.suspendedBy["mine.example.com"] = "user"
	}},
	{"plan_full", "40 of 40 domains are used", plan(func(p *DashboardPageData) {
		p.DomainsLimit, p.MainDomainsCount, p.UpgradePlanName, p.UpsellPlanName, p.UpsellURL = 40, 40, "Business", "Business", "https://example.com"
	})},
	{"twofa", "Your password is the only lock", plan(func(p *DashboardPageData) { p.TwofaEnabled = false })},
	{"visitors", "Twice as many visitors as the day before", yesterday(summary.Website{Name: "example.com", Requests: 900, UniqueIPs: 400, WAFBlocked: 200})},
	{"attacks", "200 attacks blocked yesterday", yesterday(summary.Website{Name: "example.com", Requests: 900, UniqueIPs: 90, WAFBlocked: 200})},
}

// HeroFeatures are all the features a button of the hero asks for
var HeroFeatures = []string{"disk_usage", "inodes", "services", "docker", "domains", "domain_suspend", "ssl", "dns", "malware_scan", "backups", "backups_v2", "wordpress", "filemanager", "email_track", "emails",
	"webmail", "usage", "crons", "php", "summary", "twofa", "error_logs", "domain_logs"}

// heroIn is a healthy account with a website, a database and every feature
func heroIn(change ...func(*heroInput)) *heroInput {
	in := &heroInput{t: i18n.NewManager("", nil).Translator("en"), locale: "en", now: time.Now(), webserver: "nginx", database: "mariadb",
		domains:     []appctx.Domain{{DomainURL: "example.com", PHPVersion: "8.5"}},
		sites:       []UserWebsite{{SiteName: "example.com", Type: "wordpress", DomainURL: "example.com", PHPVersion: "8.5"}},
		containers:  containerList{OK: true, States: map[string]string{"nginx": "running", "mariadb": "running", "php-fpm-8.5": "running"}},
		suspendedBy: map[string]string{},
		phpEnded:    func(v string) (time.Time, bool) { return time.Date(2022, 11, 28, 0, 0, 0, 0, time.UTC), v == "7.4" }}
	in.hasDatabases = func(server string) bool { return server == "mariadb" }
	in.page.T = in.t
	in.page.ShowSites, in.page.TwofaEnabled, in.page.IPAddress = true, true, "203.0.113.10"
	in.page.UserAllowed = map[string]bool{}
	for _, f := range HeroFeatures {
		in.page.UserAllowed[f] = true
	}
	for _, c := range change {
		if c != nil {
			c(in)
		}
	}
	return in
}

// HeroPick is what the situation shows with these features only, nil means all of them
func HeroPick(c HeroCase, features ...string) *Hero {
	in := heroIn(c.Set)
	if features != nil {
		in.page.UserAllowed = map[string]bool{}
		for _, f := range features {
			in.page.UserAllowed[f] = true
		}
	}
	return pickHero(in)
}
