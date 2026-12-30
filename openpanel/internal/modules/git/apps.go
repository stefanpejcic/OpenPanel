package git

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"net/url"
	"strconv"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/githubapi"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// AppSource is a repository of a connected GitHub account picked in an app's install form
type AppSource struct {
	Account, Repo, Branch string
	Domain, TargetDir     string
}

// AccountFiles reads single files of a connected account's repository through the API, nothing is cloned
type AccountFiles struct {
	acct         Account
	repo, branch string
}

// RepoEntry is one name in a repository folder
type RepoEntry struct {
	Name string `json:"name"`
	Type string `json:"type"`
	Size int64  `json:"size"`
}

// OpenAccountRepo checks the input, an empty branch means the default one
func OpenAccountRepo(userContext, account, fullName, branch string) (*AccountFiles, error) {
	acct, ok := getAccount(userContext, account)
	if !ok {
		return nil, errors.New("This GitHub account is no longer connected.")
	}
	if !isValidFullName(fullName) || !ValidBranch(branch) {
		return nil, errors.New("invalid repository name")
	}
	return &AccountFiles{acct: acct, repo: fullName, branch: branch}, nil
}

func (f *AccountFiles) get(ctx context.Context, name string, out any) error {
	path := "/repos/" + f.repo + "/contents/" + url.PathEscape(name)
	if f.branch != "" {
		path += "?ref=" + url.QueryEscape(f.branch)
	}
	resp, err := githubapi.Do(ctx, http.MethodGet, path, f.acct.Token, nil, apiTimeout)
	if err != nil {
		return apiError(err)
	}
	if json.Unmarshal(resp.Body, out) != nil {
		return errors.New("GitHub sent an answer the panel could not read.")
	}
	return nil
}

// List returns a top level folder, "" for the repository root
func (f *AccountFiles) List(ctx context.Context, dir string) ([]RepoEntry, error) {
	var entries []RepoEntry
	err := f.get(ctx, dir, &entries)
	return entries, err
}

// Read returns a file at the repository root, GitHub leaves out the content of files over 1 MB
func (f *AccountFiles) Read(ctx context.Context, name string) ([]byte, error) {
	var file struct {
		Content string `json:"content"`
	}
	if err := f.get(ctx, name, &file); err != nil {
		return nil, err
	}
	return base64.StdEncoding.DecodeString(strings.ReplaceAll(file.Content, "\n", ""))
}

// ValidBranch says whether a branch name can be used, empty means the default branch
func ValidBranch(branch string) bool {
	return branch == "" || isValidBranch(branch)
}

// freeRepoName keeps the repository's own name unless another one on the Git page has it
func freeRepoName(repos []Repo, base string) string {
	name := base
	for i := 2; ; i++ {
		if _, taken := findRepo(repos, name); !taken {
			return name
		}
		name = base + "-" + strconv.Itoa(i)
	}
}

// AddForApp adds the repository to the Git page and copies its code to the app's folder, undo takes the repository off again but leaves the files
func AddForApp(ctx context.Context, a *appctx.App, r *http.Request, userID int, username, userContext string, src AppSource) (name string, undo func(), err error) {
	if web.IsAdminSuspended(src.Domain) {
		return "", nil, errors.New("Domain " + src.Domain + " was suspended by the administrator and can't be changed. Please contact support.")
	}
	if !isValidFullName(src.Repo) {
		return "", nil, errors.New("Select a repository from the list.")
	}
	repos, err := loadRepos(userContext)
	if err != nil {
		return "", nil, err
	}
	repo, _, err := createRepo(ctx, a, userID, userContext, url.Values{
		"source": {SourceRemote}, "account": {src.Account}, "github_repo": {src.Repo}, "branch": {src.Branch},
		"name": {freeRepoName(repos, repoNameFromURL(src.Repo))}, "domain": {src.Domain}, "target_dir": {src.TargetDir},
		"deploy_mode": {DeployAutomatic},
	})
	if err != nil {
		// CreatedAt is set right before the clone, so the repo can already be on the list when only the deploy failed
		if repo.CreatedAt != "" {
			if saved, ok := getRepo(userContext, repo.Name); ok && saved.WebhookToken == repo.WebhookToken {
				_ = deleteRepo(userContext, repo.Name)
			}
		}
		return "", nil, err
	}
	_ = logger.RecordUserAction(a.Config, username, "added git repository "+repo.Name, reqip.ClientIP(r))
	return repo.Name, func() { _ = deleteRepo(userContext, repo.Name) }, nil
}

// HookForApp adds the push webhook for a repository from AddForApp and says how that went
func HookForApp(ctx context.Context, a *appctx.App, r *http.Request, username, userContext, name string) string {
	repo, ok := getRepo(userContext, name)
	if !ok {
		return ""
	}
	return hookNote(ctx, a, r, username, userContext, repo, false)
}
