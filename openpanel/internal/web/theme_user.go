package web

import (
	"bufio"
	"io"
	"io/fs"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"sort"
	"strings"

	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

// AllowUserTheme is allow_user_theme=yes in openpanel.config, users can then pick any installed theme for themselves
var AllowUserTheme bool

// SetAllowUserTheme reads allow_user_theme, anything but yes keeps everyone on template=
func SetAllowUserTheme(v string) {
	AllowUserTheme = strings.EqualFold(strings.TrimSpace(strings.Trim(strings.TrimSpace(v), `"'`)), "yes")
}

// themeCookie tells /static which theme a browser is on, for files a theme's CSS loads by relative path
const themeCookie = "op_theme"

// ThemeOption is one choice in the user's theme picker
type ThemeOption struct {
	Folder string // "default" for the built-in templates
	Name   string
}

// InstalledThemes is Bootstrap, the built-in templates, plus the themes that come with the panel and every folder in ThemesDir with a readme.txt, named by its Theme Name header
func InstalledThemes() []ThemeOption {
	out := []ThemeOption{{Folder: "default", Name: "Bootstrap"}}
	entries, _ := os.ReadDir(ThemesDir)
	var themes []ThemeOption
	for _, e := range entries {
		if !e.IsDir() || e.Name() == "default" || strings.HasPrefix(e.Name(), ".") {
			continue
		}
		readme := filepath.Join(ThemesDir, e.Name(), "readme.txt")
		if _, err := os.Stat(readme); err != nil {
			continue
		}
		name := readmeHeader(readme, "Theme Name")
		if name == "" {
			name = e.Name()
		}
		themes = append(themes, ThemeOption{Folder: e.Name(), Name: name})
	}
	for _, folder := range builtinThemes {
		if !slices.ContainsFunc(themes, func(t ThemeOption) bool { return t.Folder == folder }) {
			themes = append(themes, ThemeOption{Folder: folder, Name: themeHeader(builtinThemeFS(folder), "Theme Name")})
		}
	}
	sort.Slice(themes, func(i, j int) bool { return strings.ToLower(themes[i].Name) < strings.ToLower(themes[j].Name) })
	return append(out, themes...)
}

// starterTheme is the folder with a copy of the built-in templates, they are in the list already
const starterTheme = "bootstrap"

// UserThemes is what a user can pick from: the copy of Bootstrap is left out, unless they are on it
func UserThemes(current string) []ThemeOption {
	return slices.DeleteFunc(InstalledThemes(), func(t ThemeOption) bool { return t.Folder == starterTheme && t.Folder != current })
}

// readmeHeader is one "Key: value" header line of a theme's readme.txt
func readmeHeader(path, key string) string {
	f, err := os.Open(path)
	if err != nil {
		return ""
	}
	defer f.Close()
	return headerLine(f, key)
}

// themeHeader is readmeHeader for a theme's files, on disk or built in
func themeHeader(files fs.FS, key string) string {
	f, err := files.Open("readme.txt")
	if err != nil {
		return ""
	}
	defer f.Close()
	return headerLine(f, key)
}

func headerLine(r io.Reader, key string) string {
	sc := bufio.NewScanner(r)
	for i := 0; sc.Scan() && i < 30; i++ {
		if k, v, ok := strings.Cut(sc.Text(), ":"); ok && strings.EqualFold(strings.TrimSpace(k), key) {
			return strings.TrimSpace(v)
		}
	}
	return ""
}

// ServeThemeScreenshot sends the screenshot.png of an installed theme, a 404 for Bootstrap and anything that isn't a theme
func ServeThemeScreenshot(w http.ResponseWriter, r *http.Request, folder string) {
	d := themeByName(folder)
	if d == nil || d.files == nil {
		http.NotFound(w, r)
		return
	}
	if info, err := fs.Stat(d.files, "screenshot.png"); err != nil || info.IsDir() {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Cache-Control", "private, max-age=3600")
	http.ServeFileFS(w, r, d.files, "screenshot.png")
}

// userThemeFile holds the theme folder a user picked, next to their locale file
func userThemeFile(userContext string) string {
	return filepath.Join("/home", userContext, "theme")
}

// UserThemeChoice is what the user saved, "" when they never picked one
func UserThemeChoice(userContext string) string {
	if userContext == "" || strings.ContainsAny(userContext, `/\`) {
		return ""
	}
	// the account owns its home, so don't follow a link or read a fifo planted here
	b, err := tenantfs.ReadFile(userThemeFile(userContext))
	if err != nil {
		return ""
	}
	return strings.TrimSpace(string(b))
}

// SaveUserTheme stores folder as the user's theme, it has to be "default" or an installed theme
func SaveUserTheme(userContext, folder string) bool {
	if userContext == "" || strings.ContainsAny(userContext, `/\`) || themeByName(folder) == nil {
		return false
	}
	return tenantfs.WriteFile(userThemeFile(userContext), []byte(folder+"\n"), 0o644) == nil
}

// userTheme is the theme a user sees: their own pick when switching is on, then the reseller's, then template=, one that was deleted is skipped
func userTheme(userContext string) *themeDef {
	if AllowUserTheme {
		if def := themeByName(UserThemeChoice(userContext)); def != nil {
			return def
		}
	}
	if def := themeByName(ResellerOf(userContext).Theme); def != nil {
		return def
	}
	return defaultTheme
}

// CurrentTheme is the folder of the theme r's user sees, "default" for the built-in one
func CurrentTheme(r *http.Request) string { return RequestTheme(r).folder() }

// RequestTheme is the theme r's page renders with
func RequestTheme(r *http.Request) *themeDef {
	if r == nil {
		return defaultTheme
	}
	return userTheme(auth.UserContext(r))
}

// ApplyTheme fills in the theme fields of a layout, for pages that build their LayoutData by hand
func ApplyTheme(l *LayoutData, r *http.Request) {
	d := RequestTheme(r)
	l.theme, l.ThemeKit, l.ThemeFolder, l.ThemeSwitch = d, d.kit(), d.folder(), AllowUserTheme
	if AllowUserTheme {
		l.ThemeOptions = UserThemes(d.folder())
	}
}

// themeFolder is what the picker and the cookie call a theme
func (d *themeDef) folder() string {
	if d == nil || d.dir == "" {
		return "default"
	}
	return d.name
}

// staticTheme is the theme a /static request is for: ?t= from {{static}}, then the cookie set with the last page
func staticTheme(r *http.Request) *themeDef {
	name := r.URL.Query().Get("t")
	if name == "" {
		if c, err := r.Cookie(themeCookie); err == nil {
			name = c.Value
		}
	}
	if def := themeByName(name); def != nil {
		return def
	}
	return defaultTheme
}

// setThemeCookie remembers the page's theme for the static files it pulls in without ?t=
func setThemeCookie(w http.ResponseWriter, d *themeDef) {
	http.SetCookie(w, &http.Cookie{Name: themeCookie, Value: d.folder(), Path: "/", HttpOnly: true, SameSite: http.SameSiteLaxMode, MaxAge: 31536000})
}
