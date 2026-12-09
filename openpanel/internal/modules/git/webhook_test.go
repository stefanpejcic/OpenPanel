package git

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
)

func sign(secret, body string) string {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(body))
	return hex.EncodeToString(mac.Sum(nil))
}

func TestCheckSignature(t *testing.T) {
	const secret, body = "s3cret", `{"ref":"refs/heads/main"}`
	good := sign(secret, body)
	cases := []struct {
		name   string
		header string
		value  string
		secret string
		want   int
	}{
		{"nothing sent", "", "", secret, sigNone},
		{"github", "X-Hub-Signature-256", "sha256=" + good, secret, sigGood},
		{"bitbucket", "X-Hub-Signature", "sha256=" + good, secret, sigGood},
		{"gitea", "X-Gitea-Signature", good, secret, sigGood},
		{"gitlab", "X-Gitlab-Token", secret, secret, sigGood},
		{"github, other secret", "X-Hub-Signature-256", "sha256=" + sign("other", body), secret, sigBad},
		{"github, other body", "X-Hub-Signature-256", "sha256=" + sign(secret, body+" "), secret, sigBad},
		{"legacy sha1 only", "X-Hub-Signature", "sha1=0123456789abcdef0123456789abcdef01234567", secret, sigBad},
		{"gitlab, wrong token", "X-Gitlab-Token", "nope", secret, sigBad},
		{"not hex", "X-Hub-Signature-256", "sha256=zz", secret, sigBad},
		{"repo without a secret", "X-Hub-Signature-256", "sha256=" + sign("", body), "", sigBad},
		{"repo without a secret, empty gitlab token", "X-Gitlab-Token", " ", "", sigBad},
	}
	for _, c := range cases {
		h := http.Header{}
		if c.header != "" {
			h.Set(c.header, c.value)
		}
		if got := checkSignature(h, []byte(body), c.secret); got != c.want {
			t.Errorf("%s: got %d want %d", c.name, got, c.want)
		}
	}
}

func TestHookWants(t *testing.T) {
	const zero = "0000000000000000000000000000000000000000"
	cases := []struct {
		name          string
		headers       map[string]string
		body          string
		run, force    bool
		reasonContain string
	}{
		{"plain curl", nil, "", true, true, ""},
		{"github ping", map[string]string{"X-GitHub-Event": "ping"}, `{"zen":"x"}`, false, false, "ping"},
		{"github push to the branch", map[string]string{"X-GitHub-Event": "push"}, `{"ref":"refs/heads/main","after":"abc"}`, true, false, ""},
		{"github push to another branch", map[string]string{"X-GitHub-Event": "push"}, `{"ref":"refs/heads/dev"}`, false, false, "another branch"},
		{"github branch with the same prefix", map[string]string{"X-GitHub-Event": "push"}, `{"ref":"refs/heads/main2"}`, false, false, "another branch"},
		{"github tag named like the branch", map[string]string{"X-GitHub-Event": "push"}, `{"ref":"refs/tags/main"}`, false, false, "tag"},
		{"github branch deleted", map[string]string{"X-GitHub-Event": "push"}, `{"ref":"refs/heads/main","deleted":true,"after":"` + zero + `"}`, false, false, "deleted"},
		{"github release event", map[string]string{"X-GitHub-Event": "release"}, `{}`, false, false, "not a push"},
		{"github form payload", map[string]string{"X-GitHub-Event": "push", "Content-Type": "application/x-www-form-urlencoded"}, "payload=" + url.QueryEscape(`{"ref":"refs/heads/dev"}`), false, false, "another branch"},
		{"github unreadable push", map[string]string{"X-GitHub-Event": "push"}, `{"ref":`, true, false, ""},
		{"gitea sends both headers", map[string]string{"X-Gitea-Event": "push", "X-GitHub-Event": "push"}, `{"ref":"refs/heads/main","after":"abc"}`, true, false, ""},
		{"gitea delete", map[string]string{"X-Gitea-Event": "delete"}, `{"ref":"main"}`, false, false, "not a push"},
		{"gitlab push", map[string]string{"X-Gitlab-Event": "Push Hook"}, `{"ref":"refs/heads/main","after":"abc"}`, true, false, ""},
		{"gitlab push elsewhere", map[string]string{"X-Gitlab-Event": "Push Hook"}, `{"ref":"refs/heads/dev","after":"abc"}`, false, false, "another branch"},
		{"gitlab branch removed", map[string]string{"X-Gitlab-Event": "Push Hook"}, `{"ref":"refs/heads/main","after":"` + zero + `"}`, false, false, "deleted"},
		{"gitlab tag push", map[string]string{"X-Gitlab-Event": "Tag Push Hook"}, `{"ref":"refs/tags/v1"}`, false, false, "not a push"},
		{"gitlab merge request", map[string]string{"X-Gitlab-Event": "Merge Request Hook"}, `{"changes":{"title":{}}}`, false, false, "not a push"},
		{"bitbucket push", map[string]string{"X-Event-Key": "repo:push"}, `{"push":{"changes":[{"new":{"type":"tag","name":"main"}},{"new":{"type":"branch","name":"main"}}]}}`, true, false, ""},
		{"bitbucket push elsewhere", map[string]string{"X-Event-Key": "repo:push"}, `{"push":{"changes":[{"new":{"type":"branch","name":"dev"}}]}}`, false, false, "another branch"},
		{"bitbucket branch deleted", map[string]string{"X-Event-Key": "repo:push"}, `{"push":{"changes":[{"new":null,"old":{"type":"branch","name":"main"}}]}}`, false, false, "another branch"},
		{"bitbucket pull request", map[string]string{"X-Event-Key": "pullrequest:created"}, `{}`, false, false, "not a push"},
		{"bitbucket server push", map[string]string{"X-Event-Key": "repo:refs_changed"}, `{"changes":[{"type":"UPDATE","ref":{"id":"refs/heads/main"}}]}`, true, false, ""},
		{"bitbucket server delete", map[string]string{"X-Event-Key": "repo:refs_changed"}, `{"changes":[{"type":"DELETE","ref":{"id":"refs/heads/main"}}]}`, false, false, "another branch"},
		{"bitbucket server test", map[string]string{"X-Event-Key": "diagnostics:ping"}, `{"test":true}`, false, false, "ping"},
	}
	for _, c := range cases {
		h := http.Header{}
		for k, v := range c.headers {
			h.Set(k, v)
		}
		run, force, reason := hookWants(h, []byte(c.body), "main")
		if run != c.run || force != c.force || !strings.Contains(reason, c.reasonContain) {
			t.Errorf("%s: run=%v force=%v reason=%q", c.name, run, force, reason)
		}
	}
	// a repo with no branch on record can't filter, so any push pulls
	h := http.Header{}
	h.Set("X-GitHub-Event", "push")
	if run, force, _ := hookWants(h, []byte(`{"ref":"refs/heads/dev"}`), ""); !run || force {
		t.Errorf("no branch: run=%v force=%v", run, force)
	}
}

func waitHooks(t *testing.T, q *hookQueue) {
	t.Helper()
	for i := 0; i < 2000; i++ {
		q.mu.Lock()
		n := len(q.jobs)
		q.mu.Unlock()
		if n == 0 {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatal("webhook runs never finished")
}

func TestHookQueueFoldsBursts(t *testing.T) {
	q := &hookQueue{jobs: map[string]*hookJob{}}
	release := make(chan struct{})
	var mu sync.Mutex
	runs := map[string][]bool{}
	runFor := func(key string) func(bool) {
		return func(force bool) {
			mu.Lock()
			runs[key] = append(runs[key], force)
			mu.Unlock()
			<-release
		}
	}
	if !q.add("a", false, runFor("a")) {
		t.Fatal("the first delivery should start a run")
	}
	for i := 0; i < 6; i++ {
		if q.add("a", i == 2, runFor("a")) {
			t.Fatal("a delivery during a run must not start a second one")
		}
	}
	if !q.add("b", false, runFor("b")) {
		t.Fatal("another repo has its own run")
	}
	close(release)
	waitHooks(t, q)
	mu.Lock()
	defer mu.Unlock()
	if got := runs["a"]; len(got) != 2 || got[0] || !got[1] {
		t.Fatalf("seven deliveries should end in two runs, the second forced: %v", got)
	}
	if len(runs["b"]) != 1 {
		t.Fatalf("b ran %d times", len(runs["b"]))
	}
	if !q.add("a", false, func(bool) {}) {
		t.Fatal("a finished repo should start again")
	}
	waitHooks(t, q)
}

func TestWebhookDeliveries(t *testing.T) {
	userContext, volume := withFakeAccount(t)
	ctx := context.Background()
	oldOK, oldAccount := remoteAddrOK, gitAccount
	remoteAddrOK = func(net.IP) bool { return true }
	gitAccount = func(_ context.Context, _ *appctx.App, user string) (string, bool) { return userContext, user == "bob" }
	t.Cleanup(func() { remoteAddrOK, gitAccount = oldOK, oldAccount })

	upstream := t.TempDir()
	gitIn(t, upstream, "init", "-q")
	gitIn(t, upstream, "symbolic-ref", "HEAD", "refs/heads/trunk")
	os.WriteFile(filepath.Join(upstream, "a.txt"), []byte("1"), 0o644)
	gitIn(t, upstream, "add", ".")
	gitIn(t, upstream, "commit", "-q", "-m", "one")
	bare := filepath.Join(t.TempDir(), "up.git")
	gitIn(t, upstream, "clone", "-q", "--bare", upstream, bare)
	gitIn(t, bare, "update-server-info")
	srv := httptest.NewServer(dumbGitServer(bare))
	defer srv.Close()

	const secret = "0123456789abcdefghijABCDEFGHIJ0123456789"
	r := Repo{Name: "up", Source: SourceRemote, RemoteURL: srv.URL + "/up.git", TargetDir: "/var/www/html/example.com", DeployMode: DeployAutomatic, WebhookToken: "tok123", WebhookSecret: secret}
	if err := initRepo(ctx, userContext, &r); err != nil {
		t.Fatalf("clone: %v", err)
	}
	updateRepos(userContext, func(rs []Repo) ([]Repo, error) { return append(rs, r), nil })

	deployed := filepath.Join(volume, "example.com", "a.txt")
	call := func(token, body string, headers ...string) (int, string) {
		t.Helper()
		req := httptest.NewRequest(http.MethodPost, "/git-webhook/bob/"+token, strings.NewReader(body))
		req.SetPathValue("user", "bob")
		req.SetPathValue("token", token)
		for i := 0; i+1 < len(headers); i += 2 {
			req.Header.Set(headers[i], headers[i+1])
		}
		rec := httptest.NewRecorder()
		handleWebhook(nil, rec, req)
		waitHooks(t, hookRuns)
		return rec.Code, strings.TrimSpace(rec.Body.String())
	}
	content := func() string {
		data, _ := os.ReadFile(deployed)
		return string(data)
	}
	const push = `{"ref":"refs/heads/trunk","after":"abc"}`

	if code, _ := call("wrong", push); code != http.StatusNotFound {
		t.Fatalf("unknown token: %d", code)
	}
	if code, body := call("tok123", `{"zen":"x"}`, "X-GitHub-Event", "ping"); code != http.StatusOK || body != "ignored: ping" || content() != "" {
		t.Fatalf("ping: %d %q, deployed %q", code, body, content())
	}
	if code, body := call("tok123", `{"ref":"refs/heads/feature"}`, "X-GitHub-Event", "push"); code != http.StatusOK || !strings.HasPrefix(body, "ignored") || content() != "" {
		t.Fatalf("other branch: %d %q, deployed %q", code, body, content())
	}
	if code, body := call("tok123", `{"ref":"refs/tags/v1"}`, "X-GitHub-Event", "push"); code != http.StatusOK || !strings.HasPrefix(body, "ignored") || content() != "" {
		t.Fatalf("tag: %d %q, deployed %q", code, body, content())
	}

	// an unsigned push still works while no signed delivery has been seen
	if code, body := call("tok123", push, "X-GitHub-Event", "push"); code != http.StatusAccepted || body != "queued" || content() != "1" {
		t.Fatalf("first push: %d %q, deployed %q", code, body, content())
	}

	// the same commit again is pulled but not deployed
	os.Remove(deployed)
	if code, _ := call("tok123", push, "X-GitHub-Event", "push"); code != http.StatusAccepted || content() != "" {
		t.Fatalf("redelivery deployed again: %d, %q", code, content())
	}
	// unless the last run failed
	saveRepoFields(userContext, "up", func(x *Repo) { x.LastError = "boom" })
	if call("tok123", push, "X-GitHub-Event", "push"); content() != "1" {
		t.Fatal("a failed repo should be deployed again on the next delivery")
	}
	// a caller with no event header always gets its deploy
	os.Remove(deployed)
	if call("tok123", ""); content() != "1" {
		t.Fatal("a plain call should deploy even with nothing new")
	}

	os.WriteFile(filepath.Join(upstream, "a.txt"), []byte("2"), 0o644)
	gitIn(t, upstream, "commit", "-qam", "two")
	gitIn(t, upstream, "push", "-q", bare, "trunk")
	gitIn(t, bare, "update-server-info")

	// a wrong signature doesn't lock anything, and is let through like before
	if code, _ := call("tok123", push, "X-GitHub-Event", "push", "X-Hub-Signature-256", "sha256="+sign("guess", push)); code != http.StatusAccepted || content() != "2" {
		t.Fatalf("mismatched signature before any good one: %d, deployed %q", code, content())
	}
	if saved, _ := getRepo(userContext, "up"); saved.HookSigned {
		t.Fatal("a wrong signature must not mark the hook signed")
	}

	if code, _ := call("tok123", push, "X-GitHub-Event", "push", "X-Hub-Signature-256", "sha256="+sign(secret, push)); code != http.StatusAccepted {
		t.Fatalf("signed push: %d", code)
	}
	if saved, _ := getRepo(userContext, "up"); !saved.HookSigned {
		t.Fatal("a signed delivery should mark the hook signed")
	}

	// from here on the URL alone is refused
	os.Remove(deployed)
	for name, headers := range map[string][]string{
		"unsigned github":  {"X-GitHub-Event", "push"},
		"plain call":       nil,
		"wrong signature":  {"X-GitHub-Event", "push", "X-Hub-Signature-256", "sha256=" + sign("guess", push)},
		"wrong gitlab":     {"X-Gitlab-Event", "Push Hook", "X-Gitlab-Token", "guess"},
		"unsigned ping":    {"X-GitHub-Event", "ping"},
		"signed otherbody": {"X-GitHub-Event", "push", "X-Hub-Signature-256", "sha256=" + sign(secret, "{}")},
	} {
		if code, _ := call("tok123", push, headers...); code != http.StatusUnauthorized || content() != "" {
			t.Fatalf("%s after signing: %d, deployed %q", name, code, content())
		}
	}
	if code, _ := call("tok123", push, "X-Gitlab-Event", "Push Hook", "X-Gitlab-Token", secret); code != http.StatusAccepted {
		t.Fatalf("gitlab token: %d", code)
	}
	if code, _ := call("tok123", "", "X-Gitlab-Token", secret); code != http.StatusAccepted || content() != "2" {
		t.Fatalf("signed plain call: %d, deployed %q", code, content())
	}
}

func TestOldHooksGetSigned(t *testing.T) {
	userContext, _ := withFakeAccount(t)
	gh := withFakeGitHub(t)
	ctx := context.Background()
	acct, err := connectAccount(ctx, userContext, goodToken, "")
	if err != nil {
		t.Fatal(err)
	}
	// a hook from before secrets existed: registered, no secret, not signed
	old := Repo{Name: "site", Source: SourceRemote, AccountID: acct.ID, RemoteRepo: "acme/site", HookID: 77, WebhookToken: "tok123"}
	byHand := Repo{Name: "byhand", Source: SourceRemote, RemoteURL: "https://example.com/x.git", WebhookToken: "tok456"}
	local := Repo{Name: "local", Source: SourceLocal, WebhookToken: "tok789"}
	updateRepos(userContext, func(rs []Repo) ([]Repo, error) { return append(rs, old, byHand, local), nil })

	signHook(ctx, userContext, old)
	saved, _ := getRepo(userContext, "site")
	if gh.count("PATCH /repos/acme/site/hooks/77/config") != 1 || len(gh.secrets) != 1 || len(saved.WebhookSecret) < 32 || gh.secrets[0] != saved.WebhookSecret || !saved.HookSigned {
		t.Fatalf("the old hook should get the saved secret: sent %v, saved %+v", gh.secrets, saved)
	}
	signHook(ctx, userContext, saved)
	signHook(ctx, userContext, byHand)
	if gh.count("PATCH /repos/acme/site/hooks/77/config") != 1 {
		t.Fatal("a signed hook, or one the panel didn't add, is left alone")
	}

	repos, err := reposWithSecrets(userContext)
	if err != nil || len(repos) != 3 {
		t.Fatalf("reposWithSecrets: %v %v", repos, err)
	}
	for _, r := range repos {
		switch r.Name {
		case "site":
			if r.WebhookSecret != saved.WebhookSecret {
				t.Fatal("an existing secret must be kept")
			}
		case "byhand":
			if len(r.WebhookSecret) < 32 || r.HookSigned {
				t.Fatalf("a hand-made hook gets a secret but isn't signed yet: %+v", r)
			}
			if again, _ := getRepo(userContext, "byhand"); again.WebhookSecret != r.WebhookSecret {
				t.Fatal("the new secret should be saved")
			}
		case "local":
			if r.WebhookSecret != "" {
				t.Fatal("local repos have no webhook")
			}
		}
	}

	// a failing GitHub call leaves the hook unsigned so unsigned deliveries keep working
	updateRepos(userContext, func(rs []Repo) ([]Repo, error) {
		return append(rs, Repo{Name: "gone", Source: SourceRemote, AccountID: acct.ID, RemoteRepo: "acme/missing", HookID: 5, WebhookToken: "tok000"}), nil
	})
	gone, _ := getRepo(userContext, "gone")
	signHook(ctx, userContext, gone)
	if gone, _ = getRepo(userContext, "gone"); gone.HookSigned {
		t.Fatal("a hook GitHub refused to update must stay unsigned")
	}
}
