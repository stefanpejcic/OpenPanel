package web

import (
	"html/template"
	"io/fs"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// noThemes points ThemesDir at a folder that isn't there, like a server that never installed a theme
func noThemes(t *testing.T) {
	t.Helper()
	dir, fsys := ThemesDir, assetFS
	ThemesDir = filepath.Join(t.TempDir(), "templates")
	t.Cleanup(func() { ThemesDir, assetFS = dir, fsys; SetTheme("") })
}

func TestGraphiteIsBuiltIn(t *testing.T) {
	noThemes(t)
	SetTheme("graphite")
	if defaultTheme.folder() != "graphite" || defaultTheme.kit() != ThemeModern || defaultTheme.menuStyle != "modern" {
		t.Fatalf("folder %q kit %q menu %q", defaultTheme.folder(), defaultTheme.kit(), defaultTheme.menuStyle)
	}
	own, err := fs.ReadFile(pageFS, "templates/base.html")
	if err != nil {
		t.Fatal(err)
	}
	if b, _ := fs.ReadFile(templateFS, "templates/base.html"); string(b) == string(own) {
		t.Error("base.html is the one of Bootstrap")
	}
	// a page the theme doesn't have
	if _, err := fs.Stat(pageFS, "templates/domains/domains.html"); err != nil {
		t.Errorf("no fallback: %v", err)
	}
	names := []string{}
	for _, o := range InstalledThemes() {
		names = append(names, o.Folder+"="+o.Name)
	}
	if got := strings.Join(names, " "); got != "default=Bootstrap graphite=Graphite" {
		t.Errorf("themes: %s", got)
	}
	for _, name := range []string{"themes", "../graphite", "graphite/static", "nope"} {
		if themeByName(name) != nil {
			t.Errorf("%q is a theme", name)
		}
	}
}

// a page that doesn't parse only falls back to the one of Bootstrap, so it would go unnoticed
func TestGraphitePagesParse(t *testing.T) {
	noThemes(t)
	def := themeByName("graphite")
	err := fs.WalkDir(def.files, ".", func(p string, e fs.DirEntry, err error) error {
		if err == nil && strings.HasSuffix(p, ".html") {
			if _, perr := template.New(p).Funcs(def.funcMap()).ParseFS(def.files, p); perr != nil {
				t.Error(perr)
			}
		}
		return err
	})
	if err != nil {
		t.Fatal(err)
	}
}

func TestBuiltInThemeFiles(t *testing.T) {
	noThemes(t)
	sa, err := NewStaticAssets(testStaticFS(t), "", true)
	if err != nil {
		t.Fatal(err)
	}
	def := themeByName("graphite")
	get := func(u string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		sa.Handler().ServeHTTP(w, httptest.NewRequest(http.MethodGet, strings.TrimPrefix(u, "/static"), nil))
		return w
	}
	u := themeStaticURL(def, "css/graphite.css")
	if !strings.Contains(u, "?v=") || !strings.HasSuffix(u, "&t=graphite") {
		t.Fatalf("url %s", u)
	}
	if w := get(u); w.Code != 200 || w.Body.Len() < 1000 || !strings.HasPrefix(w.Header().Get("Content-Type"), "text/css") || w.Header().Get("ETag") == "" {
		t.Errorf("%s: %d, %d bytes, %s", u, w.Code, w.Body.Len(), w.Header())
	}
	if w := get("/static/css/graphite.css?t=default"); w.Code != 404 {
		t.Errorf("Bootstrap has the files of Graphite: %d", w.Code)
	}
	for folder, want := range map[string]int{"graphite": 200, "default": 404, "nope": 404} {
		w := httptest.NewRecorder()
		ServeThemeScreenshot(w, httptest.NewRequest(http.MethodGet, "/", nil), folder)
		if w.Code != want || want == 200 && w.Header().Get("Content-Type") != "image/png" {
			t.Errorf("screenshot of %s: %d %s", folder, w.Code, w.Header().Get("Content-Type"))
		}
	}
}

// a folder in ThemesDir wins, also when it's added or removed while the panel runs
func TestThemeFolderWinsOverBuiltIn(t *testing.T) {
	noThemes(t)
	dir := filepath.Join(ThemesDir, "graphite")
	if d := themeByName("graphite"); d == nil || d.dir != builtinThemeDir+"graphite" {
		t.Fatalf("not the built-in one: %+v", d)
	}
	if err := os.MkdirAll(filepath.Join(dir, "static", "css"), 0o755); err != nil {
		t.Fatal(err)
	}
	os.WriteFile(filepath.Join(dir, "static", "css", "graphite.css"), []byte("own"), 0o644)
	os.WriteFile(filepath.Join(dir, "readme.txt"), []byte("Theme Name: My Graphite\n"), 0o644)
	d := themeByName("graphite")
	if d == nil || d.dir != dir {
		t.Fatalf("not the folder: %+v", d)
	}
	if b, _ := fs.ReadFile(d.files, d.staticPath("css/graphite.css")); string(b) != "own" {
		t.Errorf("css is %q", b)
	}
	if got := InstalledThemes(); len(got) != 2 || got[1].Name != "My Graphite" {
		t.Errorf("themes: %v", got)
	}
	os.RemoveAll(dir)
	if d := themeByName("graphite"); d == nil || d.dir != builtinThemeDir+"graphite" {
		t.Errorf("not back on the built-in one: %+v", d)
	}
}
