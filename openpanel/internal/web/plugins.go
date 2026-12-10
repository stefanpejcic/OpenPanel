package web

import (
	"bytes"
	"encoding/json"
	"fmt"
	"html/template"
	"io/fs"
	"log"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"
)

// PluginsDir holds one folder per installed plugin, enabled_modules turns each one on like a module
var PluginsDir = "/etc/openpanel/openpanel/plugins"

// PluginNameRE is what a plugin folder, page or action name may look like
var PluginNameRE = regexp.MustCompile(`^[a-z0-9][a-z0-9_-]{0,63}$`)

// pluginServiceRE is a compose service name, a leading - would be read as a podman option
var pluginServiceRE = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$`)

// reservedPluginPages would clash with the plugin's own static, icon and action routes
var reservedPluginPages = map[string]bool{"static": true, "action": true, "icon.svg": true}

// Plugin is one folder in PluginsDir with a readme.txt
type Plugin struct {
	Name        string
	Title       string
	Description string
	Version     string
	Author      string
	MenuLabel   string
	Section     string
	Dir         string
	Pages       []PluginPage
	Actions     map[string]PluginAction
	hasIcon     bool
}

// PluginPage is one templates/<Slug>.html, the first one is the plugin's landing page
type PluginPage struct {
	Slug  string
	Label string
}

// PluginAction is one entry of actions.json, a command run in one of the user's own containers
type PluginAction struct {
	Service string            `json:"service"`
	Command []string          `json:"command"`
	Params  map[string]string `json:"params"`
	Workdir string            `json:"workdir"`
	Timeout int               `json:"timeout"`
	params  map[string]*regexp.Regexp
}

// pluginPlaceholderRE finds {param} placeholders in an action's command
var pluginPlaceholderRE = regexp.MustCompile(`\{([a-z0-9_]+)\}`)

// PluginServiceAliases are the service values that pick the user's current container from their .env
var PluginServiceAliases = map[string]bool{"{php}": true, "{webserver}": true, "{mysql}": true}

const (
	pluginActionTimeout    = 30
	pluginActionTimeoutMax = 300
)

var (
	pluginsMu sync.RWMutex
	plugins   []*Plugin
)

// LoadPlugins reads every plugin folder, called once at startup since enabling or changing a plugin restarts the panel
func LoadPlugins() {
	entries, _ := os.ReadDir(PluginsDir)
	var out []*Plugin
	for _, e := range entries {
		if !e.IsDir() || !PluginNameRE.MatchString(e.Name()) {
			continue
		}
		p, err := loadPlugin(filepath.Join(PluginsDir, e.Name()))
		if err != nil {
			themeLog.Printf("BOOTSTRAP - plugin %s skipped: %v", e.Name(), err)
			continue
		}
		out = append(out, p)
	}
	sort.SliceStable(out, func(i, j int) bool {
		if out[i].Section != out[j].Section {
			return out[i].Section < out[j].Section
		}
		return strings.ToLower(out[i].MenuLabel) < strings.ToLower(out[j].MenuLabel)
	})
	pluginsMu.Lock()
	plugins = out
	pluginsMu.Unlock()
}

// loadPlugin checks one plugin folder, the error says what's wrong with it
func loadPlugin(dir string) (*Plugin, error) {
	readme := filepath.Join(dir, "readme.txt")
	if _, err := os.Stat(readme); err != nil {
		return nil, fmt.Errorf("no readme.txt")
	}
	p := &Plugin{Name: filepath.Base(dir), Dir: dir}
	p.Title = readmeHeader(readme, "Plugin Name")
	if p.Title == "" {
		p.Title = p.Name
	}
	p.Description = readmeHeader(readme, "Description")
	p.Version = readmeHeader(readme, "Version")
	p.Author = readmeHeader(readme, "Author")
	p.MenuLabel = readmeHeader(readme, "Menu Label")
	if p.MenuLabel == "" {
		p.MenuLabel = p.Title
	}
	p.Section = readmeHeader(readme, "Menu Section")
	if p.Section == "" {
		p.Section = "Plugins"
	}

	pages := readmeHeader(readme, "Pages")
	if pages == "" {
		pages = "index=" + p.MenuLabel
	}
	for _, item := range strings.Split(pages, ",") {
		slug, label, _ := strings.Cut(strings.TrimSpace(item), "=")
		slug, label = strings.TrimSpace(slug), strings.TrimSpace(label)
		if !PluginNameRE.MatchString(slug) || reservedPluginPages[slug] {
			return nil, fmt.Errorf("page %q is not a valid name", slug)
		}
		if _, err := os.Stat(filepath.Join(dir, "templates", slug+".html")); err != nil {
			return nil, fmt.Errorf("page %s has no templates/%s.html", slug, slug)
		}
		if label == "" {
			label = slug
		}
		p.Pages = append(p.Pages, PluginPage{Slug: slug, Label: label})
	}
	if len(p.Pages) == 0 {
		return nil, fmt.Errorf("no pages")
	}

	actions, err := loadPluginActions(filepath.Join(dir, "actions.json"))
	if err != nil {
		return nil, fmt.Errorf("actions.json: %w", err)
	}
	p.Actions = actions
	if info, err := os.Stat(filepath.Join(dir, "static", "icon.svg")); err == nil && !info.IsDir() {
		p.hasIcon = true
	}
	return p, nil
}

// loadPluginActions reads actions.json, a plugin without one just has no actions
func loadPluginActions(path string) (map[string]PluginAction, error) {
	raw, err := os.ReadFile(path)
	if os.IsNotExist(err) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	var actions map[string]PluginAction
	if err := json.Unmarshal(raw, &actions); err != nil {
		return nil, err
	}
	for name, a := range actions {
		if !PluginNameRE.MatchString(name) {
			return nil, fmt.Errorf("action %q is not a valid name", name)
		}
		if a.Service == "" || len(a.Command) == 0 {
			return nil, fmt.Errorf("action %s needs a service and a command", name)
		}
		if !PluginServiceAliases[a.Service] && !pluginServiceRE.MatchString(a.Service) {
			return nil, fmt.Errorf("action %s: service %q is not a container name", name, a.Service)
		}
		a.params = map[string]*regexp.Regexp{}
		for param, pattern := range a.Params {
			if !PluginNameRE.MatchString(param) {
				return nil, fmt.Errorf("action %s: param %q is not a valid name", name, param)
			}
			re, err := regexp.Compile(`^(?:` + pattern + `)$`)
			if err != nil {
				return nil, fmt.Errorf("action %s: param %s: %v", name, param, err)
			}
			a.params[param] = re
		}
		for _, arg := range append([]string{a.Workdir}, a.Command...) {
			for _, m := range pluginPlaceholderRE.FindAllStringSubmatch(arg, -1) {
				if a.params[m[1]] == nil && m[1] != "username" {
					return nil, fmt.Errorf("action %s uses {%s} but has no such param", name, m[1])
				}
			}
		}
		if a.Timeout <= 0 {
			a.Timeout = pluginActionTimeout
		}
		a.Timeout = min(a.Timeout, pluginActionTimeoutMax)
		actions[name] = a
	}
	return actions, nil
}

// Args is the action's command and workdir with params filled in, an error when one is missing or doesn't match its pattern
func (a PluginAction) Args(values url.Values, username string) (cmd []string, workdir string, err error) {
	got := map[string]string{"username": username}
	for param, re := range a.params {
		v := values.Get(param)
		// a leading - would be read as an option by whatever the command is
		if len(v) > 512 || strings.HasPrefix(v, "-") || !re.MatchString(v) {
			return nil, "", fmt.Errorf("%s is not valid", param)
		}
		got[param] = v
	}
	fill := func(s string) string {
		return pluginPlaceholderRE.ReplaceAllStringFunc(s, func(m string) string { return got[m[1:len(m)-1]] })
	}
	for _, arg := range a.Command {
		cmd = append(cmd, fill(arg))
	}
	return cmd, fill(a.Workdir), nil
}

// TimeoutDuration is how long the action may run
func (a PluginAction) TimeoutDuration() time.Duration { return time.Duration(a.Timeout) * time.Second }

// Plugins is every loaded plugin
func Plugins() []*Plugin {
	pluginsMu.RLock()
	defer pluginsMu.RUnlock()
	return plugins
}

// PluginByName is the loaded plugin in that folder, nil when there's none
func PluginByName(name string) *Plugin {
	for _, p := range Plugins() {
		if p.Name == name {
			return p
		}
	}
	return nil
}

// URL is where the plugin's page lives, the first page is the plugin's own root
func (p *Plugin) URL(slug string) string {
	if len(p.Pages) > 0 && p.Pages[0].Slug == slug {
		return "/plugins/" + p.Name
	}
	return "/plugins/" + p.Name + "/" + slug
}

// Static is the URL of a file in the plugin's static/ folder, for templates
func (p *Plugin) Static(rel string) string {
	return "/plugins/" + p.Name + "/static/" + strings.TrimPrefix(rel, "/") + "?v=" + url.QueryEscape(p.Version)
}

// ActionURL is where the plugin's page posts to run one of its actions
func (p *Plugin) ActionURL(action string) string {
	return "/plugins/" + p.Name + "/action/" + action
}

// PageBySlug finds one of the plugin's pages
func (p *Plugin) PageBySlug(slug string) (PluginPage, bool) {
	for _, pg := range p.Pages {
		if pg.Slug == slug {
			return pg, true
		}
	}
	return PluginPage{}, false
}

// IconPath is static/icon.svg on disk, "" when the plugin uses the default icon
func (p *Plugin) IconPath() string {
	if !p.hasIcon {
		return ""
	}
	return filepath.Join(p.Dir, "static", "icon.svg")
}

// icon is the plugin's own svg drawn in the text colour, so it follows the sidebar's light and dark styles
func (p *Plugin) icon() template.HTML {
	if !p.hasIcon {
		return pluginIcon
	}
	u := template.HTMLEscapeString("/plugins/" + p.Name + "/icon.svg?v=" + url.QueryEscape(p.Version))
	return template.HTML(`<span aria-hidden="true" style="display:inline-block;width:18px;height:18px;flex-shrink:0;background-color:currentColor;-webkit-mask:url(` + u + `) center/contain no-repeat;mask:url(` + u + `) center/contain no-repeat"></span>`) //nolint:gosec // the name is a checked folder name
}

func (p *Plugin) matchPath(path string) bool {
	root := "/plugins/" + p.Name
	return path == root || strings.HasPrefix(path, root+"/")
}

func (p *Plugin) tabs(g navGate, path string) []NavLink {
	var tabs []NavLink
	for _, pg := range p.Pages {
		href := p.URL(pg.Slug)
		tabs = g.add(tabs, p.Name, href, pg.Label, path == href, "")
	}
	return tabs
}

// pluginAreas are the sidebar areas of the loaded plugins, each section heading goes on its first plugin
func pluginAreas() []navArea {
	var out []navArea
	last := ""
	for _, p := range Plugins() {
		p := p
		a := navArea{label: p.MenuLabel, icon: p.icon(), menuID: "plugin-" + p.Name + "-menu", keys: []string{p.Name},
			match: p.matchPath,
			tabs:  func(g navGate, path string, _ TabContext) []NavLink { return p.tabs(g, path) }}
		if p.Section != last {
			a.section, last = p.Section, p.Section
		}
		out = append(out, a)
	}
	return out
}

// navAreas is the built-in sidebar followed by the plugins
func navAreas() []navArea {
	extra := pluginAreas()
	if len(extra) == 0 {
		return sidebarAreas
	}
	return append(append([]navArea{}, sidebarAreas...), extra...)
}

// classicPluginGroups is one classic sidebar group per plugin
func classicPluginGroups(allowed, upsellAllowed map[string]bool, path string) []NavGroup {
	g := navGate{allowed, upsellAllowed}
	var groups []NavGroup
	for _, p := range Plugins() {
		links := p.tabs(g, path)
		if len(links) == 0 {
			continue
		}
		open := p.matchPath(path)
		groups = append(groups, NavGroup{p.MenuLabel, p.icon(), "plugin-" + p.Name + "-menu", links, open, open})
	}
	return groups
}

// pluginTemplates caches parsed plugin pages per theme, plugin page and template mtime
var pluginTemplates sync.Map

// RenderPluginPage renders templates/<slug>.html of the plugin inside the panel layout of the request's theme
func RenderPluginPage(w http.ResponseWriter, status int, data any, p *Plugin, slug string) error {
	d := defaultTheme
	if td, ok := data.(themed); ok {
		d = td.pageTheme()
	}
	t, err := pluginTemplate(d, p, slug)
	if err != nil && d.dir != "" {
		themeLog.Printf("plugin %s: %s failed to parse with theme %s, using the built-in layout: %v", p.Name, slug, d.name, err)
		d = builtinTheme
		t, err = pluginTemplate(d, p, slug)
	}
	if err != nil {
		log.Printf("plugin %s: %s failed to parse: %v", p.Name, slug, err)
		http.Error(w, "plugin page failed to load", http.StatusInternalServerError)
		return err
	}
	var buf bytes.Buffer
	if err = t.ExecuteTemplate(&buf, "layout", data); err != nil && d.dir != "" {
		themeLog.Printf("plugin %s: %s failed to render with theme %s, using the built-in layout: %v", p.Name, slug, d.name, err)
		if bt, perr := pluginTemplate(builtinTheme, p, slug); perr == nil {
			d = builtinTheme
			buf.Reset()
			err = bt.ExecuteTemplate(&buf, "layout", data)
		}
	}
	if err != nil {
		log.Printf("plugin %s: %s failed to render: %v", p.Name, slug, err)
		http.Error(w, "plugin page failed to render", http.StatusInternalServerError)
		return err
	}
	setThemeCookie(w, d)
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.WriteHeader(status)
	_, err = buf.WriteTo(w)
	return err
}

// pluginTemplate is the theme's layout with the plugin page's own defines on top
func pluginTemplate(d *themeDef, p *Plugin, slug string) (*template.Template, error) {
	file := filepath.Join(p.Dir, "templates", slug+".html")
	info, err := os.Stat(file)
	if err != nil {
		return nil, err
	}
	key := fmt.Sprintf("%s|%s|%s|%d", d.folder(), p.Name, slug, info.ModTime().UnixNano())
	if t, ok := pluginTemplates.Load(key); ok {
		return t.(*template.Template), nil
	}
	paths := pageFiles(layoutFiles...)
	t, err := template.New("layout").Funcs(d.funcMap()).ParseFS(d.fsys, existingPaths(d.fsys, d.pagePaths(paths))...)
	if err != nil {
		return nil, err
	}
	// base.html calls alpine_plugins, a plugin page only has to define content
	if _, err := t.New("plugin-defaults").Parse(`{{define "alpine_plugins"}}{{end}}`); err != nil {
		return nil, err
	}
	src, err := fs.ReadFile(os.DirFS(p.Dir), "templates/"+slug+".html")
	if err != nil {
		return nil, err
	}
	if _, err := t.New("plugin:" + p.Name + ":" + slug).Parse(string(src)); err != nil {
		return nil, err
	}
	pluginTemplates.Store(key, t)
	return t, nil
}
