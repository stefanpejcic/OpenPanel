package inodes

import (
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/dirscan"
	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

func baseLayout(mgr *i18n.Manager, path string) web.LayoutData {
	userAllowed := map[string]bool{"dashboard": true, "inodes": true}
	return web.LayoutData{
		Title: "Test", BrandName: "Test Panel", CSRFToken: "test-csrf-token", PanelDir: "ltr",
		NavGroups: web.BuildClassicSidebarNav(userAllowed, nil, path), UserAllowed: userAllowed,
		UserAllowedJSON: web.UserAllowedList(userAllowed), CurrentUsername: "testuser",
		RequestPath: path, AdminPort: "2087", T: mgr.Translator("en"),
	}
}

func TestRenderInodesPage(t *testing.T) {
	mgr := i18n.NewManager(t.TempDir(), nil)
	data := InodesPageData{
		LayoutData:  baseLayout(mgr, "/inodes-explorer/"),
		Breadcrumbs: buildBreadcrumbs("inodes-explorer", "/inodes-explorer/sub/"),
		Rows:        rowsOf("150 dir1\n42 dir2", "/inodes-explorer/"),
		CountedAt:   time.Now(), ShowUpLink: true, UpLink: "/inodes-explorer",
	}
	w := httptest.NewRecorder()
	if err := inodesPage.Render(w, 200, data); err != nil {
		t.Fatalf("Render: %v", err)
	}
	body := w.Body.String()
	for _, want := range []string{"dir1", "150", "dir2", "Up one level", "Counted at", "width: 78.1%"} {
		if !strings.Contains(body, want) {
			t.Errorf("rendered inodes page missing %q", want)
		}
	}
}

func TestInodesTextCountsOwnFiles(t *testing.T) {
	res := dirscan.Result{Total: 197, Entries: []dirscan.Entry{{Name: "dir1", Value: 150}, {Name: "dir2", Value: 2}}}
	if got := inodesText(res); got != "150 dir1\n45 .\n2 dir2" {
		t.Fatalf("got %q", got)
	}
}

// links were built from the decoded path, so a folder named a#b sent the browser to /inodes-explorer/a
func TestBuildRowsEscapesCurrentPath(t *testing.T) {
	cases := map[string]string{
		"/inodes-explorer/a#b/":  "/inodes-explorer/a%23b/sub/",
		"/inodes-explorer/a?b/":  "/inodes-explorer/a%3Fb/sub/",
		"/inodes-explorer/x%41/": "/inodes-explorer/x%2541/sub/",
	}
	for urlPath, want := range cases {
		if rows := rowsOf("3 sub", urlPath); len(rows) != 1 || rows[0].Href != want {
			t.Errorf("rows under %q: %+v, want Href %q", urlPath, rows, want)
		}
	}
}

// a folder named " lead" used to link to /inodes-explorer/lead/
func TestBuildRowsKeepsLeadingSpaces(t *testing.T) {
	rows := rowsOf("7  lead\n3 plain\n", "/inodes-explorer/")
	if len(rows) != 2 || rows[0].Directory != " lead" || rows[0].Href != "/inodes-explorer/%20lead/" || rows[1].Directory != "plain" {
		t.Fatalf("got %+v", rows)
	}
}

// the File Manager link only showed under /inodes-explorer/files/, which isn't the File Manager's root
func TestFileManagerLinkForDocroot(t *testing.T) {
	cases := map[string]string{
		"/inodes-explorer/docker-data/volumes/u_html_data/_data/":     "/files/site",
		"/inodes-explorer/docker-data/volumes/u_html_data/_data/a b/": "/files/a%20b/site",
		"/inodes-explorer/files/":                                     "",
		"/inodes-explorer/":                                           "",
		"/inodes-explorer/docker-data/volumes/u_mysql_data/_data/":    "",
	}
	for urlPath, want := range cases {
		if rows := rowsOf("3 site", urlPath); len(rows) != 1 || rows[0].FileManagerHref != want {
			t.Errorf("under %q: %+v, want FileManagerHref %q", urlPath, rows, want)
		}
	}
}

// rowsOf builds the rows from "<value> <folder>" lines
func rowsOf(lines, urlPath string) []Row {
	var res dirscan.Result
	for line := range strings.Lines(lines) {
		line = strings.TrimSuffix(line, "\n")
		i := strings.IndexAny(line, " \t")
		num, name := line[:i], line[i+1:]
		v := atoi(num)
		res.Entries = append(res.Entries, dirscan.Entry{Name: name, Value: v})
		res.Total += v
	}
	return buildRows(res, urlPath)
}

func atoi(s string) int64 {
	n, _ := strconv.ParseInt(s, 10, 64)
	return n
}

func TestPendingPage(t *testing.T) {
	mgr := i18n.NewManager(t.TempDir(), nil)
	w := httptest.NewRecorder()
	data := PendingPageData{LayoutData: baseLayout(mgr, "/x/"), Heading: "Usage", ValueLabel: "Size", Root: "/x/", Folders: []string{"docker-data", "<b>x"}}
	if err := pendingPage.Render(w, 200, data); err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{"docker-data", "&lt;b&gt;x", "Counting the folders", "?ready=1", `href="/x/"`} {
		if !strings.Contains(w.Body.String(), want) {
			t.Errorf("missing %q", want)
		}
	}
}
