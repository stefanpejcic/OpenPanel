package appinstall

import (
	"context"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/paths"
)

func withStageAccount(t *testing.T) (user, volume string) {
	t.Helper()
	if _, err := exec.LookPath("git"); err != nil {
		t.Skip("git not installed")
	}
	html := t.TempDir()
	user = "tester"
	volume = filepath.Join(html, user)
	if err := os.Mkdir(volume, 0o755); err != nil {
		t.Fatal(err)
	}
	restore := paths.SetHomeVolumeForTest(html)
	oldChown, oldHost := chownStage, checkGitHost
	chownStage = func(string, paths.Root, string) error { return nil }
	checkGitHost = func(string) error { return nil }
	t.Cleanup(func() { chownStage, checkGitHost = oldChown, oldHost; restore() })
	return user, volume
}

func gitIn(t *testing.T, dir string, args ...string) string {
	t.Helper()
	cmd := exec.Command("git", append([]string{"-c", "user.name=t", "-c", "user.email=t@example.com"}, args...)...)
	cmd.Dir = dir
	out, err := cmd.CombinedOutput()
	if err != nil {
		t.Fatalf("git %v: %v\n%s", args, err, out)
	}
	return strings.TrimSpace(string(out))
}

func sourceRepo(t *testing.T) string {
	t.Helper()
	src := t.TempDir()
	for name, body := range map[string]string{"package.json": `{"main":"src/web.js","scripts":{"start":"node src/web.js"}}`, "src/web.js": "1", "README.md": "repo"} {
		_ = os.MkdirAll(filepath.Dir(filepath.Join(src, name)), 0o755)
		if err := os.WriteFile(filepath.Join(src, name), []byte(body), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	gitIn(t, src, "init", "-q")
	gitIn(t, src, "add", ".")
	gitIn(t, src, "commit", "-qm", "one")
	return src
}

func stages(t *testing.T, volume string) []string {
	t.Helper()
	found, err := filepath.Glob(filepath.Join(volume, stagePrefix+"*"))
	if err != nil {
		t.Fatal(err)
	}
	return found
}

func TestStagedRepoIsClonedOnceAndMoved(t *testing.T) {
	user, volume := withStageAccount(t)
	src := sourceRepo(t)
	ctx := context.Background()

	file, err := detectStartupFile(ctx, user, src, "nodejs")
	if err != nil || file != "/var/www/html/src/web.js" {
		t.Fatalf("file %q, err %v", file, err)
	}
	if got := stages(t, volume); len(got) != 1 || strings.HasSuffix(got[0], ".part") {
		t.Fatalf("copies in the volume: %v", got)
	}

	// the second look and the install both work without the source
	away := src + "-away"
	if err := os.Rename(src, away); err != nil {
		t.Fatal(err)
	}
	if plan, err := DetectStack(ctx, user, src); err != nil || !strings.Contains(plan.StartCmd, "npm start") {
		t.Fatalf("plan %+v, err %v", plan, err)
	}
	app := filepath.Join(volume, "example.com", "shop")
	if err := os.MkdirAll(app, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(app, "README.md"), []byte("mine"), 0o644); err != nil {
		t.Fatal(err)
	}
	if !useStagedRepo(user, src, "/var/www/html/example.com/shop") {
		t.Fatal("the copy was not used")
	}
	if got := stages(t, volume); len(got) != 0 {
		t.Errorf("copies left in the volume: %v", got)
	}
	if data, _ := os.ReadFile(filepath.Join(app, "src/web.js")); string(data) != "1" {
		t.Error("the code is not in the app folder")
	}

	// what the container does on start
	if err := os.Rename(away, src); err != nil {
		t.Fatal(err)
	}
	gitIn(t, app, "remote", "set-url", "origin", src)
	gitIn(t, app, "fetch", "-q", "--depth", "1", "origin", "HEAD")
	gitIn(t, app, "reset", "-q", "--hard", "FETCH_HEAD")
	if data, _ := os.ReadFile(filepath.Join(app, "README.md")); string(data) != "repo" {
		t.Errorf("README is %q after the reset", data)
	}
	if out := gitIn(t, app, "status", "--porcelain"); out != "" {
		t.Errorf("not clean: %s", out)
	}
	gitIn(t, app, "fsck")
}

func TestStagedRepoLeavesExistingGitAlone(t *testing.T) {
	user, volume := withStageAccount(t)
	src := sourceRepo(t)
	if _, err := DetectStack(context.Background(), user, src); err != nil {
		t.Fatal(err)
	}
	app := filepath.Join(volume, "example.com")
	if err := os.MkdirAll(filepath.Join(app, ".git"), 0o755); err != nil {
		t.Fatal(err)
	}
	if useStagedRepo(user, src, "/var/www/html/example.com") {
		t.Error("the copy replaced another repository")
	}
	if entries, _ := os.ReadDir(app); len(entries) != 1 {
		t.Errorf("folder has %v", entries)
	}
	if got := stages(t, volume); len(got) != 0 {
		t.Errorf("copies left: %v", got)
	}
}

func TestStagedRepoCleanup(t *testing.T) {
	user, volume := withStageAccount(t)
	ctx := context.Background()
	one, two := sourceRepo(t), sourceRepo(t)
	for _, src := range []string{one, two} {
		if _, err := DetectStack(ctx, user, src); err != nil {
			t.Fatal(err)
		}
	}
	if got := stages(t, volume); len(got) != 1 || filepath.Base(got[0]) != stageName(two) {
		t.Fatalf("only the last one should be kept: %v", got)
	}
	if _, err := DetectStack(ctx, user, filepath.Join(volume, "nope")); err == nil {
		t.Error("a missing repository should fail")
	}
	if got := stages(t, volume); len(got) != 0 {
		t.Errorf("a failed clone left %v", got)
	}

	if _, err := DetectStack(ctx, user, one); err != nil {
		t.Fatal(err)
	}
	old := time.Now().Add(-2 * stageMaxAge)
	if err := os.Chtimes(stages(t, volume)[0], old, old); err != nil {
		t.Fatal(err)
	}
	if useStagedRepo(user, one, "/var/www/html/example.com") {
		t.Error("an old copy was used")
	}
	dropOldStage(user, stageName(one))
	if got := stages(t, volume); len(got) != 0 {
		t.Errorf("an old copy stayed: %v", got)
	}
}

func TestStagedRepoStaysInTheVolume(t *testing.T) {
	user, volume := withStageAccount(t)
	src := sourceRepo(t)
	outside := t.TempDir()
	secret := filepath.Join(outside, "package.json")
	if err := os.WriteFile(secret, []byte(`{"scripts":{"start":"x"}}`), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.Remove(filepath.Join(src, "package.json")); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(secret, filepath.Join(src, "package.json")); err != nil {
		t.Fatal(err)
	}
	gitIn(t, src, "add", "-A")
	gitIn(t, src, "commit", "-qm", "link")
	if plan, err := DetectStack(context.Background(), user, src); err == nil {
		t.Errorf("followed a symlink out of the volume: %+v", plan)
	}
	if err := checkInside(volume); err != nil {
		t.Error(err)
	}
}

// checkInside makes sure the panel user's temp dir got no clone
func checkInside(volume string) error {
	left, _ := filepath.Glob(filepath.Join(os.TempDir(), "opdeploy-*", ".git"))
	if len(left) > 0 {
		return errors.New("a clone is in the temp dir, not in " + volume)
	}
	return nil
}
