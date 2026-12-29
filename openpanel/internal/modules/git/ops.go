package git

import (
	"context"
	"encoding/base64"
	"errors"
	"os/exec"
	"path"
	"strconv"
	"strings"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/paths"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
)

const (
	fetchTimeout   = 5 * time.Minute
	deployTimeout  = 5 * time.Minute
	actionsTimeout = 10 * time.Minute
)

const sshKeyFile = ".ssh/id_ed25519"

// PublicKey returns the account's deploy key, generating it on first use
func PublicKey(ctx context.Context, userContext string) (string, error) {
	if err := ensureAccountRoot(userContext); err != nil {
		return "", err
	}
	root, err := openAccountStore(userContext)
	if err != nil {
		return "", err
	}
	defer root.Close()
	if data, err := root.ReadFile(sshKeyFile + ".pub"); err == nil {
		return strings.TrimSpace(string(data)), nil
	}
	if err := root.MkdirAll(".ssh", 0o700); err != nil {
		return "", err
	}
	dir, done, err := pinGitRoot(userContext)
	if err != nil {
		return "", err
	}
	cmd := exec.CommandContext(ctx, "ssh-keygen", "-q", "-t", "ed25519", "-N", "", "-C", "openpanel-"+userContext, "-f", dir+"/"+sshKeyFile)
	out, err := cmd.CombinedOutput()
	done()
	if err != nil {
		return "", errors.New(strings.TrimSpace(string(out)))
	}
	data, err := root.ReadFile(sshKeyFile + ".pub")
	if err != nil {
		return "", err
	}
	return strings.TrimSpace(string(data)), nil
}

// remoteEnv carries the remote's credentials without putting them in argv or the repo config, and pins git to the address pinRemote checked so DNS can't swap it
func remoteEnv(ctx context.Context, userContext string, r Repo) ([]string, error) {
	host, port, ip, err := pinRemote(ctx, r.RemoteURL)
	if err != nil {
		return nil, err
	}
	if isSSHURL(r.RemoteURL) {
		// HostName makes ssh connect to the checked address while known_hosts still uses the name
		return []string{"GIT_SSH_COMMAND=ssh -i " + rootRef + "/" + sshKeyFile +
			" -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=accept-new -o UserKnownHostsFile=" +
			rootRef + "/.ssh/known_hosts -o HostName=" + ip}, nil
	}
	if strings.Contains(ip, ":") {
		ip = "[" + ip + "]"
	}
	kv := []string{"http.followRedirects", "false", "http.curloptResolve", host + ":" + port + ":" + ip}
	user, pass := r.RemoteUser, r.RemotePass
	if r.RemoteRepo != "" {
		acct, ok := getAccount(userContext, r.AccountID)
		if !ok {
			return nil, errAccountGone
		}
		// the token only ever goes to the host the panel built the URL for
		if !strings.HasPrefix(r.RemoteURL, githubCloneBase) {
			return nil, errors.New("this repository's address does not match its connected account")
		}
		user, pass = "x-access-token", acct.Token
	}
	if user != "" || pass != "" {
		auth := base64.StdEncoding.EncodeToString([]byte(user + ":" + pass))
		kv = append(kv, "http.extraHeader", "Authorization: Basic "+auth)
	}
	env := []string{"GIT_CONFIG_COUNT=" + strconv.Itoa(len(kv)/2)}
	for i := 0; i < len(kv); i += 2 {
		n := strconv.Itoa(i / 2)
		env = append(env, "GIT_CONFIG_KEY_"+n+"="+kv[i], "GIT_CONFIG_VALUE_"+n+"="+kv[i+1])
	}
	return env, nil
}

// initRepo creates the bare repo on disk, cloning it for remotes, and fills in the branch when it was left empty
func initRepo(ctx context.Context, userContext string, r *Repo) error {
	if err := ensureAccountRoot(userContext); err != nil {
		return err
	}
	dir := repoDir(r.Name)
	root, err := openAccountStore(userContext)
	if err != nil {
		return err
	}
	_, statErr := root.Lstat(r.Name + ".git")
	root.Close()
	if statErr == nil {
		return errors.New("a repository with this name already exists")
	}

	if r.Source == SourceLocal {
		// init -b needs git 2.28+, symbolic-ref names the branch on any version
		if _, err := runGit(ctx, userContext, nil, "init", "--bare", "-q", dir); err != nil {
			removeInRoot(userContext, r.Name+".git")
			return err
		}
		if _, err := runGit(ctx, userContext, nil, "-C", dir, "symbolic-ref", "HEAD", "refs/heads/"+r.Branch); err != nil {
			removeInRoot(userContext, r.Name+".git")
			return err
		}
		if _, err := runGit(ctx, userContext, nil, "-C", dir, "config", "http.receivepack", "true"); err != nil {
			removeInRoot(userContext, r.Name+".git")
			return err
		}
		return nil
	}

	if isSSHURL(r.RemoteURL) {
		if _, err := PublicKey(ctx, userContext); err != nil {
			return err
		}
	}
	cctx, cancel := context.WithTimeout(ctx, fetchTimeout)
	defer cancel()
	env, err := remoteEnv(cctx, userContext, *r)
	if err != nil {
		return err
	}
	wctx, stop := watchStorage(cctx, userContext, gitStorageLimit)
	_, err = runGit(wctx, userContext, env, "clone", "--bare", "-q", "--", r.RemoteURL, dir)
	if stop() {
		err = errGitStorageFull
	}
	if err != nil {
		removeInRoot(userContext, r.Name+".git")
		return err
	}
	if gitRoomLeft(userContext) == 0 {
		removeInRoot(userContext, r.Name+".git")
		return errGitStorageFull
	}
	// bare clones have no fetch refspec, add one so pulls update every branch
	if _, err := runGit(ctx, userContext, nil, "-C", dir, "config", "remote.origin.fetch", "+refs/heads/*:refs/heads/*"); err != nil {
		removeInRoot(userContext, r.Name+".git")
		return err
	}
	if r.Branch == "" {
		head, err := runGit(ctx, userContext, nil, "-C", dir, "symbolic-ref", "--short", "HEAD")
		if err != nil || head == "" {
			head = "main"
		}
		r.Branch = head
	}
	if _, ok := branchCommit(ctx, userContext, r.Name, r.Branch); !ok {
		removeInRoot(userContext, r.Name+".git")
		return errors.New("branch " + r.Branch + " was not found in the remote repository")
	}
	return nil
}

// fetchRepo pulls every branch from the remote
func fetchRepo(ctx context.Context, userContext string, r Repo) (string, error) {
	if r.Source != SourceRemote {
		return "", errors.New("only remote repositories can be pulled")
	}
	if gitRoomLeft(userContext) == 0 {
		return "", errGitStorageFull
	}
	cctx, cancel := context.WithTimeout(ctx, fetchTimeout)
	defer cancel()
	env, err := remoteEnv(cctx, userContext, r)
	if err != nil {
		return "", err
	}
	// a fetch that ends a little over the limit is kept, like before, only one that keeps growing is stopped
	wctx, stop := watchStorage(cctx, userContext, 2*gitStorageLimit)
	out, err := runGit(wctx, userContext, env, "-C", repoDir(r.Name), "fetch", "--prune", "origin")
	if stop() {
		dropPartialPacks(userContext, r.Name)
		return out, errGitStorageFull
	}
	return out, err
}

// branchCommit returns the branch tip, false when the branch doesn't exist yet (e.g. nothing pushed)
func branchCommit(ctx context.Context, userContext, name, branch string) (string, bool) {
	out, err := runGit(ctx, userContext, nil, "-C", repoDir(name), "rev-parse", "--verify", "-q", "refs/heads/"+branch+"^{commit}")
	if err != nil || out == "" {
		return "", false
	}
	return out, true
}

// chownTree is swapped out in tests, deployed files must belong to the account's uid or its containers can't touch them
var chownTree = func(userContext string, root paths.Root, rel string) error {
	uid, err := podmanmanager.GetUID(userContext)
	if err != nil {
		return err
	}
	return paths.ChownTree(root, rel, uid)
}

// runActions is swapped out in tests, it runs the post-deploy commands inside the chosen container
var runActions = func(ctx context.Context, userContext, container, workdir, script string) (string, error) {
	argv := podmanmanager.PodmanArgv(userContext, "exec", container, "sh", "-c", `cd "$1" 2>/dev/null; `+script, "sh", workdir)
	out, err := podmanmanager.Command(ctx, userContext, argv).CombinedOutput()
	return string(out), err
}

// deployRepo checks the branch out into the target dir, then runs the extra deploy actions
func deployRepo(ctx context.Context, userContext string, r Repo) (commit, output string, err error) {
	commit, ok := branchCommit(ctx, userContext, r.Name, r.Branch)
	if !ok {
		return "", "", errors.New("branch " + r.Branch + " has no commits yet, push to it first")
	}
	root, err := paths.OpenUserRoot("HOME", userContext)
	if err != nil {
		return "", "", err
	}
	defer root.Close()
	target, err := root.Rel(strings.TrimPrefix(strings.TrimPrefix(r.TargetDir, htmlRoot), "/"), false)
	if err != nil {
		return "", "", err
	}
	if err := root.MkdirAll(target, 0o755); err != nil {
		return "", "", err
	}

	cctx, cancel := context.WithTimeout(ctx, deployTimeout)
	defer cancel()
	if err := checkTree(cctx, userContext, r.Name, r.Branch); err != nil {
		return "", "", err
	}
	dir := repoDir(r.Name)
	// git checks out into a root-only staging tree, the target is writable by the account so only os.Root ever writes there
	stage := stageDir(r.Name)
	if err := mkdirInRoot(userContext, r.Name+".deploy"); err != nil {
		return "", "", err
	}
	before := trackedFiles(cctx, userContext, dir, stage)
	// -C and not --git-dir: git tests that path with access(), which can't pass our /proc handle while the container has file caps
	out, err := runGit(cctx, userContext, nil, "-C", dir, "--work-tree="+stage, "checkout", "-f", "-q", r.Branch)
	if err != nil {
		return "", out, err
	}
	after := trackedFiles(cctx, userContext, dir, stage)
	for name := range before {
		if after[name] {
			continue
		}
		// files dropped by the new commit go from the target too, like checkout -f used to do
		if rel, relErr := root.Rel(path.Join(target, name), true); relErr == nil {
			_ = root.Remove(rel)
		}
	}
	// the copy reads the stage by path, so walk it through the pinned dir too
	gitDir, done, err := pinGitRoot(userContext)
	if err != nil {
		return "", out, err
	}
	err = paths.CopyDirInto(root.Root, target, gitDir+"/"+r.Name+".deploy")
	done()
	if err != nil {
		return "", out, err
	}
	if err := chownTree(userContext, root.Root, target); err != nil {
		return commit, out, errors.New("files deployed but setting their owner failed: " + err.Error())
	}

	if strings.TrimSpace(r.Actions) != "" && r.ActionsContainer != "" {
		actx, acancel := context.WithTimeout(ctx, actionsTimeout)
		defer acancel()
		script := strings.ReplaceAll(strings.TrimSpace(r.Actions), "\r\n", "\n")
		actionsOut, actionsErr := runActions(actx, userContext, r.ActionsContainer, r.TargetDir, script)
		out = strings.TrimSpace(out + "\n" + actionsOut)
		if actionsErr != nil {
			return commit, out, errors.New("files deployed but deploy actions failed: " + actionsErr.Error())
		}
	}
	return commit, out, nil
}

// deployAndRecord deploys under the repo lock and stores the outcome on the repo
func deployAndRecord(ctx context.Context, userContext string, r Repo) error {
	unlock := lockRepo(userContext, r.Name)
	commit, out, err := deployRepo(ctx, userContext, r)
	unlock()
	_ = saveRepoFields(userContext, r.Name, func(x *Repo) {
		x.LastDeploy = nowStr()
		x.LastOutput = truncateOutput(redact(out))
		if commit != "" {
			x.LastDeployed = commit
		}
		x.LastError = ""
		if err != nil {
			x.LastError = err.Error()
		}
	})
	return err
}

// fetchAndRecord fetches under the repo lock and stores the outcome on the repo
func fetchAndRecord(ctx context.Context, userContext string, r Repo) error {
	unlock := lockRepo(userContext, r.Name)
	out, err := fetchRepo(ctx, userContext, r)
	unlock()
	_ = saveRepoFields(userContext, r.Name, func(x *Repo) {
		x.LastPull = nowStr()
		x.LastError = ""
		if err != nil {
			x.LastError = err.Error()
			x.LastOutput = truncateOutput(redact(out))
		}
	})
	return err
}

// pullAndRecord fetches, then deploys too when the repo is on automatic
func pullAndRecord(ctx context.Context, userContext string, r Repo) error {
	if err := fetchAndRecord(ctx, userContext, r); err != nil {
		return err
	}
	if r.DeployMode == DeployAutomatic {
		return deployAndRecord(ctx, userContext, r)
	}
	return nil
}

// Commit is one line of the commit log
type Commit struct {
	Hash    string
	Short   string
	Author  string
	Email   string
	Date    string
	ISO     string
	Subject string
}

func commitLog(ctx context.Context, userContext string, r Repo, limit int) ([]Commit, error) {
	if _, ok := branchCommit(ctx, userContext, r.Name, r.Branch); !ok {
		return nil, nil
	}
	out, err := runGit(ctx, userContext, nil, "-C", repoDir(r.Name), "log", "-n", strconv.Itoa(limit),
		"--format=%H%x1f%h%x1f%an%x1f%ae%x1f%ad%x1f%aI%x1f%s", "--date=format:%Y-%m-%d %H:%M", "refs/heads/"+r.Branch, "--")
	if err != nil {
		return nil, err
	}
	var commits []Commit
	for _, line := range strings.Split(out, "\n") {
		f := strings.Split(line, "\x1f")
		if len(f) != 7 {
			continue
		}
		commits = append(commits, Commit{Hash: f[0], Short: f[1], Author: f[2], Email: f[3], Date: f[4], ISO: f[5], Subject: f[6]})
	}
	return commits, nil
}

// newCommitCount is how many commits after has that before didn't, "?" if git can't tell
func newCommitCount(ctx context.Context, userContext, name, before, after string) string {
	rng := after
	if before != "" {
		rng = before + ".." + after
	}
	out, err := runGit(ctx, userContext, nil, "-C", repoDir(name), "rev-list", "--count", rng)
	if err != nil {
		return "?"
	}
	return out
}

func listBranches(ctx context.Context, userContext, name string) []string {
	out, err := runGit(ctx, userContext, nil, "-C", repoDir(name), "for-each-ref", "--format=%(refname:short)", "refs/heads")
	if err != nil || out == "" {
		return nil
	}
	return strings.Split(out, "\n")
}

// latestCommit is the branch tip for the list view
func latestCommit(ctx context.Context, userContext string, r Repo) (Commit, bool) {
	commits, err := commitLog(ctx, userContext, r, 1)
	if err != nil || len(commits) == 0 {
		return Commit{}, false
	}
	return commits[0], true
}

func removeRepo(userContext, name string) error {
	if !isValidRepoName(name) {
		return errors.New("invalid repository name")
	}
	root, err := openAccountStore(userContext)
	if err != nil {
		return err
	}
	defer root.Close()
	_ = root.RemoveAll(name + ".deploy")
	return root.RemoveAll(name + ".git")
}

// trackedFiles lists what the deploy index currently holds
func trackedFiles(ctx context.Context, userContext, gitDir, workTree string) map[string]bool {
	files := map[string]bool{}
	out, err := runGit(ctx, userContext, nil, "-C", gitDir, "--work-tree="+workTree, "ls-files", "-z")
	if err != nil {
		return files
	}
	for _, name := range strings.Split(out, "\x00") {
		if name != "" {
			files[name] = true
		}
	}
	return files
}

// removeInRoot drops a half-made repo through the pinned git dir
func removeInRoot(userContext, rel string) {
	if root, err := openAccountStore(userContext); err == nil {
		_ = root.RemoveAll(rel)
		root.Close()
	}
}

func mkdirInRoot(userContext, rel string) error {
	root, err := openAccountStore(userContext)
	if err != nil {
		return err
	}
	defer root.Close()
	return root.MkdirAll(rel, 0o700)
}
