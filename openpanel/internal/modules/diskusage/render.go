package diskusage

import (
	"log"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/dirscan"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/dashboard"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

var diskUsagePage = web.MustLoadPage(
	"base.html",
	"partials/_header.html",
	"partials/_footer.html",
	"partials/_service.html",
	"partials/_search.html",
	"partials/_impersonate.html",
	"partials/_service_js.html",
	"partials/punnycode.html",
	"partials/theme_switcher.html",
	"files/disk_usage.html",
)

// Breadcrumb is one segment of the /disk-usage/... path trail.
type Breadcrumb struct {
	Name, Path string
	Last       bool
}

// buildBreadcrumbs builds the breadcrumb trail for the current path: each crumb links to the cumulative path through itself
func buildBreadcrumbs(root, urlPath string) []Breadcrumb {
	trimmed := strings.Trim(urlPath, "/")
	var parts []string
	for _, p := range strings.Split(trimmed, "/") {
		if p != "" && p != root {
			parts = append(parts, p)
		}
	}
	crumbs := make([]Breadcrumb, len(parts))
	for i, part := range parts {
		escaped := make([]string, i+1)
		for j, p := range parts[:i+1] {
			escaped[j] = url.PathEscape(p)
		}
		crumbs[i] = Breadcrumb{
			Name: part,
			Path: "/" + root + "/" + strings.Join(escaped, "/"),
			Last: i == len(parts)-1,
		}
	}
	return crumbs
}

// docrootVolume is the account's html_data volume under the home dir, the only folder the File Manager shows
var docrootVolume = regexp.MustCompile(`^/disk-usage/docker-data/volumes/[^/]+_html_data/_data/`)

// fileManagerBase is the /files/ link for the folder at base, the old /disk-usage/files/ check pointed at /home/<ctx>/files which the File Manager never shows
func fileManagerBase(base string) (string, bool) {
	prefix := docrootVolume.FindString(base)
	if prefix == "" {
		return "", false
	}
	return "/files/" + strings.TrimPrefix(base, prefix), true
}

// escapePath escapes each segment of the decoded URL path, html/template leaves # ? and %XX in hrefs as they are
func escapePath(p string) string {
	parts := strings.Split(p, "/")
	for i, part := range parts {
		parts[i] = url.PathEscape(part)
	}
	return strings.Join(parts, "/")
}

// Row is one folders_to_navigate table row.
type Row struct {
	Directory, Count, Href, FileManagerHref string
	Share                                   string  // of this folder, like 12%
	ShareWidth                              float64 // the same for the bar
}

// buildRows turns the counted folders into table rows with links and their share of this folder
func buildRows(res dirscan.Result, urlPath string) []Row {
	base := escapePath(urlPath)
	rows := make([]Row, 0, len(res.Entries))
	for _, e := range res.Entries {
		row := Row{Directory: e.Name, Count: dirscan.HumanKB(e.Value), Href: base + url.PathEscape(e.Name) + "/"}
		row.ShareWidth, row.Share = dirscan.Share(e.Value, res.Total)
		if fmBase, ok := fileManagerBase(base); ok {
			row.FileManagerHref = fmBase + url.PathEscape(e.Name)
		}
		rows = append(rows, row)
	}
	return rows
}

// DiskUsagePageData is disk_usage.html's template context.
type DiskUsagePageData struct {
	web.LayoutData
	Breadcrumbs []Breadcrumb
	Rows        []Row
	ShowUpLink  bool
	UpLink      string
	KPIs        DiskKPIs
	CountedAt   time.Time
}

// pagePath is the request path with a trailing slash, what the row links are built on
func pagePath(r *http.Request) string {
	if !strings.HasSuffix(r.URL.Path, "/") {
		return r.URL.Path + "/"
	}
	return r.URL.Path
}

func renderDiskUsagePage(a *appctx.App, w http.ResponseWriter, r *http.Request, res dirscan.Result, quota *dashboard.DiskInodes, trashBytes int64, trashOK bool) {
	layout, _, err := web.BuildLayoutData(a, w, r, "Disk usage")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	urlPath := pagePath(r)

	data := DiskUsagePageData{
		LayoutData:  layout,
		Breadcrumbs: buildBreadcrumbs("disk-usage", urlPath),
		Rows:        buildRows(res, urlPath),
		CountedAt:   res.At,
	}
	data.KPIs = buildDiskKPIs(quota, data.Rows, urlPath == "/disk-usage/", trashBytes, trashOK)
	if layout.UserAllowed["trash"] {
		data.KPIs.TrashHref = "/files.trash"
	}
	if urlPath != "/disk-usage/" {
		data.ShowUpLink = true
		trimmed := strings.TrimSuffix(escapePath(urlPath), "/")
		if idx := strings.LastIndex(trimmed, "/"); idx != -1 {
			data.UpLink = trimmed[:idx]
		}
	}

	if err := diskUsagePage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("DISK_USAGE - template render error: %v", err)
	}
}

var pendingPage = web.MustLoadPage(
	"base.html",
	"partials/_header.html",
	"partials/_footer.html",
	"partials/_service.html",
	"partials/_search.html",
	"partials/_impersonate.html",
	"partials/_service_js.html",
	"partials/punnycode.html",
	"partials/theme_switcher.html",
	"files/folders_pending.html",
)

// PendingPageData is folders_pending.html's template context, the page before the folders are counted.
type PendingPageData struct {
	web.LayoutData
	Heading, ValueLabel, Root string
	Breadcrumbs               []Breadcrumb
	Folders                   []string
}

func renderPendingPage(a *appctx.App, w http.ResponseWriter, r *http.Request, folder string) {
	layout, _, err := web.BuildLayoutData(a, w, r, "Disk usage")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	data := PendingPageData{
		LayoutData: layout, Heading: layout.T.Get("Disk usage"), ValueLabel: layout.T.Get("Size"), Root: "/disk-usage/",
		Breadcrumbs: buildBreadcrumbs("disk-usage", r.URL.Path), Folders: dirscan.Subfolders(folder),
	}
	if err := pendingPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("DISK_USAGE - template render error: %v", err)
	}
}
