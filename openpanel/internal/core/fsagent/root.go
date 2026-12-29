package fsagent

import (
	"io/fs"
	"os"
	"path"
	"strings"
	"syscall"
	"time"
)

// Root is an *os.Root on a dir in an account's home, every op goes through the account's agent
type Root struct {
	c   *Client
	dir string
}

// OpenRoot opens dir through its account's agent or the system agent, nil when neither serves it
func OpenRoot(dir string) (*Root, error) {
	dir = path.Clean(dir)
	c := ForAny(dir)
	if c == nil {
		return nil, nil
	}
	fi, err := c.Stat(dir)
	if err != nil {
		return nil, err
	}
	if !fi.IsDir() {
		return nil, &fs.PathError{Op: "openroot", Path: dir, Err: syscall.ENOTDIR}
	}
	return &Root{c: c, dir: dir}, nil
}

// RootOn is a root on dir served by c, nothing is checked until the first op
func RootOn(c *Client, dir string) *Root { return &Root{c: c, dir: path.Clean(dir)} }

// Client is the agent this root talks to
func (r *Root) Client() *Client { return r.c }

// Path is the full path of name, refusing what an os.Root refuses before the agent sees it
func (r *Root) Path(name string) (string, error) {
	if name == "" || strings.HasPrefix(name, "/") {
		return "", syscall.EINVAL
	}
	for _, c := range strings.Split(name, "/") {
		if c == ".." {
			return "", syscall.EACCES
		}
	}
	return path.Join(r.dir, name), nil
}

func (r *Root) full(op, name string) (string, error) {
	p, err := r.Path(name)
	if err != nil {
		return "", &fs.PathError{Op: op, Path: name, Err: err}
	}
	return p, nil
}

func (r *Root) Name() string { return r.dir }
func (r *Root) Close() error { return nil }

func (r *Root) OpenRoot(name string) (*Root, error) {
	p, err := r.full("openroot", name)
	if err != nil {
		return nil, err
	}
	fi, err := r.c.Stat(p)
	if err != nil {
		return nil, err
	}
	if !fi.IsDir() {
		return nil, &fs.PathError{Op: "openroot", Path: name, Err: syscall.ENOTDIR}
	}
	return &Root{c: r.c, dir: p}, nil
}

func (r *Root) Open(name string) (*os.File, error) { return r.OpenFile(name, os.O_RDONLY, 0) }
func (r *Root) Create(name string) (*os.File, error) {
	return r.OpenFile(name, os.O_RDWR|os.O_CREATE|os.O_TRUNC, 0o666)
}
func (r *Root) OpenFile(name string, flag int, perm os.FileMode) (*os.File, error) {
	p, err := r.full("open", name)
	if err != nil {
		return nil, err
	}
	return r.c.OpenFile(p, flag, perm)
}
func (r *Root) ReadFile(name string) ([]byte, error) {
	p, err := r.full("open", name)
	if err != nil {
		return nil, err
	}
	return r.c.ReadFile(p)
}
func (r *Root) WriteFile(name string, data []byte, perm os.FileMode) error {
	p, err := r.full("open", name)
	if err != nil {
		return err
	}
	return r.c.WriteFile(p, data, perm)
}

func (r *Root) one(op, name string, fn func(string) error) error {
	p, err := r.full(op, name)
	if err != nil {
		return err
	}
	return fn(p)
}

func (r *Root) two(op, a, b string, fn func(string, string) error) error {
	pa, err := r.full(op, a)
	if err != nil {
		return err
	}
	pb, err := r.full(op, b)
	if err != nil {
		return err
	}
	return fn(pa, pb)
}

func (r *Root) Stat(name string) (fs.FileInfo, error) {
	p, err := r.full("stat", name)
	if err != nil {
		return nil, err
	}
	return r.c.Stat(p)
}
func (r *Root) Lstat(name string) (fs.FileInfo, error) {
	p, err := r.full("lstat", name)
	if err != nil {
		return nil, err
	}
	return r.c.Lstat(p)
}
func (r *Root) ReadDir(name string) ([]fs.DirEntry, error) {
	p, err := r.full("readdir", name)
	if err != nil {
		return nil, err
	}
	return r.c.ReadDir(p)
}
func (r *Root) HasDir(name string) (bool, error) {
	p, err := r.full("hasdir", name)
	if err != nil {
		return false, err
	}
	return r.c.HasDir(p)
}
func (r *Root) Readlink(name string) (string, error) {
	p, err := r.full("readlink", name)
	if err != nil {
		return "", err
	}
	return r.c.Readlink(p)
}
func (r *Root) Mkdir(name string, perm os.FileMode) error {
	return r.one("mkdir", name, func(p string) error { return r.c.Mkdir(p, perm) })
}
func (r *Root) MkdirAll(name string, perm os.FileMode) error {
	return r.one("mkdir", name, func(p string) error { return r.c.MkdirAll(p, perm) })
}
func (r *Root) Remove(name string) error    { return r.one("remove", name, r.c.Remove) }
func (r *Root) RemoveAll(name string) error { return r.one("removeall", name, r.c.RemoveAll) }
func (r *Root) Rename(oldname, newname string) error {
	return r.two("rename", oldname, newname, r.c.Rename)
}
func (r *Root) Link(oldname, newname string) error {
	return r.two("link", oldname, newname, r.c.Link)
}

// Symlink keeps the target as written, the agent's root decides later whether following it stays inside
func (r *Root) Symlink(oldname, newname string) error {
	return r.one("symlink", newname, func(p string) error { return r.c.Symlink(oldname, p) })
}
func (r *Root) Chmod(name string, mode os.FileMode) error {
	return r.one("chmod", name, func(p string) error { return r.c.Chmod(p, mode) })
}
func (r *Root) Chown(name string, uid, gid int) error {
	return r.one("chown", name, func(p string) error { return r.c.Chown(p, uid, gid) })
}
func (r *Root) Lchown(name string, uid, gid int) error {
	return r.one("lchown", name, func(p string) error { return r.c.Lchown(p, uid, gid) })
}

// Chtimes sets both times to mtime, the agent takes one
func (r *Root) Chtimes(name string, _, mtime time.Time) error {
	return r.one("chtimes", name, func(p string) error { return r.c.Chtimes(p, mtime) })
}

func (r *Root) FS() fs.FS { return rootFS{r} }

// rootFS is the fs.FS of an agent root, like os.Root.FS
type rootFS struct{ r *Root }

func (f rootFS) Open(name string) (fs.File, error) {
	if !fs.ValidPath(name) {
		return nil, &fs.PathError{Op: "open", Path: name, Err: fs.ErrInvalid}
	}
	return f.r.Open(name)
}
func (f rootFS) ReadDir(name string) ([]fs.DirEntry, error) {
	if !fs.ValidPath(name) {
		return nil, &fs.PathError{Op: "readdir", Path: name, Err: fs.ErrInvalid}
	}
	return f.r.ReadDir(name)
}
func (f rootFS) Stat(name string) (fs.FileInfo, error) {
	if !fs.ValidPath(name) {
		return nil, &fs.PathError{Op: "stat", Path: name, Err: fs.ErrInvalid}
	}
	return f.r.Stat(name)
}
func (f rootFS) ReadFile(name string) ([]byte, error) {
	if !fs.ValidPath(name) {
		return nil, &fs.PathError{Op: "readfile", Path: name, Err: fs.ErrInvalid}
	}
	return f.r.ReadFile(name)
}

// RenameTo moves oldname to newname in dst, both through the agent when it serves both roots: a renameat by the panel on
// the agent's dir fds is checked against the panel's own uid and refused
func (r *Root) RenameTo(oldname string, dst *Root, newname string) (bool, error) {
	if dst == nil || dst.c != r.c {
		return false, nil
	}
	op, err := r.full("rename", oldname)
	if err != nil {
		return true, err
	}
	np, err := dst.full("rename", newname)
	if err != nil {
		return true, err
	}
	return true, r.c.Rename(op, np)
}
