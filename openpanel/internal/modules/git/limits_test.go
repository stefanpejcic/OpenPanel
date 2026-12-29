package git

import (
	"context"
	"crypto/rand"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
)

func TestPushOverStorageLimitIsRefused(t *testing.T) {
	userContext, _ := withFakeAccount(t)
	ctx := context.Background()
	oldAccount, oldLimit := gitAccount, gitStorageLimit
	gitAccount = func(_ context.Context, _ *appctx.App, user string) (string, bool) { return userContext, user == "bob" }
	t.Cleanup(func() { gitAccount, gitStorageLimit = oldAccount, oldLimit })

	r := Repo{Name: "site", Source: SourceLocal, Branch: "main", TargetDir: "/var/www/html/example.com", DeployMode: DeployManual}
	pw := "s3cretpass"
	r.PushPassHash, _ = hashPassword(pw)
	if err := initRepo(ctx, userContext, &r); err != nil {
		t.Fatal(err)
	}
	updateRepos(userContext, func(rs []Repo) ([]Repo, error) { return append(rs, r), nil })
	gitStorageLimit = gitUsage(userContext) + 256<<10

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) { handleSmartHTTP(nil, w, req) }))
	defer srv.Close()
	host := strings.TrimPrefix(srv.URL, "http://")

	work := t.TempDir()
	initMain(t, work)
	blob := make([]byte, 2<<20)
	rand.Read(blob)
	os.WriteFile(filepath.Join(work, "big.bin"), blob, 0o644)
	gitIn(t, work, "add", ".")
	gitIn(t, work, "commit", "-q", "-m", "big")

	push := exec.Command("git", "push", "-q", "http://bob:"+pw+"@"+host+"/git-http/bob/site.git", "main")
	push.Dir = work
	push.Env = append(os.Environ(), "GIT_TERMINAL_PROMPT=0", "HOME="+work)
	if out, err := push.CombinedOutput(); err == nil {
		t.Fatalf("a 2 MiB push over a 256 KiB allowance went through: %s", out)
	}
	if gitUsage(userContext) > gitStorageLimit {
		t.Fatalf("usage %d is over the limit %d", gitUsage(userContext), gitStorageLimit)
	}
}

// ten levels where every folder names the next one ten times: a few KB of git that unpack to 10 billion files
func TestTinyRepoThatUnpacksToTooMuchIsRefused(t *testing.T) {
	userContext, _ := withFakeAccount(t)
	ctx := context.Background()
	work := t.TempDir()
	initMain(t, work)
	in := func(stdin string, args ...string) string {
		cmd := exec.Command("git", args...)
		cmd.Dir, cmd.Stdin = work, strings.NewReader(stdin)
		out, err := cmd.Output()
		if err != nil {
			t.Fatalf("git %v: %v", args, err)
		}
		return strings.TrimSpace(string(out))
	}
	hash, kind, mode := in("x\n", "hash-object", "-w", "--stdin"), "blob", "100644"
	for range 10 {
		var b strings.Builder
		for i := range 10 {
			b.WriteString(mode + " " + kind + " " + hash + "\td" + string(rune('0'+i)) + "\n")
		}
		hash, kind, mode = in(b.String(), "mktree"), "tree", "040000"
	}
	commit := in("", "-c", "user.name=a", "-c", "user.email=a@a.a", "-c", "commit.gpgsign=false", "commit-tree", hash, "-m", "bomb")
	in("", "update-ref", "refs/heads/main", commit)

	r := Repo{Name: "bomb", Source: SourceLocal, Branch: "main", TargetDir: "/var/www/html/example.com", DeployMode: DeployManual}
	if err := initRepo(ctx, userContext, &r); err != nil {
		t.Fatal(err)
	}
	in("", "push", "-q", filepath.Join(accountRoot(userContext), "bomb.git"), "main")
	start := time.Now()
	if _, _, err := deployRepo(ctx, userContext, r); !errors.Is(err, errTreeTooBig) {
		t.Fatalf("got %v", err)
	}
	if d := time.Since(start); d > 30*time.Second {
		t.Errorf("took %s", d)
	}
}

func TestDownloadPastTheLimitIsStopped(t *testing.T) {
	userContext, _ := withFakeAccount(t)
	if err := ensureAccountRoot(userContext); err != nil {
		t.Fatal(err)
	}
	old := gitWatchEvery
	gitWatchEvery = 10 * time.Millisecond
	t.Cleanup(func() { gitWatchEvery = old })
	ctx, stop := watchStorage(context.Background(), userContext, 1<<20)
	root, _ := openAccountStore(userContext)
	defer root.Close()
	root.MkdirAll("site.git/objects/pack", 0o700)
	root.WriteFile("site.git/objects/pack/tmp_pack_x", make([]byte, 2<<20), 0o600)
	select {
	case <-ctx.Done():
	case <-time.After(5 * time.Second):
		t.Fatal("not stopped")
	}
	if !stop() {
		t.Error("stopped without the reason")
	}
	dropPartialPacks(userContext, "site")
	if n := gitUsage(userContext); n != 0 {
		t.Errorf("%d bytes left", n)
	}
	if ctx, stop := watchStorage(context.Background(), userContext, 1<<20); ctx.Err() != nil || stop() {
		t.Error("a small one is stopped")
	}
}
