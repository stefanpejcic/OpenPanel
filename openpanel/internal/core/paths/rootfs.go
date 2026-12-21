package paths

import (
	"errors"
	"io/fs"
	"os"
	"time"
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

var _ Root = (*os.Root)(nil)

// SubRoot is r.OpenRoot(name) for any Root
func SubRoot(r Root, name string) (Root, error) {
	switch v := r.(type) {
	case *os.Root:
		return v.OpenRoot(name)
	case interface{ OpenRoot(string) (Root, error) }:
		return v.OpenRoot(name)
	}
	return nil, errors.New("this root can't open a sub root")
}
