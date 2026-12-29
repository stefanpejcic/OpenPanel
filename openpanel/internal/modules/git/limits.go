package git

import (
	"bufio"
	"bytes"
	"context"
	"errors"
	"io/fs"
	"strconv"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
)

// git data is written as root and so never counts against the account's disk quota, these caps bound it instead
var (
	gitStorageLimit int64 = 2048 << 20
	gitMaxRepos           = 50
	gitMaxAccounts        = 10
)

var errGitStorageFull = errors.New("the git storage limit for this account is reached")

// loadGitLimits reads git_max_storage_mb, git_max_repos and git_max_accounts from the panel config, 0 means no limit
func loadGitLimits(a *appctx.App) {
	if mb, err := strconv.ParseInt(a.Config.Get("git_max_storage_mb", "2048"), 10, 64); err == nil && mb >= 0 {
		gitStorageLimit = mb << 20
	}
	if n, err := strconv.Atoi(a.Config.Get("git_max_repos", "50")); err == nil && n >= 0 {
		gitMaxRepos = n
	}
	if n, err := strconv.Atoi(a.Config.Get("git_max_accounts", "10")); err == nil && n >= 0 {
		gitMaxAccounts = n
	}
}

// gitUsage sums the account's git dir, WalkDir doesn't follow symlinks
func gitUsage(userContext string) int64 {
	root, err := openAccountStore(userContext)
	if err != nil {
		return 0
	}
	defer root.Close()
	var total int64
	_ = fs.WalkDir(root.FS(), ".", func(_ string, d fs.DirEntry, err error) error {
		if err != nil {
			return nil
		}
		if d.Type().IsRegular() {
			if info, err := d.Info(); err == nil {
				total += info.Size()
			}
		}
		return nil
	})
	return total
}

// gitRoomLeft is how many bytes the account can still add, -1 means unlimited
func gitRoomLeft(userContext string) int64 {
	if gitStorageLimit == 0 {
		return -1
	}
	left := gitStorageLimit - gitUsage(userContext)
	if left < 0 {
		return 0
	}
	return left
}

// gitMaxFiles is the most files one deploy may put in place, a tiny repo can name the same folder over and over and unpack to billions
var gitMaxFiles = 500000

var errTreeTooBig = errors.New("this branch has too many files or is bigger than the git storage limit, so it can't be deployed")

// checkTree adds up what a checkout of branch would write, without unpacking anything, and stops reading as soon as it's too much
func checkTree(ctx context.Context, userContext, name, branch string) error {
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	cmd, done, err := gitCommand(ctx, userContext, nil, "-C", repoDir(name), "ls-tree", "-r", "-l", "-z", "refs/heads/"+branch)
	if err != nil {
		return err
	}
	defer done()
	out, err := cmd.StdoutPipe()
	if err != nil {
		return err
	}
	if err := cmd.Start(); err != nil {
		return err
	}
	var size int64
	files, tooBig := 0, false
	sc := bufio.NewScanner(out)
	sc.Buffer(nil, 1<<20)
	sc.Split(func(data []byte, atEOF bool) (int, []byte, error) {
		if i := bytes.IndexByte(data, 0); i >= 0 {
			return i + 1, data[:i], nil
		}
		if atEOF && len(data) > 0 {
			return len(data), data, nil
		}
		return 0, nil, nil
	})
	for sc.Scan() {
		files++
		// "<mode> blob <hash> <size>\t<path>"
		if f := strings.Fields(strings.SplitN(sc.Text(), "\t", 2)[0]); len(f) == 4 {
			n, _ := strconv.ParseInt(f[3], 10, 64)
			size += n
		}
		if files > gitMaxFiles || (gitStorageLimit > 0 && size > gitStorageLimit) {
			tooBig = true
			cancel()
			break
		}
	}
	scanErr := sc.Err()
	if scanErr != nil {
		cancel()
	}
	err = cmd.Wait()
	switch {
	case tooBig:
		return errTreeTooBig
	case scanErr != nil:
		return scanErr
	}
	return err
}

// gitWatchEvery is how often a running clone or fetch is measured, a var for tests
var gitWatchEvery = 2 * time.Second

// watchStorage cancels ctx when the account's git dir grows past max while git is still downloading, stop ends it and says if that happened
func watchStorage(ctx context.Context, userContext string, max int64) (context.Context, func() bool) {
	ctx, cancel := context.WithCancel(ctx)
	if gitStorageLimit == 0 {
		return ctx, func() bool { cancel(); return false }
	}
	over, done := false, make(chan struct{})
	go func() {
		defer close(done)
		t := time.NewTicker(gitWatchEvery)
		defer t.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-t.C:
				if gitUsage(userContext) > max {
					over = true
					cancel()
					return
				}
			}
		}
	}()
	return ctx, func() bool { cancel(); <-done; return over }
}

// dropPartialPacks removes what a stopped fetch left behind, git can't clean up when it's killed
func dropPartialPacks(userContext, name string) {
	root, err := openAccountStore(userContext)
	if err != nil {
		return
	}
	defer root.Close()
	dir := name + ".git/objects/pack"
	entries, _ := fs.ReadDir(root.FS(), dir)
	for _, e := range entries {
		if strings.HasPrefix(e.Name(), "tmp_") {
			_ = root.Remove(dir + "/" + e.Name())
		}
	}
}
