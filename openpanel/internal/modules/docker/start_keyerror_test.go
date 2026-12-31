package docker

import (
	"context"
	"os"
	"path/filepath"
	"testing"
)

// podman-compose 1.3.0 crashes on up of a stopped varnish, the start has to remove that container and try once more
func TestStartRemovesAStoppedContainerComposeCrashesOn(t *testing.T) {
	dir := t.TempDir()
	compose := "#!/bin/sh\n[ -e " + dir + "/removed ] && exit 0\necho \"KeyError: 'nginx'\" >&2\nexit 1\n"
	if err := os.WriteFile(filepath.Join(dir, "podman-compose"), []byte(compose), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "podman"), []byte("#!/bin/sh\nexit 1\n"), 0o755); err != nil {
		t.Fatal(err)
	}
	t.Setenv("PATH", dir+":"+os.Getenv("PATH"))
	orig := removeStopped
	t.Cleanup(func() { removeStopped = orig })
	calls := 0
	removeStopped = func(context.Context, string, string) error {
		calls++
		return os.WriteFile(filepath.Join(dir, "removed"), nil, 0o600)
	}
	// compose runs in /home/<account>
	u := os.Getenv("USER")
	if _, err := os.Stat("/home/" + u); u == "" || err != nil {
		t.Skip("needs a /home folder to run in")
	}
	got := StartOrStopContainer(context.Background(), u, "varnish", "activate", "run")
	if !got.Success || calls != 1 {
		t.Fatalf("success=%v removed %d times: %s", got.Success, calls, got.Message)
	}
}
