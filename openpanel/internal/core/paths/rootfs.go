package paths

import (
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"syscall"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/fsagent"
)

// Root is what the panel needs of an *os.Root, an account's file agent gives the same ops when the panel has no file caps
type Root interface {
	Name() string
	Close() error
	Open(name string) (*os.File, error)
	OpenFile(name string, flag int, perm os.FileMode) (*os.File, error)
	Create(name string) (*os.File, error)
	ReadFile(name string) ([]byte, error)
	WriteFile(name string, data []byte, perm os.FileMode) error
	Stat(name string) (fs.FileInfo, error)
	Lstat(name string) (fs.FileInfo, error)
	Mkdir(name string, perm os.FileMode) error
	MkdirAll(name string, perm os.FileMode) error
	Remove(name string) error
	RemoveAll(name string) error
	Rename(oldname, newname string) error
	Link(oldname, newname string) error
	Symlink(oldname, newname string) error
	Readlink(name string) (string, error)
	Chmod(name string, mode os.FileMode) error
	Chown(name string, uid, gid int) error
	Lchown(name string, uid, gid int) error
	Chtimes(name string, atime, mtime time.Time) error
	FS() fs.FS
}

var (
	_ Root = (*os.Root)(nil)
	_ Root = (*fsagent.Root)(nil)
)

// OpenRoot is os.OpenRoot, or the account's file agent when dir is in a home and the panel has no file caps
func OpenRoot(dir string) (Root, error) {
	if fsagent.ForAny(dir) != nil {
		return agentRoot(dir)
	}
	return os.OpenRoot(dir)
}

// SubRoot is r.OpenRoot(name) for any Root
func SubRoot(r Root, name string) (Root, error) {
	switch v := r.(type) {
	case *os.Root:
		return v.OpenRoot(name)
	case *fsagent.Root:
		sub, err := v.OpenRoot(name)
		if err != nil {
			return nil, err
		}
		return sub, nil
	case interface{ OpenRoot(string) (Root, error) }:
		return v.OpenRoot(name)
	}
	return nil, errors.New("this root can't open a sub root")
}

// agentRoot keeps a failed open a nil Root, not a nil *fsagent.Root inside one
func agentRoot(dir string) (Root, error) {
	r, err := fsagent.OpenRoot(dir)
	if err != nil || r == nil {
		return nil, err
	}
	return r, nil
}

// EvalSymlinks is filepath.EvalSymlinks, a path in a home only has to exist through its agent, the agent never leaves the home anyway
func EvalSymlinks(p string) (string, error) {
	if c := fsagent.ForPath(p); c != nil {
		if _, err := c.Stat(filepath.Clean(p)); err != nil {
			return "", err
		}
		return filepath.Clean(p), nil
	}
	return filepath.EvalSymlinks(p)
}

// lstatAny is os.Lstat, through the agent for a path in a home
func lstatAny(p string) (fs.FileInfo, error) {
	if c := fsagent.ForPath(p); c != nil {
		return c.Lstat(filepath.Clean(p))
	}
	return os.Lstat(p)
}

// statAny is os.Stat, a path in a home goes through its agent
func statAny(p string) (fs.FileInfo, error) {
	if c := fsagent.ForPath(p); c != nil {
		return c.Stat(filepath.Clean(p))
	}
	return os.Stat(p)
}

// evalDir is filepath.EvalSymlinks, a dir in a home is only checked through its agent since the panel can't walk the account's dirs
func evalDir(dir string) (string, error) {
	if c := fsagent.ForPath(dir); c != nil {
		fi, err := c.Stat(filepath.Clean(dir))
		if err != nil {
			return "", err
		}
		if !fi.IsDir() {
			return "", &fs.PathError{Op: "open", Path: dir, Err: syscall.ENOTDIR}
		}
		return filepath.Clean(dir), nil
	}
	return filepath.EvalSymlinks(dir)
}
