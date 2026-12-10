package web

import (
	"bytes"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
)

// testdata/plugins/bootstrap is a copy of github.com/stefanpejcic/bootstrap-openpanel-plugin, the first plugin in plugins.yml and the one people fork
const bootstrapTestdata = "testdata/plugins"

func withBootstrapPlugin(t *testing.T) *Plugin {
	t.Helper()
	orig := PluginsDir
	PluginsDir = bootstrapTestdata
	t.Cleanup(func() { PluginsDir = orig; LoadPlugins() })
	LoadPlugins()
	p := PluginByName("bootstrap")
	if p == nil {
		t.Fatal("bootstrap plugin didn't load, check the panel log line for why")
	}
	return p
}

func TestBootstrapPluginLoads(t *testing.T) {
	p := withBootstrapPlugin(t)
	if p.Title != "Bootstrap Plugin" || p.Version == "" || p.MenuLabel != "Bootstrap Plugin" || p.Section != "Plugins" || !p.hasIcon {
		t.Errorf("readme.txt headers: %+v", p)
	}
	if len(p.Pages) != 2 || p.Pages[0] != (PluginPage{"index", "Overview"}) || p.Pages[1] != (PluginPage{"about", "About"}) {
		t.Errorf("pages: %+v", p.Pages)
	}
	if len(p.Actions) != 2 || p.Actions["php_version"].Service != "{php}" || p.Actions["list_files"].params["domain"] == nil {
		t.Errorf("actions: %+v", p.Actions)
	}
}

func TestBootstrapPluginPagesRender(t *testing.T) {
	p := withBootstrapPlugin(t)
	tr := i18n.NewManager(t.TempDir(), nil).Translator("en")
	type pageData struct {
		LayoutData
		Plugin *Plugin
		Page   PluginPage
	}
	render := func(t *testing.T, pg PluginPage) string {
		t.Helper()
		w := httptest.NewRecorder()
		data := pageData{LayoutData: LayoutData{T: tr, CurrentUsername: "stefan", HostingPlanName: "Gold", CSRFToken: "tok"}, Plugin: p, Page: pg}
		if err := RenderPluginPage(w, 200, data, p, pg.Slug); err != nil {
			t.Fatalf("%s: %v", pg.Slug, err)
		}
		body := w.Body.String()
		if w.Code != 200 || !strings.Contains(body, "</html>") || !strings.Contains(body, `var csrf_token = "tok"`) {
			t.Fatalf("%s isn't a full panel page:\n%.400s", pg.Slug, body)
		}
		return body
	}
	want := map[string][]string{
		"index": {"Bootstrap Plugin</h1>", `action="/plugins/bootstrap/action/php_version"`, `action="/plugins/bootstrap/action/list_files"`, `src="/plugins/bootstrap/static/app.js?v=` + p.Version + `"`, "Hello stefan"},
		"about": {"About</h1>", ">bootstrap</dd>", "stefan (Gold)"},
	}

	// the built-in templates and a theme folder, which renders with the modern kit
	for _, theme := range []string{"", "plain"} {
		if theme != "" {
			newTheme(t, theme)
			SetTheme(theme)
		}
		for _, pg := range p.Pages {
			body := render(t, pg)
			for _, s := range want[pg.Slug] {
				if !strings.Contains(body, s) {
					t.Errorf("theme %q page %s: missing %q", theme, pg.Slug, s)
				}
			}
		}
	}
}

func TestBootstrapPluginInMenus(t *testing.T) {
	withBootstrapPlugin(t)
	allowed := map[string]bool{"bootstrap": true}
	icon := "/plugins/bootstrap/icon.svg?v="

	var item *NavItem
	for _, it := range BuildSidebarNav(allowed, nil, "/plugins/bootstrap/about") {
		if it.MenuID == "plugin-bootstrap-menu" {
			item = &it
		}
	}
	if item == nil || item.Label != "Bootstrap Plugin" || item.Href != "/plugins/bootstrap" || !item.Active || item.Section != "Plugins" || !strings.Contains(string(item.Icon), icon) {
		t.Fatalf("modern sidebar: %+v", item)
	}
	tabs := BuildPageTabs(allowed, nil, "/plugins/bootstrap/about", TabContext{})
	if len(tabs) != 2 || tabs[0].Label != "Overview" || tabs[1].Href != "/plugins/bootstrap/about" || !tabs[1].Active {
		t.Errorf("tabs: %+v", tabs)
	}
	groups := BuildClassicSidebarNavKit(allowed, nil, "/plugins/bootstrap", ThemeClassic)
	last := groups[len(groups)-1]
	if last.MenuID != "plugin-bootstrap-menu" || !last.Open || len(last.Links) != 2 || !strings.Contains(string(last.Icon), icon) {
		t.Errorf("classic sidebar: %+v", last)
	}

	// the upsell plan has it, this one doesn't: greyed out, not hidden
	for _, it := range BuildSidebarNav(nil, allowed, "/") {
		if it.MenuID == "plugin-bootstrap-menu" && !it.Disabled {
			t.Error("upsell-only plugin should be disabled")
		}
	}
	for _, it := range BuildSidebarNav(map[string]bool{"domains": true}, nil, "/") {
		if it.MenuID == "plugin-bootstrap-menu" {
			t.Error("plugin shown to a plan without it")
		}
	}
}

// BOOTSTRAP_PLUGIN_DIR=~/bootstrap-openpanel-plugin go test ./internal/web -run Testdata checks the copy is still the same as the repo
func TestBootstrapTestdataMatchesRepo(t *testing.T) {
	repo := os.Getenv("BOOTSTRAP_PLUGIN_DIR")
	if repo == "" {
		t.Skip("BOOTSTRAP_PLUGIN_DIR not set")
	}
	copyDir := filepath.Join(bootstrapTestdata, "bootstrap")
	for _, top := range []string{"readme.txt", "actions.json", "templates", "static"} {
		filepath.Walk(filepath.Join(repo, top), func(path string, info os.FileInfo, err error) error {
			if err != nil || info.IsDir() {
				return err
			}
			rel, _ := filepath.Rel(repo, path)
			a, _ := os.ReadFile(path)
			b, err := os.ReadFile(filepath.Join(copyDir, rel))
			if err != nil || !bytes.Equal(a, b) {
				t.Errorf("%s differs from the repo, copy it into %s", rel, copyDir)
			}
			return nil
		})
	}
}
