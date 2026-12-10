package plugins

import (
	"context"
	"net/http/httptest"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// the copy of bootstrap-openpanel-plugin the web package tests too
func bootstrapPlugin(t *testing.T) *web.Plugin {
	t.Helper()
	orig := web.PluginsDir
	web.PluginsDir = "../../web/testdata/plugins"
	t.Cleanup(func() { web.PluginsDir = orig; web.LoadPlugins() })
	web.LoadPlugins()
	p := web.PluginByName("bootstrap")
	if p == nil {
		t.Fatal("bootstrap plugin didn't load")
	}
	return p
}

// each bootstrap action ends up as exactly this podman exec in the user's own PHP container
func TestBootstrapActionsRunInUserContainer(t *testing.T) {
	p := bootstrapPlugin(t)
	origEnv, origRun := envValue, execRun
	t.Cleanup(func() { envValue, execRun = origEnv, origRun })
	envValue = func(_, key string) (string, bool) {
		if key == "DEFAULT_PHP_VERSION" {
			return "8.3", true
		}
		return "", false
	}

	cases := []struct {
		action string
		params url.Values
		want   string
	}{
		{"php_version", nil, "podman --remote exec php-fpm-8.3 php -v"},
		{"list_files", url.Values{"domain": {"example.com"}}, "podman --remote exec php-fpm-8.3 ls -la /var/www/html/example.com"},
		{"list_files", url.Values{"domain": {"sub.my-site.co.uk"}}, "podman --remote exec php-fpm-8.3 ls -la /var/www/html/sub.my-site.co.uk"},
	}
	for _, c := range cases {
		action := p.Actions[c.action]
		cmd, workdir, err := action.Args(c.params, "stefan")
		if err != nil {
			t.Fatalf("%s: %v", c.action, err)
		}
		service := resolveService("stefan", action.Service)
		var argv []string
		execRun = func(cm *exec.Cmd) error {
			argv = cm.Args
			cm.Stdout.Write([]byte("ok"))
			return nil
		}
		res := execAction(context.Background(), "stefan", service, workdir, cmd, action)
		if got := strings.Join(argv, " "); got != c.want || !res.OK || res.Output != "ok" {
			t.Errorf("%s: ran %q (%+v), want %q", c.action, got, res, c.want)
		}
	}

	for _, bad := range []string{"", "../../etc", "-la", "example.com/../..", "a b", "x;id", "$(id)", ".example.com", "example.com."} {
		if _, _, err := p.Actions["list_files"].Args(url.Values{"domain": {bad}}, "stefan"); err == nil {
			t.Errorf("list_files took domain %q", bad)
		}
	}
}

func TestBootstrapStaticFiles(t *testing.T) {
	p := bootstrapPlugin(t)
	static := filepath.Join(p.Dir, "static")
	for _, f := range []string{"app.js", "icon.svg"} {
		w := httptest.NewRecorder()
		serveFile(w, httptest.NewRequest("GET", "/", nil), static, f)
		want, _ := os.ReadFile(filepath.Join(static, f))
		if w.Code != 200 || w.Body.String() != string(want) {
			t.Errorf("%s: %d", f, w.Code)
		}
	}
	if p.IconPath() == "" {
		t.Error("icon.svg not picked up")
	}
	// the panel's csrf middleware reads this header, the page sets csrf_token
	js, _ := os.ReadFile(filepath.Join(static, "app.js"))
	if !strings.Contains(string(js), "'X-CSRF-Token': csrf_token") {
		t.Error("app.js no longer sends the CSRF token the panel expects")
	}
}
