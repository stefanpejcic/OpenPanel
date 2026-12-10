package plugins

import (
	"context"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

func TestServeFile(t *testing.T) {
	dir := t.TempDir()
	os.MkdirAll(filepath.Join(dir, "static", "css"), 0o755)
	os.WriteFile(filepath.Join(dir, "static", "css", "app.css"), []byte("body{}"), 0o644)
	os.WriteFile(filepath.Join(dir, "secret.txt"), []byte("nope"), 0o644)
	static := filepath.Join(dir, "static")

	w := httptest.NewRecorder()
	serveFile(w, httptest.NewRequest("GET", "/", nil), static, "css/app.css")
	if w.Code != 200 || w.Body.String() != "body{}" || !strings.Contains(w.Header().Get("Content-Security-Policy"), "sandbox") {
		t.Fatalf("got %d %q %v", w.Code, w.Body.String(), w.Header())
	}
	for _, bad := range []string{"../secret.txt", "css", ".", "/etc/passwd", "css/../../secret.txt"} {
		w := httptest.NewRecorder()
		serveFile(w, httptest.NewRequest("GET", "/", nil), static, bad)
		if w.Code != 404 {
			t.Errorf("%q: got %d", bad, w.Code)
		}
	}
}

func TestExecAction(t *testing.T) {
	var argv []string
	orig := execRun
	t.Cleanup(func() { execRun = orig })
	execRun = func(c *exec.Cmd) error {
		argv = c.Args
		c.Stdout.Write([]byte(`[{"name":"akismet"}]`))
		return nil
	}
	res := execAction(context.Background(), "stefan", "php-fpm-8.3", "/var/www/html", []string{"wp", "plugin", "list"}, web.PluginAction{Timeout: 5})
	if !res.OK || res.JSON == nil {
		t.Fatalf("unexpected result: %+v", res)
	}
	want := "podman --remote exec -w /var/www/html php-fpm-8.3 wp plugin list"
	if strings.Join(argv, " ") != want {
		t.Errorf("argv %q, want %q", strings.Join(argv, " "), want)
	}

	execRun = func(c *exec.Cmd) error { return exec.Command("false").Run() }
	if res := execAction(context.Background(), "stefan", "php-fpm-8.3", "", []string{"x"}, web.PluginAction{Timeout: 5}); res.OK || res.ExitCode != 1 {
		t.Errorf("failed command reported as %+v", res)
	}
}

func TestCappedOutput(t *testing.T) {
	var c capped
	c.Write([]byte(strings.Repeat("a", outputMax-1)))
	if n, _ := c.Write([]byte("bcd")); n != 3 || c.Len() != outputMax || !strings.HasSuffix(c.String(), "ab") {
		t.Fatalf("len %d", c.Len())
	}
}
