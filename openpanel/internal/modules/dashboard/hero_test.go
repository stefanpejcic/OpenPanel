package dashboard

import (
	"net/netip"
	"os"
	"regexp"
	"strings"
	"testing"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/summary"
)

func heroIn(change func(*heroInput)) *heroInput {
	in := &heroInput{t: i18n.NewManager("", nil).Translator("en"), locale: "en", now: time.Now(), domains: []appctx.Domain{{DomainURL: "example.com", PHPVersion: "8.5"}}, states: map[string]string{}}
	in.page.T = in.t
	in.page.ShowSites, in.page.TwofaEnabled, in.page.IPAddress = true, true, "203.0.113.10"
	in.page.UserAllowed = map[string]bool{"domains": true, "ssl": true, "backups": true, "twofa": true, "services": true, "disk_usage": true, "emails": true, "wordpress": true}
	change(in)
	return in
}

func TestHeroPicksTheWorst(t *testing.T) {
	facts := func(f ...summary.Fact) func(*heroInput) { return func(in *heroInput) { in.facts = f } }
	soon, past := time.Now().Add(9*24*time.Hour), time.Now().Add(-48*time.Hour)
	disk := summary.Fact{Kind: "disk", N: 85, Text: "8.5 GB", Total: "10.0 GB"}
	for name, c := range map[string]struct {
		change     func(*heroInput)
		key, title string
	}{
		"calm":             {func(*heroInput) {}, "fine", "Everything is running"},
		"disk in percent":  {facts(disk), "disk", "Disk is 85% full"},
		"full disk first":  {facts(summary.Fact{Kind: "ssl", Name: "example.com", At: past}, summary.Fact{Kind: "disk", N: 99}), "disk_full", "The disk is full"},
		"expired ssl":      {facts(disk, summary.Fact{Kind: "ssl", Name: "b.example.com", N: 9, At: soon}, summary.Fact{Kind: "ssl", Name: "example.com", N: -2, At: past}), "ssl_expired", "Visitors get a security warning"},
		"ssl soon":         {facts(summary.Fact{Kind: "ssl", Name: "example.com", N: 9, At: soon}), "ssl", "A certificate expires in 9 days"},
		"database stopped": {func(in *heroInput) { in.states["mariadb"] = "exited" }, "db_down", "The database is stopped"},
		"php not used":     {func(in *heroInput) { in.states["php-fpm-8.1"] = "exited" }, "fine", "Everything is running"},
		"php stopped":      {func(in *heroInput) { in.states["php-fpm-8.5"] = "exited" }, "php_down", "PHP 8.5 is stopped"},
		"no domain":        {func(in *heroInput) { in.domains = nil }, "no_domain", "Add your first domain"},
		"no website":       {func(in *heroInput) { in.empty = true }, "no_site", "example.com is ready for a website"},
		"mail limit over":  {facts(summary.Fact{Kind: "mail_limit", N: 300, At: past}), "fine", "Everything is running"},
		"password only":    {func(in *heroInput) { in.page.TwofaEnabled = false }, "twofa", "Your password is the only lock"},
		"not now":          {func(in *heroInput) { in.page.TwofaEnabled, in.skipped = false, []string{"twofa"} }, "fine", "Everything is running"},
		"full, no upsell":  {func(in *heroInput) { in.page.DomainsLimit, in.page.MainDomainsCount = 40, 40 }, "fine", "Everything is running"},
		"full, with upsell": {func(in *heroInput) {
			in.page.DomainsLimit, in.page.MainDomainsCount, in.page.UpgradePlanName, in.page.UpsellPlanName, in.page.UpsellURL = 40, 40, "Business", "Business", "https://example.com"
		}, "plan_full", "40 of 40 domains are used"},
	} {
		h := pickHero(heroIn(c.change))
		if h.Key != c.key || h.Title != c.title {
			t.Errorf("%s: %s %q", name, h.Key, h.Title)
		}
		for _, l := range h.Links {
			if l.Href == "/dashboard/upgrade" && c.key != "plan_full" {
				t.Errorf("%s: upgrade link without a larger plan", name)
			}
		}
		if strings.Contains(h.Title+h.Text, "%(") {
			t.Errorf("%s: unfilled text %q %q", name, h.Title, h.Text)
		}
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
