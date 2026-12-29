package filemanager

import (
	"errors"
	"io"
	"io/fs"
	"os"
	"path"
	"strings"
	"syscall"

	"gist.github.com/stefanpejcic/openpanel/internal/core/paths"
)

// errNotRegular is returned for fifos, devices and sockets, which a read would hang on or never finish
var errNotRegular = errors.New("not a regular file")

// openRegular opens rel for reading without blocking on a fifo and refuses anything that isn't a regular file
func openRegular(root interface {
	OpenFile(string, int, os.FileMode) (*os.File, error)
}, rel string) (*os.File, error) {
	f, err := root.OpenFile(rel, os.O_RDONLY|syscall.O_NONBLOCK, 0)
	if err != nil {
		return nil, err
	}
	info, err := f.Stat()
	if err != nil {
		f.Close()
		return nil, err
	}
	if !info.Mode().IsRegular() {
		f.Close()
		return nil, errNotRegular
	}
	return f, nil
}

// copyFile copies file contents and permission bits inside root, failing if dst already exists
func copyFile(root paths.Root, src, dst string) error {
	in, err := openRegular(root, src)
	if err != nil {
		return err
	}
	defer in.Close()

	info, err := in.Stat()
	if err != nil {
		return err
	}

	// O_EXCL, dst can resolve back to src when copying into the same folder
	out, err := root.OpenFile(dst, os.O_WRONLY|os.O_CREATE|os.O_EXCL, info.Mode().Perm())
	if err != nil {
		return err
	}
	defer out.Close()

	if _, err := io.Copy(out, in); err != nil {
		return err
	}
	return nil
}

// copyTree recursively copies a directory inside root, failing if dst already exists.
func copyTree(root paths.Root, src, dst string) error {
	if _, err := root.Lstat(dst); err == nil {
		return os.ErrExist
	}

	// the walk would find what it just copied and go on until the path is too long
	if insideOf(src, dst) {
		return errCopyIntoItself
	}

	return fs.WalkDir(root.FS(), src, func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		target := path.Join(dst, relTo(src, p))

		switch {
		case d.IsDir():
			info, err := d.Info()
			if err != nil {
				return err
			}
			return root.MkdirAll(target, info.Mode().Perm())
		case d.Type()&fs.ModeSymlink != 0:
			linkTarget, err := root.Readlink(p)
			if err != nil {
				return err
			}
			return root.Symlink(linkTarget, target)
		case d.Type().IsRegular():
			return copyFile(root, p, target)
		}
		return nil
	})
}

var errCopyIntoItself = errors.New("a folder can't be copied into itself")

func insideOf(dir, p string) bool {
	return dir == "." || p == dir || strings.HasPrefix(p, dir+"/")
}

var errFolderNameSlash = errors.New("folder name can't contain a slash")

// mkdirNew makes one new folder, unlike MkdirAll it fails if it already exists and won't build a/b/c from one name
func mkdirNew(root paths.Root, rel, name string) error {
	if strings.ContainsAny(name, `/\`) {
		return errFolderNameSlash
	}
	return root.Mkdir(rel, 0o755)
}

// renameNoReplace is root.Rename but won't replace an existing dst
func renameNoReplace(root paths.Root, src, dst string) error {
	if src != dst {
		if _, err := root.Lstat(dst); err == nil {
			return os.ErrExist
		}
	}
	return root.Rename(src, dst)
}

// relTo is p relative to base for slash paths that came out of fs.WalkDir(base)
func relTo(base, p string) string {
	if p == base {
		return "."
	}
	if base == "." {
		return p
	}
	return strings.TrimPrefix(p, base+"/")
}
