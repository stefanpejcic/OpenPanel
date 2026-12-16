package docker

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestSyncVarnishOnlyAfterTheActiveWebserver(t *testing.T) {
	dir := t.TempDir()
	os.WriteFile(filepath.Join(dir, ".env"), []byte("WEB_SERVER=\"apache\"\n"), 0o644)
	acc := ".." + dir // resolves to the temp dir from /home

	origRun, origRunning := varnishSyncRun, varnishIsRunning
	t.Cleanup(func() { varnishSyncRun, varnishIsRunning = origRun, origRunning })
	var calls []string
	var reloadErr error
	varnishSyncRun = func(_ context.Context, _ string, args ...string) error {
		calls = append(calls, args[0])
		if args[0] == "exec" {
			return reloadErr
		}
		return nil
	}

	for _, c := range []struct {
		started string
		running bool
		err     error
		want    string
	}{
		{"apache", true, nil, "exec"},
		{"apache", true, errors.New("reload failed"), "exec restart"},
		{"apache", false, nil, ""},
		{"php-fpm-8.5", true, nil, ""},
	} {
		calls, reloadErr = nil, c.err
		varnishIsRunning = func(context.Context, string) bool { return c.running }
		syncVarnish(context.Background(), acc, c.started)
		if got := strings.Join(calls, " "); got != c.want {
			t.Errorf("%+v: ran %q", c, got)
		}
	}
}
