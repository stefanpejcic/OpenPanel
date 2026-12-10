package filemanager

import (
	"net/http/httptest"
	"regexp"
	"strings"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

func baseLayout(mgr *i18n.Manager, path string) web.LayoutData {
	userAllowed := map[string]bool{"dashboard": true, "filemanager": true, "trash": true}
	return web.LayoutData{
		Title: "Test", BrandName: "Test Panel", CSRFToken: "test-csrf-token", PanelDir: "ltr",
		NavGroups: web.BuildClassicSidebarNav(userAllowed, nil, path), UserAllowed: userAllowed,
		UserAllowedJSON: web.UserAllowedList(userAllowed), CurrentUsername: "testuser",
		RequestPath: path, AdminPort: "2087", T: mgr.Translator("en"),
	}
}

// TestRenderFilesPage exercises filemanager.html + every included partial through html/template's real executor, covering both the populated-directory and empty-directory branches
func TestRenderFilesPage(t *testing.T) {
	mgr := i18n.NewManager(t.TempDir(), nil)

	t.Run("populated, classic view", func(t *testing.T) {
		rows := []ViewRow{
			{Index: 0, Name: "reports", Type: "directory", Permissions: "drwxr-xr-x", Href: "/files/documents/reports?view=classic"},
			{Index: 1, Name: "notes.txt", Type: "file", Size: "123", Date: "Jan 1 12:00", Permissions: "-rw-r--r--", DownloadURL: "/file-manager/download-file/notes.txt?path_param=documents"},
			{Index: 2, Name: "link", Type: "symlink", LinkTarget: "notes.txt", Permissions: "lrwxrwxrwx"},
		}
		data := FilesPageData{
			LayoutData: baseLayout(mgr, "/files/documents"), PathParam: "documents", View: "classic",
			Breadcrumbs: buildBreadcrumbs("documents"),
			Directories: rows[:1], Files: rows[1:], Rows: rows,
			ShowUpLink: true, UpLink: "/files?view=classic",
			HasReadme: true, ReadmeContent: "# hello",
			FilemanagerUploadSize: 500, FilemanagerEditSize: 5, FilemanagerViewSize: 5, FilemanagerDownloadSize: 500, FilemanagerUploadBatchSize: 1000,
			Extensions: ".txt .php", Images: ".jpg .png", Archives: ".zip .tar",
			CurrentPage: 1, TotalPages: 1, TotalFiles: 3, StartLineNumber: 1, EndLineNumber: 3,
			PageEntries: buildPageEntries(1, 1),
		}
		w := httptest.NewRecorder()
		if err := filesPage.Render(w, 200, data); err != nil {
			t.Fatalf("Render: %v", err)
		}
		body := w.Body.String()
		for _, want := range []string{"reports", "notes.txt", "link", "notes.txt)", "Go up", "README.md", "Skip the trash"} {
			if !strings.Contains(body, want) {
				t.Errorf("rendered files page missing %q", want)
			}
		}
		// the drop zone splits a selection into requests of this size
		if !regexp.MustCompile(`MAX_BATCH_BYTES = \(\s*1000\s*\|\|`).MatchString(body) {
			t.Error("drop zone doesn't get the upload batch size")
		}
		// filemanager.js swaps these two when a folder opens without a reload
		if !strings.Contains(body, `<div id="fmListing" data-path="documents">`) {
			t.Error("listing wrapper missing or without its path")
		}
		if !strings.Contains(body, `id="fmCrumbs"`) {
			t.Error("breadcrumb list has no id")
		}
		// the table belongs inside the wrapper, the toolbar and scripts outside so they survive a swap
		listing := body[strings.Index(body, `id="fmListing"`):]
		if strings.Index(listing, `id="filemanager_table"`) < 0 || strings.Index(listing, `id="filemanager_table"`) > strings.Index(listing, "js/filemanager.js") {
			t.Error("table isn't inside the listing wrapper")
		}
		if strings.Index(body, `id="mainButtons"`) > strings.Index(body, `id="fmListing"`) {
			t.Error("toolbar is inside the listing wrapper")
		}
	})

	t.Run("empty directory", func(t *testing.T) {
		data := FilesPageData{
			LayoutData: baseLayout(mgr, "/files"), View: "classic",
			FilemanagerUploadSize: 500,
		}
		w := httptest.NewRecorder()
		if err := filesPage.Render(w, 200, data); err != nil {
			t.Fatalf("Render: %v", err)
		}
		body := w.Body.String()
		if !strings.Contains(body, "This folder is empty") {
			t.Error("expected empty-directory message")
		}
		// an empty folder can fill up without a reload, so it needs the toolbar, scripts and picker too
		for _, want := range []string{`id="fmListing"`, `id="mainButtons"`, "js/filemanager.js", `id="fmPickerModal"`, `id="SelectAll-button"`} {
			if !strings.Contains(body, want) {
				t.Errorf("empty folder page missing %q", want)
			}
		}
		if !regexp.MustCompile(`class="[^"]* hidden"[^>]*id="mainButtons"`).MatchString(body) {
			t.Error("toolbar should start hidden in an empty folder")
		}
		if strings.Contains(body, `id="filemanager_table"`) {
			t.Error("empty folder shouldn't render the table")
		}
	})

	t.Run("pagination", func(t *testing.T) {
		rows := []ViewRow{{Index: 0, Name: "a.txt", Type: "file"}}
		data := FilesPageData{
			LayoutData: baseLayout(mgr, "/files"), View: "classic",
			Files: rows, Rows: rows,
			CurrentPage: 5, TotalPages: 10, TotalFiles: 500,
			StartLineNumber: 401, EndLineNumber: 500,
			PrevPage: 4, NextPage: 6,
			PageEntries: buildPageEntries(5, 10),
		}
		w := httptest.NewRecorder()
		if err := filesPage.Render(w, 200, data); err != nil {
			t.Fatalf("Render: %v", err)
		}
		body := w.Body.String()
		if !strings.Contains(body, "page=4") || !strings.Contains(body, "page=6") {
			t.Error("expected prev/next page links")
		}
	})
}

func TestBuildPageEntries(t *testing.T) {
	entries := buildPageEntries(5, 10)
	var got []int
	var ellipses int
	for _, e := range entries {
		if e.IsEllipsis {
			ellipses++
			continue
		}
		got = append(got, e.Number)
	}
	want := []int{1, 3, 4, 5, 6, 7, 10}
	if len(got) != len(want) {
		t.Fatalf("got page numbers %v, want %v", got, want)
	}
	for i, n := range want {
		if got[i] != n {
			t.Errorf("page[%d] = %d, want %d", i, got[i], n)
		}
	}
	if ellipses != 2 {
		t.Errorf("expected 2 ellipses (page 2 and page 9), got %d", ellipses)
	}
}

func TestBuildBreadcrumbs(t *testing.T) {
	crumbs := buildBreadcrumbs("a/b/c")
	if len(crumbs) != 3 {
		t.Fatalf("expected 3 breadcrumbs, got %d: %+v", len(crumbs), crumbs)
	}
	if crumbs[0].Path != "a" || crumbs[1].Path != "a/b" || crumbs[2].Path != "a/b/c" {
		t.Errorf("unexpected breadcrumb paths: %+v", crumbs)
	}
	if !crumbs[2].Last || crumbs[0].Last || crumbs[1].Last {
		t.Errorf("unexpected Last flags: %+v", crumbs)
	}
}

func TestRenderUploadPage(t *testing.T) {
	mgr := i18n.NewManager(t.TempDir(), nil)
	data := UploadPageData{
		LayoutData: baseLayout(mgr, "/file-manager/upload"), PathParam: "documents", FilemanagerUploadSize: 500, FilemanagerUploadBatchSize: 1000,
	}
	w := httptest.NewRecorder()
	if err := uploadPage.Render(w, 200, data); err != nil {
		t.Fatalf("Render: %v", err)
	}
	body := w.Body.String()
	for _, want := range []string{"documents", "Max size:", "500 MB", "Download from URL instead"} {
		if !strings.Contains(body, want) {
			t.Errorf("rendered upload page missing %q", want)
		}
	}
	if !regexp.MustCompile(`MAX_BATCH_BYTES = \(\s*1000\s*\|\|`).MatchString(body) {
		t.Error("upload page doesn't get the upload batch size")
	}
}

func TestRenderEditFilePage(t *testing.T) {
	mgr := i18n.NewManager(t.TempDir(), nil)

	t.Run("regular file", func(t *testing.T) {
		data := EditFilePageData{
			LayoutData: baseLayout(mgr, "/file-manager/edit-file/documents/notes.txt"),
			FilePath:   "documents/notes.txt", FilePathJSON: jsonString("documents/notes.txt"),
			FileContent: "hello world", FileContentJSON: jsonString("hello world"),
			Editor: "monaco", EditorLabel: "Monaco",
			EditorOptions: []EditorOption{{Value: "monaco", Label: "Monaco", Selected: true}, {Value: "text", Label: "Plain Text"}},
			Breadcrumbs:   buildBreadcrumbs("documents/notes.txt"),
		}
		w := httptest.NewRecorder()
		if err := editFilePage.Render(w, 200, data); err != nil {
			t.Fatalf("Render: %v", err)
		}
		body := w.Body.String()
		for _, want := range []string{"Edit file", "documents", "notes.txt", "hello world", "Monaco",
			`value="/var/www/html/documents/notes.txt"`, "data-fe-reopen", "data-fe-encoding", "data-fe-undo", "data-fe-mode",
			"js/file-editor.js", "js/editor-draft.js", "data-op-draft"} {
			if !strings.Contains(body, want) {
				t.Errorf("rendered edit_file page missing %q", want)
			}
		}
	})

	t.Run("special wpcli themes file", func(t *testing.T) {
		data := EditFilePageData{
			LayoutData: baseLayout(mgr, "/file-manager/edit-file/wpcli_themes.txt"),
			FilePath:   "wpcli_themes.txt", FilePathJSON: jsonString("wpcli_themes.txt"),
			FileContent: "twentytwentyfour", FileContentJSON: jsonString("twentytwentyfour"),
			Editor: "text", EditorLabel: "Plain Text",
			EditorOptions: []EditorOption{{Value: "text", Label: "Plain Text", Selected: true}},
		}
		w := httptest.NewRecorder()
		if err := editFilePage.Render(w, 200, data); err != nil {
			t.Fatalf("Render: %v", err)
		}
		if !strings.Contains(w.Body.String(), "Edit WordPress themes set") {
			t.Error("expected the wpcli_themes.txt special-case title")
		}
	})
}

func TestEditorBackLink(t *testing.T) {
	cases := map[string]string{
		"index.php":                  "/files",
		"/index.php":                 "/files",
		"example.com/wp-config.php":  "/files/example.com",
		"example.com/my dir/a#b.txt": "/files/example.com/my%20dir",
		"wpcli_themes.txt":           "/wordpress",
		"wpcli_plugins.txt":          "/wordpress",
		"pagespeed_api_key.txt":      "/sites",
		"sub/pagespeed_api_key.txt":  "/files/sub",
	}
	for in, want := range cases {
		if got := editorBackLink(in); got != want {
			t.Errorf("editorBackLink(%q) = %q, want %q", in, got, want)
		}
	}
}
