package autoinstaller

import (
	"net/http/httptest"
	"strings"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/dockertemplates"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

func baseLayout(mgr *i18n.Manager, path string) web.LayoutData {
	userAllowed := map[string]bool{
		"dashboard": true, "autoinstaller": true, "wordpress": true, "drupal": true,
		"website_builder": true, "mautic": true, "nodejs": true, "python": true,
	}
	return web.LayoutData{
		Title: "Test", BrandName: "Test Panel", CSRFToken: "test-csrf-token", PanelDir: "ltr",
		NavGroups: web.BuildClassicSidebarNav(userAllowed, nil, path), UserAllowed: userAllowed,
		UserAllowedJSON: web.UserAllowedList(userAllowed), CurrentUsername: "testuser",
		RequestPath: path, AdminPort: "2087", PasswordStrength: 50, T: mgr.Translator("en"),
	}
}

func TestRenderAutoinstallerPage(t *testing.T) {
	mgr := i18n.NewManager(t.TempDir(), nil)

	t.Run("all cards, zero counts", func(t *testing.T) {
		counts := map[string]int{"wordpress": 0, "drupal": 0, "sitebuilder": 0, "mautic": 0, "node": 0, "python": 0}
		data := AutoinstallerPageData{LayoutData: baseLayout(mgr, "/auto-installer"), Counts: counts}
		data.setApps()
		w := httptest.NewRecorder()
		if err := autoinstallerPage.Render(w, 200, data); err != nil {
			t.Fatalf("Render: %v", err)
		}
	})

	t.Run("with counts and no feature access", func(t *testing.T) {
		layout := baseLayout(mgr, "/auto-installer")
		layout.UserAllowed = map[string]bool{"dashboard": true, "wordpress": true}
		counts := map[string]int{"wordpress": 3, "drupal": 1, "sitebuilder": 0, "mautic": 0, "node": 2, "python": 1}
		data := AutoinstallerPageData{LayoutData: layout, Counts: counts}
		data.setApps()
		w := httptest.NewRecorder()
		if err := autoinstallerPage.Render(w, 200, data); err != nil {
			t.Fatalf("Render: %v", err)
		}
	})

	t.Run("filters, upsell and ai card", func(t *testing.T) {
		layout := baseLayout(mgr, "/auto-installer")
		layout.UserAllowed["docker"], layout.UserAllowed["mcp"], layout.UserAllowed["api"] = true, true, true
		data := AutoinstallerPageData{
			LayoutData: layout, Counts: map[string]int{"wordpress": 2}, AskAI: true,
			UpsellAllowed: map[string]bool{"moodle": true}, UpsellPlanName: "Pro", UpsellURL: "https://example.com/up",
			DockerTemplates: []dockertemplates.Template{{ID: "open-webui", Name: "Open WebUI", Category: "AI", Image: "x/y"}, {ID: "n8n", Name: "n8n", Category: "Automation", Image: "x/z"}},
		}
		data.setApps()
		if len(data.Featured) != 2 || data.Featured[0].ID != "wordpress" || data.UpsellApps != "Moodle" {
			t.Fatalf("featured %v, upsell %q", data.Featured, data.UpsellApps)
		}
		w := httptest.NewRecorder()
		if err := autoinstallerPage.Render(w, 200, data); err != nil {
			t.Fatalf("Render: %v", err)
		}
		body := w.Body.String()
		for _, want := range []string{`data-cat="AI"`, `href="/account/mcp"`, "Open AI Assistant", "View documentation", "Moodle: not included in your plan.", "2 installed"} {
			if !strings.Contains(body, want) {
				t.Errorf("page is missing %q", want)
			}
		}
		if strings.Contains(body, `href="/moodle/install"`) {
			t.Error("an app outside the plan has an install link")
		}
	})

	t.Run("own logo on enterprise hides the docs link", func(t *testing.T) {
		layout := baseLayout(mgr, "/auto-installer")
		layout.IsEnterprise, layout.Logo = true, "/logo.png"
		data := AutoinstallerPageData{LayoutData: layout, AskAI: true}
		data.setApps()
		w := httptest.NewRecorder()
		if err := autoinstallerPage.Render(w, 200, data); err != nil {
			t.Fatalf("Render: %v", err)
		}
		if strings.Contains(w.Body.String(), "View documentation") {
			t.Error("docs link shown on a white label panel")
		}
	})
}

func TestCountSite(t *testing.T) {
	counts := map[string]int{}
	for _, s := range []string{"phpBB", "PHP", "WordPress", "DokuWiki"} {
		countSite(counts, s)
	}
	if counts["php"] != 1 || counts["phpbb"] != 1 || counts["wordpress"] != 1 || counts["dokuwiki"] != 1 {
		t.Errorf("counts = %v", counts)
	}
}
