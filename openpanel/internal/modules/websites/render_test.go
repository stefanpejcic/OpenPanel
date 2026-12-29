package websites

import (
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/appdeploy"
	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

func baseLayout(mgr *i18n.Manager, path string) web.LayoutData {
	userAllowed := map[string]bool{
		"dashboard": true, "websites": true, "wordpress": true, "filemanager": true, "autoinstaller": true,
	}
	return web.LayoutData{
		Title: "Test", BrandName: "Test Panel", CSRFToken: "test-csrf-token", PanelDir: "ltr",
		NavGroups: web.BuildClassicSidebarNav(userAllowed, nil, path), UserAllowed: userAllowed,
		UserAllowedJSON: web.UserAllowedList(userAllowed), CurrentUsername: "testuser",
		RequestPath: path, AdminPort: "2087", PasswordStrength: 50, T: mgr.Translator("en"),
		PageTabs: web.BuildPageTabs(userAllowed, nil, path, web.TabContext{}),
	}
}

func TestSitesPageParses(t *testing.T) {
	if sitesPage == nil {
		t.Fatal("sitesPage is nil")
	}
}

func TestRenderSitesPage(t *testing.T) {
	mgr := i18n.NewManager(t.TempDir(), nil)

	t.Run("with grouped sites", func(t *testing.T) {
		groups := []SiteGroup{
			{Type: "wordpress", Sites: []SiteRow{
				{SiteName: "example.com", DomainID: 1, AdminEmail: "admin@example.com", Version: "6.5", CreatedDate: "2026-01-01", Type: "WordPress", Container: "", Ports: ""},
			}},
			{Type: "static", Sites: []SiteRow{
				{SiteName: "static.example.com", DomainID: 2, AdminEmail: "", Version: "", CreatedDate: "2026-01-02", Type: "static", IsStatic: true},
			}},
		}
		data := SitesPageData{LayoutData: baseLayout(mgr, "/sites"), Groups: groups, ViewMode: "table"}
		w := httptest.NewRecorder()
		if err := sitesPage.Render(w, 200, data); err != nil {
			t.Fatalf("Render: %v", err)
		}
		assertScanControls(t, w.Body.String())
	})

	t.Run("no sites", func(t *testing.T) {
		data := SitesPageData{LayoutData: baseLayout(mgr, "/sites"), ViewMode: "table"}
		w := httptest.NewRecorder()
		if err := sitesPage.Render(w, 200, data); err != nil {
			t.Fatalf("Render: %v", err)
		}
		// manually installed sites need the scan button even before anything is listed
		assertScanControls(t, w.Body.String())
	})
}

func TestSitesPageFoundAppsBox(t *testing.T) {
	mgr := i18n.NewManager(t.TempDir(), nil)
	render := func(nodejs bool) string {
		layout := baseLayout(mgr, "/sites")
		layout.UserAllowed["nodejs"] = nodejs
		w := httptest.NewRecorder()
		if err := sitesPage.Render(w, 200, SitesPageData{LayoutData: layout, ViewMode: "table"}); err != nil {
			t.Fatalf("Render: %v", err)
		}
		return w.Body.String()
	}
	on := render(true)
	if n := strings.Count(on, `id="scanForNodeApps"`); n != 1 || !strings.Contains(on, `"/json/found-apps"`) {
		t.Errorf("Node apps section appears %d times with nodejs allowed, want 1", n)
	}
	// the list is fed by a nodejs-only endpoint, so the section stays out when the plan has no Node.js
	if strings.Contains(render(false), `id="scanForNodeApps"`) {
		t.Error("Node apps section rendered without nodejs")
	}
}

func assertScanControls(t *testing.T, body string) {
	t.Helper()
	for _, id := range []string{`id="scanForSitesButton"`, `id="scanForSitesExplain"`, `id="scanForSitesConfirm"`, `id="scanForSitesAdd"`, `id="scanForSitesList"`, `"/sites/scan"`, `"/sites/scan/add"`} {
		if n := strings.Count(body, id); n != 1 {
			t.Errorf("%s appears %d times, want 1", id, n)
		}
	}
}

func TestRenderWebsiteBuilderPage(t *testing.T) {
	mgr := i18n.NewManager(t.TempDir(), nil)
	data := WebsiteBuilderPageData{
		pageData: pageData{
			LayoutData: baseLayout(mgr, "/website"), CurrentDomain: "example.com",
			Docroot: "/var/www/html/example.com", PagespeedAPIKeyValue: "",
		},
		Container: ContainerInfo{ID: 1, SiteName: "example.com", Type: "websitebuilder", CreatedDate: "2026-01-01"},
	}
	w := httptest.NewRecorder()
	if err := websiteBuilderPage.Render(w, 200, data); err != nil {
		t.Fatalf("Render: %v", err)
	}
}

func TestRenderPythonNodeAppsPage(t *testing.T) {
	mgr := i18n.NewManager(t.TempDir(), nil)

	render := func(t *testing.T, pm2Status, appType string) {
		data := PythonNodeAppsPageData{
			pageData: pageData{
				LayoutData: baseLayout(mgr, "/website"), CurrentDomain: "example.com",
				Docroot: "/var/www/html/example.com",
			},
			Container: ContainerInfo{
				ID: 1, SiteName: "example.com", Type: appType, Container: "myapp_python",
				Version: "3.12", CreatedDate: "2026-01-01",
			},
			PM2Data:        map[string]string{"prefix": "MYAPP_PY_", "status": pm2Status},
			Service:        "myapp",
			Type:           appType,
			PM2Status:      pm2Status,
			CPU:            "1",
			RAM:            "1",
			PIDs:           "100",
			CurrentVersion: "3.12",
		}
		w := httptest.NewRecorder()
		if err := pythonNodeAppsPage.Render(w, 200, data); err != nil {
			t.Fatalf("Render: %v", err)
		}
		// apps started by a custom command have no startup file, the edit form must still save them
		if strings.Contains(w.Body.String(), `required id="startup_file"`) {
			t.Error("startup file is required on the edit form")
		}
		if strings.Contains(w.Body.String(), `id="rebuildButton"`) {
			t.Error("Rebuild shown for an app without a build step")
		}
		if strings.Contains(w.Body.String(), `id="buildFailedNotice"`) {
			t.Error("build failed notice shown for a healthy app")
		}
		data.CanRebuild = true
		data.BuildFailed = true
		w = httptest.NewRecorder()
		if err := pythonNodeAppsPage.Render(w, 200, data); err != nil {
			t.Fatalf("Render: %v", err)
		}
		if body := w.Body.String(); !strings.Contains(body, `id="rebuildButton"`) || !strings.Contains(body, "/pm2/rebuild/") {
			t.Error("Rebuild button missing")
		}
		// a failed build leaves the container running, the page must not call that Active
		if body := w.Body.String(); !strings.Contains(body, `id="buildFailedNotice"`) || !strings.Contains(body, "Build failed") {
			t.Error("build failed state not shown")
		}
	}

	t.Run("python running", func(t *testing.T) { render(t, "true", "python") })
	t.Run("nodejs stopped", func(t *testing.T) { render(t, "false", "nodejs") })
	t.Run("unknown status", func(t *testing.T) { render(t, "unknown", "python") })
}

// every site manager page with a Git tab shows it only when the git module is allowed
func TestSiteManagerGitTab(t *testing.T) {
	mgr := i18n.NewManager(t.TempDir(), nil)
	for _, gitOn := range []bool{true, false} {
		layout := baseLayout(mgr, "/website")
		layout.UserAllowed["git"] = gitOn
		pd := pageData{LayoutData: layout, CurrentDomain: "example.com", Docroot: "/var/www/html/example.com"}

		pages := map[string]func(*httptest.ResponseRecorder) error{
			"wordpress": func(w *httptest.ResponseRecorder) error {
				return wpSinglePage.Render(w, 200, WPSinglePageData{pageData: pd, Container: ContainerInfo{SiteName: "example.com"}})
			},
			"php": func(w *httptest.ResponseRecorder) error {
				return phpAppPage.Render(w, 200, PHPAppPageData{pageData: pd})
			},
		}
		for cmsType, p := range cmsPages {
			cmsType, p := cmsType, p
			pages[cmsType] = func(w *httptest.ResponseRecorder) error {
				return p.page.Render(w, 200, CMSAppPageData{pageData: pd, App: web.NewAppNames(cmsType, p.name), DBInfo: map[string]string{}})
			}
		}

		for name, render := range pages {
			w := httptest.NewRecorder()
			if err := render(w); err != nil {
				t.Fatalf("%s: Render: %v", name, err)
			}
			body := w.Body.String()
			hasTab := strings.Contains(body, `id="git-tab"`) && strings.Contains(body, `id="git" role="tabpanel"`)
			if hasTab != gitOn {
				t.Errorf("%s: git tab shown = %v, want %v", name, hasTab, gitOn)
			}
			// the vertical section rail has room for every tab, only the horizontal bar folds into More
			if !strings.Contains(body, "op-mgr-rail") && !strings.Contains(body, "data-tab-overflow") {
				t.Errorf("%s: tab bar is missing data-tab-overflow", name)
			}
		}
	}
}

// the WordPress debugging tab shows the site's latest errors only when error_logs is allowed, below the debug.log card
func TestWPDebuggingErrorLogs(t *testing.T) {
	mgr := i18n.NewManager(t.TempDir(), nil)
	for _, on := range []bool{true, false} {
		layout := baseLayout(mgr, "/website")
		layout.UserAllowed["error_logs"] = on
		pd := pageData{LayoutData: layout, CurrentDomain: "example.com/blog", Docroot: "/var/www/html/example.com/blog"}
		w := httptest.NewRecorder()
		if err := wpSinglePage.Render(w, 200, WPSinglePageData{pageData: pd, Container: ContainerInfo{SiteName: "example.com/blog"}}); err != nil {
			t.Fatalf("Render: %v", err)
		}
		body := w.Body.String()
		shown := strings.Contains(body, `href="/error-logs?domain=example.com%2fblog&exact=1"`) && strings.Contains(body, "exact: 1, limit: 10, format: 'json'")
		if shown != on {
			t.Errorf("error logs block shown = %v, want %v", shown, on)
		}
		if on && strings.Index(body, "exact: 1, limit: 10") < strings.Index(body, `x-data="wpDebugLog()"`) {
			t.Error("error logs block should come after the debug.log card")
		}
	}
}

func TestAppPageShowsLastRestart(t *testing.T) {
	now := time.Now()
	hash := strings.Repeat("ab", 20)
	for status, want := range map[string]string{
		"":                       "",
		appdeploy.Checking:       "Checking the last restart",
		appdeploy.RollingBack:    "Going back to the last working commit",
		appdeploy.RolledBack:     "the last working one is running",
		appdeploy.RollbackFailed: "Neither the newest commit",
		appdeploy.Failed:         "The app didn&#39;t come up",
	} {
		data := runtimeData(t, "nodejs", "example.com", "shop", true)
		if status != "" {
			data.LastRestart = &appdeploy.State{ID: "x", Status: status, Reason: appdeploy.Crashed, Commit: hash, LastGood: hash, Logs: []string{"<b>boom</b>"}, StartedAt: now}
		}
		w := httptest.NewRecorder()
		if err := pythonNodeAppsPage.Render(w, 200, data); err != nil {
			t.Fatalf("%s: %v", status, err)
		}
		body := w.Body.String()
		if status == "" {
			if strings.Contains(body, `id="last-restart"`) {
				t.Error("notice without a restart to tell about")
			}
			continue
		}
		if !strings.Contains(strings.ReplaceAll(body, "didn't", "didn&#39;t"), want) {
			t.Errorf("%s: %q is missing", status, want)
		}
		if strings.Contains(body, "<b>boom") {
			t.Errorf("%s: log lines aren't escaped", status)
		}
		if polls := strings.Contains(body, "/pm2/last-restart/"); polls != data.LastRestart.Running() {
			t.Errorf("%s: polls = %v", status, polls)
		}
	}
}
