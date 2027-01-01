package web

import (
	"bytes"
	"html/template"
	"io/fs"
	"log"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"slices"
	"strings"
	"sync"
)

// themeLog goes to stderr even when dev_mode is off, a page falling back to the built-in one is something the admin should see
var themeLog = log.New(os.Stderr, "", log.LstdFlags)

// pageFS is what pages parse from, the embedded templates unless template= points at a custom dir
var pageFS fs.FS = templateFS

// customTemplateDir is the dir from template=, "" when the built-in templates are used
var customTemplateDir string

// ThemesDir holds one folder per user panel theme, template= names one of them
var ThemesDir = "/etc/openpanel/openpanel/templates"

// SetTheme switches pages to the theme folder named by openpanel.config's template=, empty or invalid keeps the built-in templates
func SetTheme(name string) {
	pageFS, customTemplateDir = templateFS, ""
	defaultTheme = builtinTheme
	themeCache.Range(func(k, _ any) bool { themeCache.Delete(k); return true })
	name = strings.TrimSpace(strings.Trim(strings.TrimSpace(name), `"'`))
	if name == "" {
		return
	}
	def, why := loadThemeDef(name)
	if def == nil {
		log.Printf("BOOTSTRAP - %s, using the built-in templates", why)
		return
	}
	defaultTheme = def
	pageFS, customTemplateDir = def.fsys, def.dir
	themeLog.Printf("BOOTSTRAP - using theme %s from %s, missing files fall back to the built-in ones", name, def.dir)
}

// themeDef is one user panel theme, the built-in templates are the one with no name
type themeDef struct {
	name string
	dir  string
	// files is the theme's own folder, on disk or built into the panel
	files    fs.FS
	fsys     fs.FS
	partials []string
	// menuStyle is the theme's "Menu Style:" readme header, classic or modern, it then wins over the user's and admin's choice
	menuStyle string
	once      sync.Once
	funcs     template.FuncMap
}

var builtinTheme = &themeDef{fsys: templateFS}

// defaultTheme is template= from openpanel.config, what everyone sees unless they picked their own theme
var defaultTheme = builtinTheme

// themeCache keeps the themes users picked, filled on first use
var themeCache sync.Map

// funcMap is the shared one with {{static}} pointing at this theme's files
func (d *themeDef) funcMap() template.FuncMap {
	d.once.Do(func() {
		d.funcs = template.FuncMap{}
		for k, v := range funcMap {
			d.funcs[k] = v
		}
		d.funcs["static"] = func(rel string) string { return themeStaticURL(d, rel) }
	})
	return d.funcs
}

// kit is ThemeClassic on the built-in templates and ThemeModern on any theme folder
func (d *themeDef) kit() string {
	if d == nil || d.dir == "" {
		return ThemeClassic
	}
	return ThemeModern
}

// loadThemeDef checks name is a theme folder (has readme.txt) in ThemesDir, the string says why when it isn't
func loadThemeDef(name string) (*themeDef, string) {
	if name == "." || name == ".." || strings.ContainsAny(name, `/\`) {
		return nil, "template=" + name + " is not a theme folder name"
	}
	files, dir := themeFiles(name)
	if files == nil {
		if info, err := os.Stat(filepath.Join(ThemesDir, name)); err != nil || !info.IsDir() {
			return nil, "theme " + name + " not found in " + ThemesDir
		}
		return nil, "theme " + name + " has no readme.txt"
	}
	def := &themeDef{name: name, dir: dir, files: files, fsys: overlayFS{custom: files}}
	if ms := strings.ToLower(themeHeader(files, "Menu Style")); ms == "classic" || ms == "modern" {
		def.menuStyle = ms
	}
	entries, _ := fs.ReadDir(files, "partials")
	for _, e := range entries {
		rel := "templates/partials/" + e.Name()
		if e.IsDir() || !strings.HasSuffix(e.Name(), ".html") {
			continue
		}
		if _, err := fs.Stat(templateFS, rel); err != nil {
			def.partials = append(def.partials, rel)
		}
	}
	return def, ""
}

// themeFiles finds a theme by its folder name, the one in ThemesDir wins over the built-in one, nil when there is none
func themeFiles(name string) (fs.FS, string) {
	dir := filepath.Join(ThemesDir, name)
	if _, err := os.Stat(filepath.Join(dir, "readme.txt")); err == nil {
		return os.DirFS(dir), dir
	}
	if files := builtinThemeFS(name); files != nil {
		return files, builtinThemeDir + name
	}
	return nil, ""
}

// themeByName is the installed theme with that folder name, "default" is the built-in templates, anything else that isn't a theme is nil
func themeByName(name string) *themeDef {
	switch name {
	case "":
		return nil
	case "default":
		return builtinTheme
	}
	if defaultTheme.name == name {
		return defaultTheme
	}
	if strings.ContainsAny(name, `/\`) {
		return nil
	}
	_, dir := themeFiles(name)
	if dir == "" {
		return nil
	}
	if v, ok := themeCache.Load(dir); ok {
		return v.(*themeDef)
	}
	def, _ := loadThemeDef(name)
	if def == nil {
		return nil
	}
	v, _ := themeCache.LoadOrStore(dir, def)
	return v.(*themeDef)
}

// overlayFS serves templates/<name> from the custom dir when it has that file, else from the embedded copy
type overlayFS struct {
	custom fs.FS
}

func (o overlayFS) Open(name string) (fs.File, error) {
	if rel, ok := strings.CutPrefix(name, "templates/"); ok {
		if f, err := o.custom.Open(rel); err == nil {
			if info, err := f.Stat(); err == nil && !info.IsDir() {
				return f, nil
			}
			f.Close()
		}
	}
	return templateFS.Open(name)
}

// pagePaths adds the theme's own partials to a page built on base.html
func (d *themeDef) pagePaths(paths []string) []string {
	if len(d.partials) == 0 || !slices.Contains(paths, "templates/base.html") {
		return paths
	}
	out := append([]string{}, paths...)
	for _, p := range d.partials {
		if !slices.Contains(out, p) {
			out = append(out, p)
		}
	}
	return out
}

// pagePaths is pagePaths for the default theme
func pagePaths(paths []string) []string { return defaultTheme.pagePaths(paths) }

// existingPaths drops _partials fsys doesn't have, a page can list a partial only the modern theme ships and still parse on the built-in templates
func existingPaths(fsys fs.FS, paths []string) []string {
	out := paths[:0:0]
	for _, p := range paths {
		if strings.HasPrefix(path.Base(p), "_") {
			if _, err := fs.Stat(fsys, p); err != nil {
				continue
			}
		}
		out = append(out, p)
	}
	return out
}

// staticPath is static/<rel> in the theme's files, "" when it's the built-in templates or the theme doesn't have that file
func (d *themeDef) staticPath(rel string) string {
	if d == nil || d.files == nil || !fs.ValidPath(rel) {
		return ""
	}
	p := path.Join("static", rel)
	if info, err := fs.Stat(d.files, p); err != nil || info.IsDir() {
		return ""
	}
	return p
}

// themeStaticPath is staticPath for the default theme
func themeStaticPath(rel string) string { return defaultTheme.staticPath(rel) }

// ThemeClassic is the markup of the built-in templates, ThemeModern the op- kit a template= theme like modern uses
const (
	ThemeModern  = "modern"
	ThemeClassic = "classic"
)

// Theme is classic when r's page renders from the built-in templates and modern on a theme folder, handlers pass the extra data modern pages read on that
func Theme(r *http.Request) string { return RequestTheme(r).kit() }

// PageHas says if the page r's theme renders, its own or the built-in one, has that text, for features older theme copies don't support
func PageHas(r *http.Request, rel, text string) bool { return RequestTheme(r).pageHas(rel, text) }

func (d *themeDef) pageHas(rel, text string) bool {
	b, err := fs.ReadFile(d.fsys, "templates/"+rel)
	return err == nil && bytes.Contains(b, []byte(text))
}

// ByKit picks by the theme kit, like LayoutData.ThemeKit
func ByKit(kit, modern, classic string) string {
	if kit == ThemeClassic {
		return classic
	}
	return modern
}
