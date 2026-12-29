package git

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/githubapi"
	"gist.github.com/stefanpejcic/openpanel/internal/core/handover"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// maxHookBody is GitHub's own payload limit, nothing bigger is ever delivered
const maxHookBody = 25 << 20

const (
	sigNone = iota
	sigGood
	sigBad
)

// checkSignature compares whatever signature the sender put on the delivery with the repo's secret
func checkSignature(h http.Header, body []byte, secret string) int {
	gitlab := h.Get("X-Gitlab-Token")
	var sums []string
	for _, name := range []string{"X-Hub-Signature-256", "X-Hub-Signature", "X-Gitea-Signature", "X-Gogs-Signature", "X-Forgejo-Signature"} {
		if v := h.Get(name); v != "" {
			sums = append(sums, v)
		}
	}
	if gitlab == "" && len(sums) == 0 {
		return sigNone
	}
	if secret == "" {
		return sigBad
	}
	// GitLab sends the secret itself, everyone else an HMAC of the body
	if gitlab != "" && tokensEqual(secret, gitlab) {
		return sigGood
	}
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write(body)
	want := mac.Sum(nil)
	for _, v := range sums {
		got, err := hex.DecodeString(strings.TrimPrefix(v, "sha256="))
		if err == nil && hmac.Equal(got, want) {
			return sigGood
		}
	}
	return sigBad
}

// hookPayload holds the few push fields GitHub, Gitea, GitLab and both Bitbuckets send
type hookPayload struct {
	Ref     string `json:"ref"`
	After   string `json:"after"`
	Deleted bool   `json:"deleted"`
	Push    struct {
		Changes []struct {
			New *struct {
				Type string `json:"type"`
				Name string `json:"name"`
			} `json:"new"`
		} `json:"changes"`
	} `json:"push"`
	Changes []struct {
		Type string `json:"type"`
		Ref  struct {
			ID string `json:"id"`
		} `json:"ref"`
	} `json:"changes"`
}

// hookSender names who is calling and with which event, both empty for a plain caller like curl
func hookSender(h http.Header) (kind, event string) {
	for _, s := range [][2]string{
		{"X-Gitlab-Event", "gitlab"}, {"X-Event-Key", "bitbucket"},
		{"X-Gitea-Event", "github"}, {"X-Gogs-Event", "github"}, {"X-Forgejo-Event", "github"}, {"X-GitHub-Event", "github"},
	} {
		if v := h.Get(s[0]); v != "" {
			return s[1], v
		}
	}
	return "", ""
}

func isZeroSHA(s string) bool {
	return s != "" && strings.Trim(s, "0") == ""
}

// hookWants decides what a delivery asks for: run is false with a reason when it isn't a push to the repo's branch, force is for callers that send no event at all
func hookWants(h http.Header, body []byte, branch string) (run, force bool, reason string) {
	kind, event := hookSender(h)
	if kind == "" {
		return true, true, ""
	}
	push := event == "push"
	switch kind {
	case "gitlab":
		push = event == "Push Hook"
	case "bitbucket":
		push = event == "repo:push" || event == "repo:refs_changed"
	}
	if !push {
		if strings.HasSuffix(event, "ping") {
			return false, false, "ping"
		}
		return false, false, "not a push event"
	}
	if branch == "" {
		return true, false, ""
	}
	if strings.HasPrefix(h.Get("Content-Type"), "application/x-www-form-urlencoded") {
		if form, err := url.ParseQuery(string(body)); err == nil && form.Get("payload") != "" {
			body = []byte(form.Get("payload"))
		}
	}
	var p hookPayload
	if err := json.Unmarshal(body, &p); err != nil {
		// a pull is harmless and only deploys when the branch moved, so an unreadable push still gets one
		return true, false, ""
	}
	want := "refs/heads/" + branch
	switch {
	case p.Ref != "":
		if p.Ref != want {
			return false, false, "push to another branch or a tag"
		}
		if p.Deleted || isZeroSHA(p.After) {
			return false, false, "branch deleted"
		}
	case len(p.Push.Changes) > 0:
		for _, c := range p.Push.Changes {
			if c.New != nil && c.New.Type == "branch" && c.New.Name == branch {
				return true, false, ""
			}
		}
		return false, false, "push to another branch or a tag"
	case len(p.Changes) > 0:
		for _, c := range p.Changes {
			if c.Ref.ID == want && c.Type != "DELETE" {
				return true, false, ""
			}
		}
		return false, false, "push to another branch or a tag"
	}
	return true, false, ""
}

// hookQueue keeps one webhook run per repo going and folds everything that arrives meanwhile into a single extra run
type hookQueue struct {
	mu   sync.Mutex
	jobs map[string]*hookJob
}

type hookJob struct {
	again, force bool
}

var hookRuns = &hookQueue{jobs: map[string]*hookJob{}}

// add starts run for key, or tells the run already going to go once more, true when it started a new one
func (q *hookQueue) add(key string, force bool, run func(force bool)) bool {
	q.mu.Lock()
	if j, ok := q.jobs[key]; ok {
		j.again, j.force = true, j.force || force
		q.mu.Unlock()
		return false
	}
	j := &hookJob{}
	q.jobs[key] = j
	q.mu.Unlock()
	handover.Go(func() {
		for {
			run(force)
			q.mu.Lock()
			if !j.again {
				delete(q.jobs, key)
				q.mu.Unlock()
				return
			}
			force, j.again, j.force = j.force, false, false
			q.mu.Unlock()
		}
	})
	return true
}

// signTried keeps a delivery from calling GitHub again for a hook it already tried to sign, a broken token would otherwise cost a failed API call on every push
var signTried sync.Map

// hookPull is one webhook run: fetch, then deploy unless the branch is already deployed at that commit
func hookPull(ctx context.Context, userContext, name string, force bool) error {
	repo, ok := getRepo(userContext, name)
	if !ok || repo.Source != SourceRemote {
		return nil
	}
	if !repo.HookSigned && repo.HookID != 0 {
		if _, tried := signTried.LoadOrStore(userContext+"/"+name, true); !tried {
			signHook(ctx, userContext, repo)
		}
	}
	failed := repo.LastError != ""
	if err := fetchAndRecord(ctx, userContext, repo); err != nil {
		return err
	}
	if repo.DeployMode != DeployAutomatic {
		return nil
	}
	// a redelivery, or the extra run after a burst the first run already picked up, has nothing new to deploy
	if !force && !failed && repo.LastDeployed != "" {
		if head, ok := branchCommit(ctx, userContext, repo.Name, repo.Branch); ok && head == repo.LastDeployed {
			return nil
		}
	}
	return deployAndRecord(ctx, userContext, repo)
}

func needsSecret(r Repo) bool {
	return r.Source == SourceRemote && r.WebhookSecret == ""
}

// reposWithSecrets is loadRepos for the Git page and GET /api/git, the only places the secret is shown, repos from before it existed get one here
func reposWithSecrets(userContext string) ([]Repo, error) {
	repos, err := loadRepos(userContext)
	if err != nil {
		return repos, err
	}
	missing := false
	for _, r := range repos {
		missing = missing || needsSecret(r)
	}
	if !missing {
		return repos, nil
	}
	err = updateRepos(userContext, func(list []Repo) ([]Repo, error) {
		for i := range list {
			if needsSecret(list[i]) {
				list[i].WebhookSecret = randomToken(40)
			}
		}
		repos = list
		return list, nil
	})
	return repos, err
}

// signHook puts the secret on a GitHub webhook the panel registered before it signed them, best effort
func signHook(ctx context.Context, userContext string, r Repo) {
	if r.HookID == 0 || r.RemoteRepo == "" || r.HookSigned {
		return
	}
	acct, ok := getAccount(userContext, r.AccountID)
	if !ok {
		return
	}
	secret := r.WebhookSecret
	if secret == "" {
		secret = randomToken(40)
		// saved before GitHub gets it, so a delivery signed with it can always be checked
		if err := saveRepoFields(userContext, r.Name, func(x *Repo) {
			if x.WebhookSecret == "" {
				x.WebhookSecret = secret
			} else {
				secret = x.WebhookSecret
			}
		}); err != nil {
			return
		}
	}
	path := "/repos/" + r.RemoteRepo + "/hooks/" + strconv.FormatInt(r.HookID, 10) + "/config"
	if _, err := githubapi.Do(ctx, http.MethodPatch, path, acct.Token, map[string]string{"secret": secret}, apiTimeout); err != nil {
		log.Printf("GIT - %s/%s: could not add the secret to the GitHub webhook: %v", userContext, r.Name, err)
		return
	}
	_ = saveRepoFields(userContext, r.Name, func(x *Repo) { x.HookSigned = true })
}

func hookAnswer(w http.ResponseWriter, status int, text string) {
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.WriteHeader(status)
	_, _ = io.WriteString(w, text+"\n")
}

// handleWebhook is what GitHub/GitLab/Bitbucket call on push, it checks the delivery and then pulls and deploys in the background
func handleWebhook(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	user, token := r.PathValue("user"), r.PathValue("token")
	userContext, ok := gitAccount(r.Context(), a, user)
	if !ok {
		http.NotFound(w, r)
		return
	}
	repos, err := loadRepos(userContext)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	var repo Repo
	found := false
	for _, x := range repos {
		if tokensEqual(x.WebhookToken, token) {
			repo, found = x, true
			break
		}
	}
	if !found || repo.Source != SourceRemote {
		http.NotFound(w, r)
		return
	}

	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxHookBody))
	if err != nil {
		hookAnswer(w, http.StatusRequestEntityTooLarge, "payload too large")
		return
	}
	// once one signed delivery came in, the URL alone is no longer enough
	switch checkSignature(r.Header, body, repo.WebhookSecret) {
	case sigGood:
		if !repo.HookSigned {
			_ = saveRepoFields(userContext, repo.Name, func(x *Repo) { x.HookSigned = true })
		}
	default:
		if repo.HookSigned {
			hookAnswer(w, http.StatusUnauthorized, "missing or wrong signature, this webhook only takes deliveries signed with its secret")
			return
		}
	}

	if web.IsAdminSuspended(repo.Domain) {
		hookAnswer(w, http.StatusForbidden, "the website is suspended")
		return
	}
	run, force, reason := hookWants(r.Header, body, repo.Branch)
	if !run {
		hookAnswer(w, http.StatusOK, "ignored: "+reason)
		return
	}
	name := repo.Name
	started := hookRuns.add(userContext+"/"+name, force, func(force bool) {
		if err := hookPull(context.Background(), userContext, name, force); err != nil {
			log.Printf("GIT - %s/%s: webhook pull failed: %v", user, name, err)
		}
	})
	if started {
		hookAnswer(w, http.StatusAccepted, "queued")
		return
	}
	hookAnswer(w, http.StatusAccepted, "queued behind the run in progress")
}
