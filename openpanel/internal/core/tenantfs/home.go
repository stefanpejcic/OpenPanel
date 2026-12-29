package tenantfs

import (
	"errors"
	"gist.github.com/stefanpejcic/openpanel/internal/core/safefile"
	"io"
	"io/fs"
	"os"
	"path"
	"strings"

	"golang.org/x/sys/unix"
)

// the account owns its home, a root op following a link there could land on another account, the panel config or the host
var ErrSymlink = errors.New("path goes through a symlink in an account home")

// a fifo or device swapped in for a file we read or write as root
var ErrNotRegular = errors.New("not a regular file")

// homeSplit is true for a path directly under /home/<ctx>/ and not in a volume, rel "" is the home itself, never follow symlinks under it
func homeSplit(p string) (base, rel string, ok bool) {
	rest, found := strings.CutPrefix(path.Clean(p), homeRoot)
	if !found {
		return "", "", false
	}
	ctx, sub, _ := strings.Cut(rest, "/")
	if ctx == "" || ctx == "." || ctx == ".." {
		return "", "", false
	}
	return homeRoot + ctx, sub, true
}

// resolveHomeParent opens each component of rel's parent with O_NOFOLLOW, name "." means rel was the home itself, caller closes the fd
func resolveHomeParent(base, rel string) (parentFd int, name string, err error) {
	bfd, err := unix.Open(base, unix.O_RDONLY|unix.O_DIRECTORY|unix.O_CLOEXEC, 0)
	if err != nil {
		return -1, "", &fs.PathError{Op: "open", Path: base, Err: err}
	}
	dir, name := path.Split(rel)
	cur := bfd
	for _, comp := range strings.Split(dir, "/") {
		if comp == "" || comp == "." {
			continue
		}
		if comp == ".." {
			unix.Close(cur)
			return -1, "", &fs.PathError{Op: "open", Path: base + "/" + rel, Err: ErrEscape}
		}
		next, oerr := unix.Openat(cur, comp, unix.O_RDONLY|unix.O_DIRECTORY|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
		unix.Close(cur)
		if oerr != nil {
			return -1, "", &fs.PathError{Op: "open", Path: base + "/" + rel, Err: mapHomeErr(oerr)}
		}
		cur = next
	}
	if name == "" {
		name = "."
	}
	return cur, name, nil
}

// mapHomeErr turns errnos from a refused walk into our errors so a planted symlink reads differently from a normal failure
func mapHomeErr(err error) error {
	switch err {
	case unix.ELOOP:
		return ErrSymlink
	case unix.EXDEV:
		return ErrEscape
	}
	return err
}

// openHomeFile opens with O_NOFOLLOW on the last part and O_NONBLOCK so a fifo can't stall it
func openHomeFile(base, rel string, flag int, perm os.FileMode) (*os.File, error) {
	pfd, name, err := resolveHomeParent(base, rel)
	if err != nil {
		return nil, err
	}
	defer unix.Close(pfd)
	var mode uint32
	if flag&os.O_CREATE != 0 {
		mode = uint32(perm.Perm())
	}
	fd, err := unix.Openat(pfd, name, flag|unix.O_NOFOLLOW|unix.O_CLOEXEC|unix.O_NONBLOCK, mode)
	if err != nil {
		return nil, &fs.PathError{Op: "open", Path: base + "/" + rel, Err: mapHomeErr(err)}
	}
	return os.NewFile(uintptr(fd), base+"/"+rel), nil
}

// requireRegular refuses anything but a plain file, so a planted fifo, device or dir can't stall or be written through
func requireRegular(f *os.File) error {
	fi, err := f.Stat()
	if err != nil {
		return err
	}
	if !fi.Mode().IsRegular() {
		return &fs.PathError{Op: "open", Path: f.Name(), Err: ErrNotRegular}
	}
	return nil
}

func homeReadFile(base, rel string) ([]byte, error) {
	f, err := openHomeFile(base, rel, os.O_RDONLY, 0)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	if err := requireRegular(f); err != nil {
		return nil, err
	}
	return io.ReadAll(f)
}

func homeWriteFile(base, rel string, data []byte, perm os.FileMode) error {
	return safefile.With(func(flag int) (*os.File, error) {
		f, err := openHomeFile(base, rel, flag, perm)
		if err != nil {
			return nil, err
		}
		if err := requireRegular(f); err != nil {
			f.Close()
			return nil, err
		}
		return f, nil
	}, data)
}

// homeLstat stats the final component without following it, the same as Lstat.
func homeLstat(base, rel string) (fs.FileInfo, error) {
	pfd, name, err := resolveHomeParent(base, rel)
	if err != nil {
		return nil, err
	}
	defer unix.Close(pfd)
	// O_PATH|O_NOFOLLOW gives a handle to the entry itself even when it's a symlink, so fstat reports the link
	fd, err := unix.Openat(pfd, name, unix.O_PATH|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
	if err != nil {
		return nil, &fs.PathError{Op: "lstat", Path: base + "/" + rel, Err: mapHomeErr(err)}
	}
	f := os.NewFile(uintptr(fd), base+"/"+rel)
	defer f.Close()
	return f.Stat()
}

// homeStat is Stat but refuses a final symlink instead of following it out of the home.
func homeStat(base, rel string) (fs.FileInfo, error) {
	fi, err := homeLstat(base, rel)
	if err != nil {
		return nil, err
	}
	if fi.Mode()&fs.ModeSymlink != 0 {
		return nil, &fs.PathError{Op: "stat", Path: base + "/" + rel, Err: ErrSymlink}
	}
	return fi, nil
}

func homeReadDir(base, rel string) ([]fs.DirEntry, error) {
	f, err := openHomeFile(base, rel, os.O_RDONLY|unix.O_DIRECTORY, 0)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	return f.ReadDir(-1)
}

func homeChmod(base, rel string, mode os.FileMode) error {
	f, err := openHomeFile(base, rel, os.O_RDONLY, 0)
	if err != nil {
		return err
	}
	defer f.Close()
	return f.Chmod(mode)
}

// homeChown chowns without following a link, stricter than the volume Chown which may follow inside the volume
func homeChown(base, rel string, uid, gid int) error {
	pfd, name, err := resolveHomeParent(base, rel)
	if err != nil {
		return err
	}
	defer unix.Close(pfd)
	if err := unix.Fchownat(pfd, name, uid, gid, unix.AT_SYMLINK_NOFOLLOW); err != nil {
		return &fs.PathError{Op: "chown", Path: base + "/" + rel, Err: err}
	}
	return nil
}

func homeRemove(base, rel string) error {
	pfd, name, err := resolveHomeParent(base, rel)
	if err != nil {
		return err
	}
	defer unix.Close(pfd)
	return unlinkatAny(pfd, name, base+"/"+rel)
}

// unlinkatAny removes name under dirfd whether it's a file or a dir, matching os.Remove.
func unlinkatAny(dirfd int, name, full string) error {
	err := unix.Unlinkat(dirfd, name, 0)
	if err == unix.EISDIR || err == unix.EPERM {
		err = unix.Unlinkat(dirfd, name, unix.AT_REMOVEDIR)
	}
	if err != nil {
		return &fs.PathError{Op: "remove", Path: full, Err: err}
	}
	return nil
}

// homeRemoveAll is RemoveAll that never goes through a symlink
func homeRemoveAll(base, rel string) error {
	if rel == "" || rel == "." {
		return &fs.PathError{Op: "removeall", Path: base, Err: ErrEscape}
	}
	pfd, name, err := resolveHomeParent(base, rel)
	if err != nil {
		if os.IsNotExist(err) {
			return nil
		}
		return err
	}
	defer unix.Close(pfd)
	return removeAllAt(pfd, name, base+"/"+rel)
}

func removeAllAt(dirfd int, name, full string) error {
	err := unix.Unlinkat(dirfd, name, 0)
	if err == nil || err == unix.ENOENT {
		return nil
	}
	if err != unix.EISDIR && err != unix.EPERM {
		return &fs.PathError{Op: "remove", Path: full, Err: err}
	}
	fd, oerr := unix.Openat(dirfd, name, unix.O_RDONLY|unix.O_DIRECTORY|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
	if oerr != nil {
		if oerr == unix.ENOENT {
			return nil
		}
		// not a directory after all, retry as a plain unlink
		if oerr == unix.ENOTDIR || oerr == unix.ELOOP {
			if uerr := unix.Unlinkat(dirfd, name, 0); uerr != nil && uerr != unix.ENOENT {
				return &fs.PathError{Op: "remove", Path: full, Err: uerr}
			}
			return nil
		}
		return &fs.PathError{Op: "open", Path: full, Err: oerr}
	}
	f := os.NewFile(uintptr(fd), full)
	entries, rerr := f.ReadDir(-1)
	if rerr == nil {
		for _, e := range entries {
			if aerr := removeAllAt(int(f.Fd()), e.Name(), full+"/"+e.Name()); aerr != nil {
				f.Close()
				return aerr
			}
		}
	}
	f.Close()
	if uerr := unix.Unlinkat(dirfd, name, unix.AT_REMOVEDIR); uerr != nil && uerr != unix.ENOENT {
		return &fs.PathError{Op: "remove", Path: full, Err: uerr}
	}
	return nil
}

func homeMkdir(base, rel string, perm os.FileMode) error {
	pfd, name, err := resolveHomeParent(base, rel)
	if err != nil {
		return err
	}
	defer unix.Close(pfd)
	if err := unix.Mkdirat(pfd, name, uint32(perm.Perm())); err != nil {
		return &fs.PathError{Op: "mkdir", Path: base + "/" + rel, Err: err}
	}
	return nil
}

// homeMkdirAll is MkdirAll that refuses a symlink anywhere in the chain
func homeMkdirAll(base, rel string, perm os.FileMode) error {
	if rel == "" || rel == "." {
		return nil // the home dir already exists
	}
	bfd, err := unix.Open(base, unix.O_RDONLY|unix.O_DIRECTORY|unix.O_CLOEXEC, 0)
	if err != nil {
		return &fs.PathError{Op: "open", Path: base, Err: err}
	}
	cur := bfd
	for _, comp := range strings.Split(rel, "/") {
		if comp == "" || comp == "." {
			continue
		}
		if comp == ".." {
			unix.Close(cur)
			return &fs.PathError{Op: "mkdir", Path: base + "/" + rel, Err: ErrEscape}
		}
		if merr := unix.Mkdirat(cur, comp, uint32(perm.Perm())); merr != nil && merr != unix.EEXIST {
			unix.Close(cur)
			return &fs.PathError{Op: "mkdir", Path: base + "/" + rel, Err: merr}
		}
		next, oerr := unix.Openat(cur, comp, unix.O_RDONLY|unix.O_DIRECTORY|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
		unix.Close(cur)
		if oerr != nil {
			return &fs.PathError{Op: "mkdir", Path: base + "/" + rel, Err: mapHomeErr(oerr)}
		}
		cur = next
	}
	unix.Close(cur)
	return nil
}

func homeReadlink(base, rel string) (string, error) {
	pfd, name, err := resolveHomeParent(base, rel)
	if err != nil {
		return "", err
	}
	defer unix.Close(pfd)
	buf := make([]byte, 4096)
	n, err := unix.Readlinkat(pfd, name, buf)
	if err != nil {
		return "", &fs.PathError{Op: "readlink", Path: base + "/" + rel, Err: err}
	}
	return string(buf[:n]), nil
}

func homeSymlink(target, base, rel string) error {
	pfd, name, err := resolveHomeParent(base, rel)
	if err != nil {
		return err
	}
	defer unix.Close(pfd)
	if err := unix.Symlinkat(target, pfd, name); err != nil {
		return &fs.PathError{Op: "symlink", Path: base + "/" + rel, Err: err}
	}
	return nil
}
