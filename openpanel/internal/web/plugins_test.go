package web

import (
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
)

// newPlugin points PluginsDir at a temp dir and writes a plugin folder from files
func newPlugin(t *testing.T, name string, files map[string]string) string {
	t.Helper()
	orig := PluginsDir
	if !strings.HasPrefix(PluginsDir, os.TempDir()) {
		PluginsDir = t.TempDir()
	}
	t.Cleanup(func() { PluginsDir = orig; LoadPlugins() })
	dir := filepath.Join(PluginsDir, name)
	for rel, body := range files {
		os.MkdirAll(filepath.Dir(filepath.Join(dir, rel)), 0o755)
		os.WriteFile(filepath.Join(dir, rel), []byte(body), 0o644)
	}
	return dir
}

const helloPage = `{{define "content"}}<p id="hello">Hello {{.Plugin.Title}} {{.Plugin.ActionURL "list"}}</p>{{end}}`

func TestLoadPlugins(t *testing.T) {
	newPlugin(t, "hello", map[string]string{
		"readme.txt":           "Plugin Name: Hello World\nVersion: 1.0.0\nMenu Label: Hello\nPages: index=Overview, logs=Logs\n",
		"templates/index.html": helloPage,
		"templates/logs.html":  helloPage,
		"static/icon.svg":      "<svg/>",
		"actions.json":         `{"list": {"service": "{php}", "command": ["ls", "/var/www/html/{domain}"], "params": {"domain": "[a-z0-9.-]+"}}}`,
	})
	newPlugin(t, "noreadme", map[string]string{"templates/index.html": helloPage})
	newPlugin(t, "nopage", map[string]string{"readme.txt": "Plugin Name: x\nPages: missing=Missing\n"})
	newPlugin(t, "badaction", map[string]string{
		"readme.txt": "Plugin Name: x\n", "templates/index.html": helloPage,
		"actions.json": `{"x": {"service": "php", "command": ["echo", "{nope}"]}}`,
	})
	newPlugin(t, "badservice", map[string]string{
		"readme.txt": "Plugin Name: x\n", "templates/index.html": helloPage,
		"actions.json": `{"x": {"service": "--privileged", "command": ["id"]}}`,
	})
	newPlugin(t, "Bad Name", map[string]string{"readme.txt": "Plugin Name: x\n", "templates/index.html": helloPage})
	LoadPlugins()

	if got := len(Plugins()); got != 1 {
		t.Fatalf("expected only hello to load, got %d", got)
	}
	p := PluginByName("hello")
	if p == nil || p.Title != "Hello World" || p.MenuLabel != "Hello" || p.Section != "Plugins" || len(p.Pages) != 2 || !p.hasIcon {
		t.Fatalf("unexpected plugin: %+v", p)
	}
	if p.URL("index") != "/plugins/hello" || p.URL("logs") != "/plugins/hello/logs" {
		t.Errorf("urls: %s %s", p.URL("index"), p.URL("logs"))
	}
	if p.Actions["list"].Timeout != pluginActionTimeout {
		t.Errorf("default timeout not applied: %d", p.Actions["list"].Timeout)
	}
}

func TestPluginActionArgs(t *testing.T) {
	newPlugin(t, "hello", map[string]string{
		"readme.txt":           "Plugin Name: Hello\n",
		"templates/index.html": helloPage,
		"actions.json":         `{"list": {"service": "{php}", "workdir": "/home/{username}", "command": ["ls", "/var/www/html/{domain}"], "params": {"domain": "[a-z0-9.-]+"}}}`,
	})
	LoadPlugins()
	a := PluginByName("hello").Actions["list"]

	cmd, wd, err := a.Args(url.Values{"domain": {"example.com"}}, "stefan")
	if err != nil || strings.Join(cmd, " ") != "ls /var/www/html/example.com" || wd != "/home/stefan" {
		t.Fatalf("got %v %q %v", cmd, wd, err)
	}
	for _, bad := range []string{"", "../etc", "-rf", "a b", "x;id", strings.Repeat("a", 600)} {
		if _, _, err := a.Args(url.Values{"domain": {bad}}, "stefan"); err == nil {
			t.Errorf("%q should be refused", bad)
		}
	}
}

func TestPluginSidebar(t *testing.T) {
	newPlugin(t, "hello", map[string]string{
		"readme.txt":           "Plugin Name: Hello\nMenu Section: Extras\nPages: index=Overview, logs=Logs\n",
		"templates/index.html": helloPage,
		"templates/logs.html":  helloPage,
	})
	LoadPlugins()

	var found *NavItem
	for _, item := range BuildSidebarNav(map[string]bool{"hello": true}, nil, "/plugins/hello/logs") {
		if item.Label == "Hello" {
			found = &item
		}
	}
	if found == nil || found.Href != "/plugins/hello" || !found.Active || found.Section != "Extras" || !strings.Contains(string(found.Icon), "puzzle") {
		t.Fatalf("plugin not in the sidebar: %+v", found)
	}
	if items := BuildSidebarNav(map[string]bool{}, nil, "/"); len(items) > 0 && items[len(items)-1].Label == "Hello" {
		t.Error("plugin shown without its feature")
	}
	tabs := BuildPageTabs(map[string]bool{"hello": true}, nil, "/plugins/hello/logs", TabContext{})
	if len(tabs) != 2 || !tabs[1].Active {
		t.Errorf("tabs: %+v", tabs)
	}
	groups := BuildClassicSidebarNav(map[string]bool{"hello": true}, nil, "/plugins/hello")
	if last := groups[len(groups)-1]; last.Label != "Hello" || !last.Open || len(last.Links) != 2 {
		t.Errorf("classic group: %+v", last)
	}
}

func TestRenderPluginPage(t *testing.T) {
	newPlugin(t, "hello", map[string]string{
		"readme.txt":           "Plugin Name: Hello\n",
		"templates/index.html": helloPage,
		"actions.json":         `{"list": {"service": "php-fpm-8.3", "command": ["ls"]}}`,
	})
	newPlugin(t, "broken", map[string]string{"readme.txt": "Plugin Name: Broken\n", "templates/index.html": `{{define "content"}}{{.Nope}}{{end}}`})
	LoadPlugins()
	tr := i18n.NewManager(t.TempDir(), nil).Translator("en")
	type data struct {
		LayoutData
		Plugin *Plugin
	}

	w := httptest.NewRecorder()
	if err := RenderPluginPage(w, 200, data{LayoutData: LayoutData{T: tr}, Plugin: PluginByName("hello")}, PluginByName("hello"), "index"); err != nil {
		t.Fatal(err)
	}
	if body := w.Body.String(); !strings.Contains(body, `<p id="hello">Hello Hello /plugins/hello/action/list</p>`) || !strings.Contains(body, "</html>") {
		t.Fatalf("page not rendered inside the layout:\n%.500s", body)
	}

	w = httptest.NewRecorder()
	if err := RenderPluginPage(w, 200, data{LayoutData: LayoutData{T: tr}, Plugin: PluginByName("broken")}, PluginByName("broken"), "index"); err == nil || w.Code != 500 {
		t.Fatalf("broken page should be a 500, got %d %v", w.Code, err)
	}
}
