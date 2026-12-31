package web

import (
	"path/filepath"
	"strings"
	"sync"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/config"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

// Reseller is what the account's reseller set for all their accounts, opencli writes it into .env as RESELLER_*, empty means the server's own
type Reseller struct {
	BrandName, Logo, LogoDark, Favicon, SupportURL, Theme string
	NS                                                    [4]string
}

type resellerEntry struct {
	r  Reseller
	at time.Time
}

// every page asks for the theme several times, so .env isn't read each time
const resellerTTL = 5 * time.Second

var resellerCache sync.Map

// a var for tests
var readAccountEnv = func(userContext string) ([]byte, error) {
	return tenantfs.ReadFileSettled(filepath.Join("/home", userContext, ".env"))
}

// ResellerOf reads the settings of the account's reseller
func ResellerOf(userContext string) Reseller {
	if userContext == "" || strings.ContainsAny(userContext, `/\`) {
		return Reseller{}
	}
	if v, ok := resellerCache.Load(userContext); ok && time.Since(v.(resellerEntry).at) < resellerTTL {
		return v.(resellerEntry).r
	}
	b, err := readAccountEnv(userContext)
	if err != nil {
		return Reseller{}
	}
	r := parseReseller(string(b))
	resellerCache.Store(userContext, resellerEntry{r, time.Now()})
	return r
}

func parseReseller(env string) Reseller {
	var r Reseller
	fields := map[string]*string{
		"BRAND_NAME": &r.BrandName, "LOGO_URL": &r.Logo, "LOGO_DARK_URL": &r.LogoDark, "FAVICON_URL": &r.Favicon, "SUPPORT_URL": &r.SupportURL,
		"THEME": &r.Theme, "NS1": &r.NS[0], "NS2": &r.NS[1], "NS3": &r.NS[2], "NS4": &r.NS[3],
	}
	for _, l := range strings.Split(env, "\n") {
		k, v, ok := strings.Cut(l, "=")
		if k, mine := strings.CutPrefix(k, "RESELLER_"); ok && mine && fields[k] != nil {
			*fields[k] = strings.Trim(strings.TrimSpace(v), `'"`)
		}
	}
	return r
}

// BrandName is what the account's user sees as the panel's name
func BrandName(c config.Config, userContext string) string {
	if n := ResellerOf(userContext).BrandName; n != "" {
		return n
	}
	return c.Get("brand_name", "")
}

// Nameservers are ns1-ns4 for the account's domains, the reseller's when they set at least two
func Nameservers(c config.Config, userContext string) [4]string {
	if r := ResellerOf(userContext); r.NS[0] != "" && r.NS[1] != "" {
		return r.NS
	}
	return [4]string{c.Get("ns1", ""), c.Get("ns2", ""), c.Get("ns3", ""), c.Get("ns4", "")}
}

// ApplyBranding fills in the name, logos, favicon and support link of a layout
func ApplyBranding(l *LayoutData, a *appctx.App, userContext string) {
	applyBranding(l, a.Config, ResellerOf(userContext))
}

func applyBranding(l *LayoutData, c config.Config, r Reseller) {
	l.BrandName, l.Favicon = c.Get("brand_name", ""), c.Get("favicon", "")
	l.Logo, l.LogoDark = c.Get("logo", ""), c.Get("logo_dark", "")
	l.FoundABugLink = c.Get("found_a_bug_link", "")
	if r.BrandName != "" {
		l.BrandName = r.BrandName
	}
	if r.Favicon != "" {
		l.Favicon = r.Favicon
	}
	// the server's other logo would show next to the reseller's
	if r.Logo != "" || r.LogoDark != "" {
		l.Logo, l.LogoDark = r.Logo, r.LogoDark
	}
	if l.SupportURL = r.SupportURL; l.SupportURL != "" {
		// their customers report problems to them, not on our GitHub
		l.FoundABugLink = ""
	}
}

var themesInstalled struct {
	sync.Mutex
	at  time.Time
	dir string
	any bool
}

// themesVary is true when two accounts can be on different themes, so static files have to say which one they're from
func themesVary() bool {
	if AllowUserTheme {
		return true
	}
	t := &themesInstalled
	t.Lock()
	defer t.Unlock()
	if t.dir != ThemesDir || time.Since(t.at) > 10*time.Second {
		found, _ := filepath.Glob(filepath.Join(ThemesDir, "*", "readme.txt"))
		t.any, t.dir, t.at = len(found) > 0, ThemesDir, time.Now()
	}
	return t.any
}
