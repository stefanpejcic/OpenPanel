package dashboard

import (
	"net/http/httptest"
	"regexp"
	"strings"
	"testing"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

func set(names ...string) map[string]bool {
	out := map[string]bool{"dashboard": true}
	for _, n := range names {
		out[n] = true
	}
	return out
}

func renderQuick(t *testing.T, allowed map[string]bool, change func(*DashboardPageData), sites ...UserWebsite) (string, *QuickForms) {
	t.Helper()
	mgr := i18n.NewManager(t.TempDir(), nil)
	data := DashboardPageData{
		LayoutData: web.LayoutData{Title: "Dashboard", CSRFToken: "x", PanelDir: "ltr", MenuStyle: "modern",
			NavItems: web.BuildSidebarNav(allowed, nil, "/dashboard"), UserAllowed: allowed,
			UserAllowedJSON: web.UserAllowedList(allowed), CurrentUsername: "u", RequestPath: "/dashboard", T: mgr.Translator("en")},
		View: "overview", ShowSites: sitesAllowed(allowed),
	}
	if change != nil {
		change(&data)
	}
	if data.AltList != nil {
		data.AltList.setLinks(allowed)
	}
	data.Quick = buildQuick(testApp(t), data, []appctx.Domain{{DomainID: 7, DomainURL: "example.com", Docroot: "/var/www/html/example.com"}, {DomainID: 8, DomainURL: "abc.onion"}}, sites, "u")
	w := httptest.NewRecorder()
	if err := dashboardPage.Render(w, 200, data); err != nil {
		t.Fatalf("Render: %v", err)
	}
	return w.Body.String(), data.Quick
}

func TestQuickTiles(t *testing.T) {
	tr := i18n.NewManager(t.TempDir(), nil).Translator("en")
	ids := func(tiles []QuickTile) string {
		var s []string
		for _, x := range tiles {
			s = append(s, x.ID)
		}
		return strings.Join(s, " ")
	}
	all := set("wordpress", "website_builder", "joomla", "nodejs", "git")
	for _, c := range []struct {
		allowed map[string]bool
		types   []string
		ai      bool
		want    string
	}{
		{all, nil, true, "wordpress git ai"},
		{all, []string{"nodejs", "nodejs", "wordpress"}, true, "nodejs git ai"},
		{all, nil, false, "wordpress website-builder git"},
		{set("wordpress", "website_builder", "joomla", "nodejs"), []string{"joomla"}, false, "joomla wordpress website-builder"},
		{set("docker"), nil, false, ""},
	} {
		if got := ids(newQuickTiles(tr, c.allowed, c.types, c.ai)); got != c.want {
			t.Errorf("%v: got %q, want %q", c.types, got, c.want)
		}
	}
}

func TestQuickFormsFollowThePlan(t *testing.T) {
	body, q := renderQuick(t, set("domains", "autoinstaller", "wordpress", "git"), nil)
	for _, want := range []string{`data-panel="domain"`, `data-panel="site"`, `data-tile="wordpress"`, `data-tile="git"`, `id="dq-inline"`, "Connect a GitHub account"} {
		if !strings.Contains(body, want) {
			t.Errorf("missing %s", want)
		}
	}
	for _, no := range []string{`data-panel="quick"`, `data-tile="ai"`, `id="dq-root"`, "Change docroot"} {
		if strings.Contains(body, no) {
			t.Errorf("didn't expect %s", no)
		}
	}
	if len(q.Domains) != 1 || q.Domains[0].ID != 7 {
		t.Errorf("a Tor address can't have a site: %+v", q.Domains)
	}

	if body, q = renderQuick(t, set("usage"), nil); q != nil || strings.Contains(body, `id="dq"`) {
		t.Error("nothing to add on this plan, so no buttons")
	}

	// the empty table has no form when the plan is full
	body, _ = renderQuick(t, set("domains", "autoinstaller", "wordpress"), func(d *DashboardPageData) { d.WebsitesLimit, d.UserWebsitesCount = 1, 1 })
	if strings.Contains(body, `data-panel="site"`) || strings.Contains(body, `id="dq-inline"`) || !strings.Contains(body, "You have used all 1 websites on your plan.") {
		t.Error("New website should only say why it's off at the limit")
	}
}

// buttons come from the server with their text, an empty one used to flash on load
func TestQuickButtonsHaveText(t *testing.T) {
	btn := regexp.MustCompile(`(?s)<a href="([^"]+)" role="button"[^>]*>(.*?)</a>`)
	tag := regexp.MustCompile(`<[^>]*>`)
	for kind, label := range map[string]string{"emails": "New email", "databases": "New database", "ftp": "New FTP account", "containers": "New service", "domains": "Add domain"} {
		for _, rows := range []int{0, 1} {
			body, _ := renderQuick(t, set("domains", "emails", "mysql", "ftp", "docker", "webmail"), func(d *DashboardPageData) {
				d.AltList = &DashboardList{Kind: kind, Title: "T", Href: map[string]string{"databases": "/mysql"}[kind], NameLabel: "Name", HasState: kind == "containers", Empty: "None", Rows: make([]DashboardListRow, rows)}
			})
			found := false
			for _, m := range btn.FindAllStringSubmatch(body, -1) {
				text := strings.TrimSpace(tag.ReplaceAllString(m[2], ""))
				if text == "" {
					t.Errorf("%s: button to %s has no text", kind, m[1])
				}
				found = found || text == label
			}
			if !found {
				t.Errorf("%s with %d rows: no %q button", kind, rows, label)
			}
			if got := strings.Contains(body, `id="dq-inline"`); got != (rows == 0) {
				t.Errorf("%s with %d rows: form inside the table = %v", kind, rows, got)
			}
		}
	}
}

func TestRowLinks(t *testing.T) {
	all := set("webmail", "phpmyadmin", "gavran", "terminal")
	for _, c := range []struct {
		kind    string
		row     DashboardListRow
		allowed map[string]bool
		want    string
	}{
		{"emails", DashboardListRow{Name: "a@b.c"}, all, "/webmail/a@b.c"},
		{"emails", DashboardListRow{Name: "a@b.c"}, set(), ""},
		{"databases", DashboardListRow{Name: "x y", Href: "/mysql"}, all, "/phpmyadmin/?route=/database/structure&db=x+y /mysql/gavran"},
		{"databases", DashboardListRow{Name: "x", Href: "/postgresql"}, all, "/postgresql/gavran"},
		{"databases", DashboardListRow{Name: "x", Href: "/mongodb"}, all, ""},
		{"containers", DashboardListRow{Name: "redis", State: "Stopped"}, all, "/containers/logs?container=redis&lines=20"},
	} {
		var got []string
		for _, l := range rowLinks(c.kind, c.row, c.allowed) {
			got = append(got, l.Href)
		}
		if strings.Join(got, " ") != c.want {
			t.Errorf("%s: %v, want %q", c.kind, got, c.want)
		}
	}
	l := DashboardList{Kind: "emails"}
	if l.setLinks(set()); l.HasLinks() {
		t.Error("no webmail, so no Actions column")
	}
}

func TestToolDescriptionsAreForRealTools(t *testing.T) {
	seen := map[string]bool{}
	for _, sections := range [][]Section{plannerSections(), plannerClassicSections()} {
		for _, s := range sections {
			for _, it := range s.Items {
				seen[it.Href] = true
			}
		}
	}
	// apps come from the auto installer list
	for _, it := range websitesItems(nil, dashboardAppKeys, web.ThemeClassic) {
		seen[it.Href] = true
	}
	for href := range toolDescs {
		if !seen[href] {
			t.Errorf("description for %s, no tool goes there", href)
		}
	}
}
