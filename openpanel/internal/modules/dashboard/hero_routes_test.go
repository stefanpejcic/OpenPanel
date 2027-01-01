package dashboard_test

import (
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
	"gist.github.com/stefanpejcic/openpanel/internal/modules"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/dashboard"
)

// every button goes through the panel's own routes, /dashboard/summary was a 404 for a whole release
func TestHeroButtonsHaveRoutes(t *testing.T) {
	c := cache.New(filepath.Join(t.TempDir(), "no-redis.sock"))
	defer c.Close()
	a := &appctx.App{Sessions: session.NewStore([]byte("test-secret-key-for-hero-routes")), Cache: c, I18n: i18n.NewManager(t.TempDir(), c), EnabledModules: append([]string{"dashboard"}, dashboard.HeroFeatures...)}
	mux := http.NewServeMux()
	modules.RegisterAll(mux, a)
	known := func(href string) bool {
		_, pattern := mux.Handler(httptest.NewRequest(http.MethodGet, href, nil))
		// "/" catches every unknown address
		return pattern != "" && pattern != "/"
	}
	if known("/dashboard/summary") {
		t.Fatal("the test can't tell an unknown address")
	}
	seen := map[string]bool{}
	for _, one := range dashboard.HeroCases {
		// with each feature alone too, so buttons that only show without another one are checked
		picks := []*dashboard.Hero{dashboard.HeroPick(one)}
		for _, f := range dashboard.HeroFeatures {
			picks = append(picks, dashboard.HeroPick(one, f))
		}
		for _, h := range picks {
			for _, l := range h.Links {
				if !known(l.Href) {
					t.Errorf("%s: %q leads to %s, which the panel doesn't have", h.Key, l.Text, l.Href)
				}
				seen[strings.SplitN(l.Href, "?", 2)[0]] = true
			}
		}
	}
	if !seen["/summary"] || !seen["/domains/log/example.com"] || len(seen) < 20 {
		t.Errorf("only %d addresses were checked: %v", len(seen), seen)
	}
}
