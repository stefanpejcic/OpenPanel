package dashboard

import (
	"net/http/httptest"
	"net/netip"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/summary"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

func TestHeroEverySituation(t *testing.T) {
	for _, c := range HeroCases {
		h := pickHero(heroIn(c.Set))
		if h.Key != c.Key || !strings.HasPrefix(h.Title, c.Title) {
			t.Errorf("%s: %s %q, want %q", c.Key, h.Key, h.Title, c.Title)
		}
		if h.MoreCount != 0 {
			t.Errorf("%s: %d more %v", c.Key, h.MoreCount, h.More)
		}
		if len(h.Links) == 0 && c.Key != "unknown" {
			t.Errorf("%s: no button with every feature", c.Key)
		}
		if strings.Contains(h.Title+h.Text, "%(") {
			t.Errorf("%s: unfilled text %q %q", c.Key, h.Title, h.Text)
		}
		// without the feature there is no button to a page that refuses
		for _, l := range HeroPick(c, "nothing").Links {
			if c.Key != "site_down" && c.Key != "plan_full" {
				t.Errorf("%s: button %q without the feature", c.Key, l.Href)
			}
		}
	}
	if h := pickHero(heroIn()); h.Key != "fine" {
		t.Errorf("healthy account: %s %q", h.Key, h.Title)
	}
}

// setting one of these takes another one's ground away, so they can't be true together
func excludes(a, b HeroCase) bool {
	same := a.Key == b.Key && a.Key != "mailbox" && a.Key != "ssl"
	none := func(k string) bool { return k == "no_domain" || k == "no_site" || k == "dns" }
	needs := map[string]bool{"web_down": true, "php_ended": true, "site_errors": true, "no_backup": true, "unknown": true, "backup": true}
	states := map[string]bool{"web_down": true, "db_down": true, "php_down": true, "site_down": true, "crash": true}
	latest := func(k string) bool { return k == "site_errors" || k == "visitors" || k == "attacks" }
	disk := (a.Key == "disk_full" || a.Key == "disk") && (b.Key == "disk_full" || b.Key == "disk")
	return same || disk || none(a.Key) && needs[b.Key] || none(b.Key) && needs[a.Key] || states[a.Key] && b.Key == "unknown" || latest(a.Key) && latest(b.Key) ||
		a.Key == "backup" && b.Key == "no_backup" || a.Key == "no_domain" && none(b.Key)
}

func TestHeroOrder(t *testing.T) {
	for i, a := range HeroCases {
		for _, b := range HeroCases[i+1:] {
			if excludes(a, b) {
				continue
			}
			for _, h := range []*Hero{pickHero(heroIn(a.Set, b.Set)), pickHero(heroIn(b.Set, a.Set))} {
				if h.Key != a.Key || !strings.HasPrefix(h.Title, a.Title) {
					t.Errorf("%q with %q: %q won", a.Title, b.Title, h.Title)
				}
			}
		}
	}
}

func TestHeroCountsTheRest(t *testing.T) {
	h := pickHero(heroIn(fact("disk", "", 99, 0), fact("vuln", "example.com", 2, 0), fact("cron", "job", 9, 0), func(in *heroInput) { in.page.TwofaEnabled = false }))
	if h.Key != "disk_full" || h.MoreCount != 2 || len(h.More) != 2 || h.More[0].Title != "example.com has known security holes" || h.More[1].Href != "/cronjobs/logs" {
		t.Errorf("%s, %d more: %v", h.Key, h.MoreCount, h.More)
	}
	// 2000 expired certificates are counted but not all built
	h = pickHero(heroIn(func(in *heroInput) {
		for range 2000 {
			fact("ssl", "example.com", -2, -2*day)(in)
		}
	}))
	if h.Key != "ssl_expired" || h.MoreCount != 1999 || len(h.More) != heroSame-1 || h.MoreRest() != 1999-heroSame+1 {
		t.Errorf("%s, %d more, %d listed", h.Key, h.MoreCount, len(h.More))
	}
	// a service that's down isn't listed again for stopping often and running out of memory
	h = pickHero(heroIn(state("mariadb", "exited"), fact("crash", "mariadb", 50, 0), fact("oom", "mariadb", 9, 0)))
	if h.Key != "db_down" || h.MoreCount != 0 {
		t.Errorf("one service twice: %v", h.More)
	}
	// "Not now" also takes it off the list
	h = pickHero(heroIn(fact("disk", "", 99, 0), fact("no_backup", "", 0, 0), func(in *heroInput) { in.skipped = []string{"no_backup"} }))
	if h.MoreCount != 0 {
		t.Errorf("skipped one is counted: %v", h.More)
	}
}

func TestHeroServices(t *testing.T) {
	gone := func(names ...string) func(*heroInput) {
		return func(in *heroInput) {
			for _, n := range names {
				delete(in.containers.States, n)
			}
		}
	}
	noDB := func(in *heroInput) { in.hasDatabases = func(string) bool { return false } }
	static := func(in *heroInput) {
		in.sites = []UserWebsite{{SiteName: "example.com", Type: "static", DomainURL: "example.com", PHPVersion: "8.5"}}
	}
	app := func(in *heroInput) {
		in.sites = []UserWebsite{{SiteName: "example.com", Type: "NodeJS", Container: "app", DomainURL: "example.com", PHPVersion: "8.5"}}
	}
	for name, c := range map[string]struct {
		set []func(*heroInput)
		key string
	}{
		"web server turned off in the panel":          {[]func(*heroInput){gone("nginx")}, "web_down"},
		"web server turned off, no domains":           {[]func(*heroInput){gone("nginx"), func(in *heroInput) { in.domains, in.sites = nil, nil }}, "no_domain"},
		"web server turned off, plan without domains": {[]func(*heroInput){gone("nginx"), func(in *heroInput) { in.domains, in.sites = nil, nil; delete(in.page.UserAllowed, "domains") }}, "fine"},
		"first domain added a minute ago":             {[]func(*heroInput){gone("nginx"), state("php-fpm-8.5", "created"), func(in *heroInput) { in.empty, in.starting = true, func() bool { return true } }}, "no_site"},
		"old web server left behind":                  {[]func(*heroInput){state("apache", "exited")}, "fine"},
		"database turned off, has databases":          {[]func(*heroInput){gone("mariadb")}, "db_down"},
		"database stopped, no databases":              {[]func(*heroInput){state("mariadb", "exited"), noDB}, "fine"},
		"database never started":                      {[]func(*heroInput){gone("mariadb"), noDB}, "fine"},
		"the other database type":                     {[]func(*heroInput){state("mysql", "exited")}, "fine"},
		"postgres with databases":                     {[]func(*heroInput){func(in *heroInput) { in.hasDatabases = func(s string) bool { return s == "postgres" } }}, "db_down"},
		"PHP turned off, WordPress":                   {[]func(*heroInput){gone("php-fpm-8.5")}, "php_down"},
		"PHP turned off, static website":              {[]func(*heroInput){gone("php-fpm-8.5"), static}, "fine"},
		"PHP stopped, only a Node.js app":             {[]func(*heroInput){state("php-fpm-8.5", "exited"), state("app", "running"), app}, "fine"},
		"PHP stopped, not used":                       {[]func(*heroInput){state("php-fpm-8.1", "exited")}, "fine"},
		"OpenLiteSpeed has its own PHP":               {[]func(*heroInput){gone("php-fpm-8.5", "nginx"), state("openlitespeed", "running"), func(in *heroInput) { in.webserver = "openlitespeed" }}, "fine"},
		"restarting right now":                        {[]func(*heroInput){state("nginx", "restarting")}, "fine"},
		"app of a suspended domain":                   {[]func(*heroInput){app, func(in *heroInput) { in.suspended = func(string) bool { return true } }}, "fine"},
		"redis turned off":                            {[]func(*heroInput){fact("crash", "redis", 30, 0)}, "fine"},
		"crashes that stopped two hours ago":          {[]func(*heroInput){state("redis", "running"), fact("crash", "redis", 30, -2*time.Hour)}, "fine"},
		"web server isn't known":                      {[]func(*heroInput){func(in *heroInput) { in.webserver = "" }}, "unknown"},
		"podman didn't answer, disk is full":          {[]func(*heroInput){func(in *heroInput) { in.containers = containerList{} }, fact("disk", "", 99, 0)}, "disk_full"},
		"new empty account":                           {[]func(*heroInput){gone("nginx", "php-fpm-8.5"), state("mariadb", "exited"), noDB, fact("no_backup", "", 0, 0), func(in *heroInput) { in.domains, in.sites = nil, nil }}, "no_domain"},
		"new domain, no backup yet":                   {[]func(*heroInput){fact("no_backup", "", 0, 0), func(in *heroInput) { in.sites, in.empty = nil, true }}, "no_site"},
		"a few errors yesterday":                      {[]func(*heroInput){yesterday(summary.Website{Name: "example.com", Requests: 5, ServerErrors: 5})}, "fine"},
		"many errors among many visits":               {[]func(*heroInput){yesterday(summary.Website{Name: "example.com", Requests: 90000, ServerErrors: 50})}, "fine"},
		"errors of a deleted domain":                  {[]func(*heroInput){yesterday(summary.Website{Name: "gone.example.com", Requests: 50, ServerErrors: 50})}, "fine"},
		"good news needs the summary page":            {[]func(*heroInput){yesterday(summary.Website{Name: "example.com", WAFBlocked: 500}), func(in *heroInput) { delete(in.page.UserAllowed, "summary") }}, "fine"},
		"out of memory once":                          {[]func(*heroInput){fact("oom", "mariadb", 1, 0)}, "fine"},
		"mail limit is over":                          {[]func(*heroInput){fact("mail_limit", "", 300, -time.Hour)}, "fine"},
		"larger plan doesn't help":                    {[]func(*heroInput){plan(func(p *DashboardPageData) { p.DomainsLimit, p.MainDomainsCount = 40, 40 })}, "fine"},
		"2FA, not now":                                {[]func(*heroInput){plan(func(p *DashboardPageData) { p.TwofaEnabled = false }), func(in *heroInput) { in.skipped = []string{"twofa"} }}, "fine"},
	} {
		if h := pickHero(heroIn(c.set...)); h.Key != c.key || h.MoreCount != 0 {
			t.Errorf("%s: %s %q, %d more, want %s", name, h.Key, h.Title, h.MoreCount, c.key)
		}
	}
}

func TestHeroCustomCertificate(t *testing.T) {
	for n, at := range map[int]time.Duration{-2: -2 * day, 2: 2*day + time.Hour} {
		h := pickHero(heroIn(fact("ssl", "example.com", n, at), func(in *heroInput) { in.facts[0].Text = "custom" }))
		if strings.Contains(h.Text, "couldn't renew") || !strings.Contains(h.Text, "yourself") {
			t.Errorf("%d days: %q", n, h.Text)
		}
	}
}

// renders the built-in theme, the only one with the sentence
func TestHeroInGraphite(t *testing.T) {
	old := web.ThemesDir
	web.ThemesDir = filepath.Join(t.TempDir(), "templates")
	web.SetTheme("graphite")
	t.Cleanup(func() { web.ThemesDir = old; web.SetTheme("") })
	show := func(h *Hero) string {
		mgr := i18n.NewManager(t.TempDir(), nil)
		allowed := map[string]bool{"dashboard": true}
		data := DashboardPageData{LayoutData: web.LayoutData{Title: "Dashboard", BrandName: "Test", PanelDir: "ltr", UserAllowed: allowed, UserAllowedJSON: web.UserAllowedList(allowed),
			CurrentUsername: "testuser", RequestPath: "/dashboard", AdminPort: "2087", T: mgr.Translator("en")}, View: "overview", Hero: h}
		web.ApplyTheme(&data.LayoutData, httptest.NewRequest("GET", "/dashboard", nil))
		w := httptest.NewRecorder()
		if err := dashboardPage.Render(w, 200, data); err != nil {
			t.Fatal(err)
		}
		return w.Body.String()
	}
	body := show(pickHero(heroIn(fact("disk", "", 99, 0), fact("vuln", "<b>.example.com", 2, 0), func(in *heroInput) {
		for range 7 {
			fact("cron", "job", 9, 0)(in)
		}
	})))
	for _, want := range []string{"The disk is full", "8 more problems", "&lt;b&gt;.example.com has known security holes", `<a href="/cronjobs/logs">A scheduled task failed 9 times</a>`, "And 2 more"} {
		if !strings.Contains(body, want) {
			t.Errorf("no %q", want)
		}
	}
	if body = show(pickHero(heroIn(fact("disk", "", 99, 0), fact("cron", "job", 9, 0)))); !strings.Contains(body, "One more problem") {
		t.Error("no \"One more problem\"")
	}
	if body = show(pickHero(heroIn())); !strings.Contains(body, "Everything is running") || strings.Contains(body, "gr-more") {
		t.Error("a healthy account has a list of problems")
	}
}

func TestElsewhere(t *testing.T) {
	for ip, want := range map[string]bool{"203.0.113.10": false, "198.51.100.7": true, "104.16.1.1": false} {
		if got := elsewhere([]netip.Addr{netip.MustParseAddr(ip)}, "203.0.113.10"); got != want {
			t.Errorf("%s: %v", ip, got)
		}
	}
	if elsewhere(nil, "203.0.113.10") {
		t.Error("a domain without an address")
	}
}

// both buttons led to /dashboard/summary, which isn't a page
func TestSummaryButtons(t *testing.T) {
	src, err := os.ReadFile("hero.go")
	if err != nil {
		t.Fatal(err)
	}
	links := regexp.MustCompile(`in\.links\("summary", "[^"]+", "([^"]+)"`).FindAllStringSubmatch(string(src), -1)
	if len(links) < 2 {
		t.Fatalf("found %d buttons to the summary", len(links))
	}
	for _, l := range links {
		if l[1] != "/summary" {
			t.Errorf("a button leads to %s, the daily summary is /summary", l[1])
		}
	}
}
