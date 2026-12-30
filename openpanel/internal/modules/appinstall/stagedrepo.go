package appinstall

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"io/fs"
	"math/rand/v2"
	"os"
	"path"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/go-git/go-billy/v5"
	gogit "github.com/go-git/go-git/v5"
	"github.com/go-git/go-git/v5/plumbing/cache"
	"github.com/go-git/go-git/v5/storage/filesystem"

	"gist.github.com/stefanpejcic/openpanel/internal/core/fsagent"
	"gist.github.com/stefanpejcic/openpanel/internal/core/paths"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/git"
)

// A repository URL is cloned once, into the account's own volume as the account, so it counts in its usage. The install then moves that copy into the app's folder.
const (
	stagePrefix  = ".op-git-"
	stageMaxAge  = time.Hour
	stageTimeout = 30 * time.Second
)

var stageLocks sync.Map

func lockStage(userContext string) func() {
	v, _ := stageLocks.LoadOrStore(userContext, &sync.Mutex{})
	mu := v.(*sync.Mutex)
	mu.Lock()
	return mu.Unlock
}

func stageName(gitURL string) string {
	sum := sha256.Sum256([]byte(gitURL))
	return stagePrefix + hex.EncodeToString(sum[:8])
}

// chownStage is swapped out in tests, the agent already creates files as the account
var chownStage = func(userContext string, root paths.Root, name string) error {
	if fsagent.Enabled() {
		return nil
	}
	uid, err := podmanmanager.GetUID(userContext)
	if err != nil {
		return err
	}
	return paths.ChownTree(root, name, uid)
}

// checkGitHost is swapped out in tests, which clone from a local folder
var checkGitHost = resolvePublicGitHost

func stageFresh(root paths.Root, name string) bool {
	info, err := root.Lstat(name)
	return err == nil && info.IsDir() && time.Since(info.ModTime()) < stageMaxAge
}

// sweepStages removes the copies nobody installed, all but keep
func sweepStages(root paths.Root, keep string) {
	entries, _ := fs.ReadDir(root.FS(), ".")
	for _, e := range entries {
		if strings.HasPrefix(e.Name(), stagePrefix) && e.Name() != keep {
			_ = root.RemoveAll(e.Name())
		}
	}
}

// withStagedRepo runs fn on a copy of the repository's newest commit, cloning it unless a recent copy is there
func withStagedRepo(ctx context.Context, userContext, gitURL string, fn func(stagedRepo) error) error {
	if err := checkGitHost(gitURL); err != nil {
		return err
	}
	defer lockStage(userContext)()
	root, err := paths.OpenUserRoot("HOME", userContext)
	if err != nil {
		return err
	}
	defer root.Close()

	name := stageName(gitURL)
	if stageFresh(root, name) {
		sweepStages(root, name)
		return fn(stagedRepo{root, name})
	}
	sweepStages(root, "")
	part := name + ".part"
	if err := cloneInto(ctx, root, part, gitURL); err == nil {
		err = chownStage(userContext, root, part)
		if err == nil {
			err = root.Rename(part, name)
		}
		if err != nil {
			_ = root.RemoveAll(part)
			return err
		}
	} else {
		_ = root.RemoveAll(part)
		return err
	}
	time.AfterFunc(stageMaxAge+time.Minute, func() { dropOldStage(userContext, name) })
	return fn(stagedRepo{root, name})
}

func dropOldStage(userContext, name string) {
	defer lockStage(userContext)()
	root, err := paths.OpenUserRoot("HOME", userContext)
	if err != nil {
		return
	}
	defer root.Close()
	if !stageFresh(root, name) {
		_ = root.RemoveAll(name)
	}
}

func cloneInto(ctx context.Context, root paths.Root, dir, gitURL string) error {
	if err := root.Mkdir(dir, 0o755); err != nil {
		return err
	}
	ctx, cancel := context.WithTimeout(ctx, stageTimeout)
	defer cancel()
	tree := rootFS{root, dir}
	_, err := gogit.CloneContext(ctx, filesystem.NewStorage(rootFS{root, path.Join(dir, gogit.GitDirName)}, cache.NewObjectLRUDefault()), tree,
		&gogit.CloneOptions{URL: gitURL, Depth: 1, SingleBranch: true})
	return err
}

// useStagedRepo moves the copy the form's check left into the app's folder, false when there is none and the container has to fetch everything. Names already in the folder stay, the start command resets them to the commit.
func useStagedRepo(userContext, gitURL, installPath string) bool {
	defer lockStage(userContext)()
	root, err := paths.OpenUserRoot("HOME", userContext)
	if err != nil {
		return false
	}
	defer root.Close()
	name := stageName(gitURL)
	if !stageFresh(root, name) {
		return false
	}
	defer root.RemoveAll(name)
	target, err := root.Rel(strings.Trim(strings.TrimPrefix(installPath, "/var/www/html"), "/"), false)
	if err != nil {
		return false
	}
	if _, err := root.Lstat(path.Join(target, ".git")); !errors.Is(err, fs.ErrNotExist) {
		return false
	}
	_, statErr := root.Lstat(target)
	if root.MkdirAll(target, 0o755) != nil {
		return false
	}
	if errors.Is(statErr, fs.ErrNotExist) && chownStage(userContext, root, target) != nil {
		return false
	}
	entries, err := fs.ReadDir(root.FS(), name)
	if err != nil {
		return false
	}
	for _, e := range entries {
		to := path.Join(target, e.Name())
		if e.Name() == ".git" {
			continue
		}
		if _, err := root.Lstat(to); errors.Is(err, fs.ErrNotExist) {
			_ = root.Rename(path.Join(name, e.Name()), to)
		}
	}
	// last, without it the container just fetches the repository like it does for any folder
	return root.Rename(path.Join(name, ".git"), path.Join(target, ".git")) == nil
}

// stagedRepo is repoFiles for a copy in the account's volume
type stagedRepo struct {
	root paths.Root
	dir  string
}

func (s stagedRepo) List(_ context.Context, dir string) ([]git.RepoEntry, error) {
	entries, err := fs.ReadDir(s.root.FS(), path.Join(s.dir, dir))
	if err != nil {
		return nil, err
	}
	var out []git.RepoEntry
	for _, e := range entries {
		entry := git.RepoEntry{Name: e.Name(), Type: "file"}
		if e.IsDir() {
			entry.Type = "dir"
		} else if info, err := e.Info(); err == nil {
			entry.Size = info.Size()
		}
		out = append(out, entry)
	}
	return out, nil
}

func (s stagedRepo) isFile(name string) bool {
	info, err := s.root.Stat(path.Join(s.dir, path.Clean("/"+name)))
	return err == nil && info.Mode().IsRegular()
}

func (s stagedRepo) Read(_ context.Context, name string) ([]byte, error) {
	if !s.isFile(name) {
		return nil, nil
	}
	f, err := s.root.Open(path.Join(s.dir, name))
	if err != nil {
		return nil, err
	}
	defer f.Close()
	return io.ReadAll(io.LimitReader(f, maxDetectFile))
}

// rootFS lets go-git write through the account's root, a symlink in a repository can't lead it out of the volume
type rootFS struct {
	root paths.Root
	dir  string
}

type rootFile struct {
	*os.File
	name string
}

func (f rootFile) Name() string { return f.name }
func (rootFile) Lock() error    { return nil }
func (rootFile) Unlock() error  { return nil }

func (r rootFS) at(name string) string { return path.Join(r.dir, path.Clean("/"+name)) }

func (r rootFS) Create(name string) (billy.File, error) {
	return r.OpenFile(name, os.O_RDWR|os.O_CREATE|os.O_TRUNC, 0o666)
}

func (r rootFS) Open(name string) (billy.File, error) { return r.OpenFile(name, os.O_RDONLY, 0) }

func (r rootFS) OpenFile(name string, flag int, perm fs.FileMode) (billy.File, error) {
	if flag&os.O_CREATE != 0 {
		if err := r.root.MkdirAll(path.Dir(r.at(name)), 0o755); err != nil {
			return nil, err
		}
	}
	f, err := r.root.OpenFile(r.at(name), flag, perm.Perm())
	if err != nil {
		return nil, err
	}
	return rootFile{f, name}, nil
}

func (r rootFS) TempFile(dir, prefix string) (billy.File, error) {
	for range 10 {
		f, err := r.OpenFile(path.Join(dir, prefix+strconv.FormatUint(rand.Uint64(), 36)), os.O_RDWR|os.O_CREATE|os.O_EXCL, 0o600)
		if !errors.Is(err, fs.ErrExist) {
			return f, err
		}
	}
	return nil, fs.ErrExist
}

func (r rootFS) Rename(from, to string) error {
	if err := r.root.MkdirAll(path.Dir(r.at(to)), 0o755); err != nil {
		return err
	}
	return r.root.Rename(r.at(from), r.at(to))
}

func (r rootFS) ReadDir(name string) ([]fs.FileInfo, error) {
	entries, err := fs.ReadDir(r.root.FS(), r.at(name))
	if err != nil {
		return nil, err
	}
	infos := make([]fs.FileInfo, 0, len(entries))
	for _, e := range entries {
		info, err := e.Info()
		if err != nil {
			return nil, err
		}
		infos = append(infos, info)
	}
	return infos, nil
}

func (r rootFS) Symlink(target, link string) error {
	if err := r.root.MkdirAll(path.Dir(r.at(link)), 0o755); err != nil {
		return err
	}
	return r.root.Symlink(target, r.at(link))
}

func (r rootFS) Stat(name string) (fs.FileInfo, error)  { return r.root.Stat(r.at(name)) }
func (r rootFS) Lstat(name string) (fs.FileInfo, error) { return r.root.Lstat(r.at(name)) }
func (r rootFS) Readlink(name string) (string, error)   { return r.root.Readlink(r.at(name)) }
func (r rootFS) Remove(name string) error               { return r.root.Remove(r.at(name)) }
func (r rootFS) MkdirAll(name string, perm fs.FileMode) error {
	return r.root.MkdirAll(r.at(name), perm.Perm())
}
func (r rootFS) Join(elem ...string) string                   { return path.Join(elem...) }
func (r rootFS) Chroot(name string) (billy.Filesystem, error) { return rootFS{r.root, r.at(name)}, nil }
func (r rootFS) Root() string                                 { return "/" + r.dir }
