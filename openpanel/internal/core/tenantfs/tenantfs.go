// Package tenantfs is os for paths on the host, inside an account's volume it goes through os.Root so a symlink can't lead a root operation out
package tenantfs

import (
	"archive/zip"
	"context"
	"errors"
	"io"
	"io/fs"
	"math/rand/v2"
	"os"
	"os/exec"
	"path"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"syscall"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/fsagent"
	"gist.github.com/stefanpejcic/openpanel/internal/core/paths"
	"gist.github.com/stefanpejcic/openpanel/internal/core/safefile"
)

// homeRoot is where account homes live, tests point it at a temp dir
var homeRoot = "/home/"

// SetHomeRootForTest points the account home checks at dir for other packages' tests, call the returned func to undo
func SetHomeRootForTest(dir string) func() {
	old := homeRoot
	homeRoot = strings.TrimSuffix(dir, "/") + "/"
	return func() { homeRoot = old }
}

// ErrEscape is returned when a host path climbs out of the volume it starts in
var ErrEscape = errors.New("path escapes the account volume")

// volumeDir reports whether clean is exactly a volume's data dir, /home/<ctx>/docker-data/volumes/<ctx>_<vol>/_data
func volumeDir(clean string) bool {
	parts := strings.Split(strings.TrimPrefix(clean, homeRoot), "/")
	return strings.HasPrefix(clean, homeRoot) && len(parts) == 5 && parts[0] != "" && parts[1] == "docker-data" &&
		parts[2] == "volumes" && strings.HasPrefix(parts[3], parts[0]+"_") && parts[4] == "_data"
}

// volumeOf finds the volume p is in, going by the path as written so a .. can't step back out of it unnoticed
func volumeOf(p string) (dir, rel string, ok bool, err error) {
	if !filepath.IsAbs(p) {
		return "", "", false, nil
	}
	raw := strings.Split(p, "/")
	for i := 1; i <= len(raw); i++ {
		if prefix := filepath.Clean("/" + strings.Join(raw[:i], "/")); volumeDir(prefix) {
			dir = prefix
			break
		}
	}
	clean := filepath.Clean(p)
	if dir == "" {
		// written some other way but still lands in a volume
		if rest, found := strings.CutPrefix(clean, homeRoot); found {
			parts := strings.SplitN(rest, "/", 6)
			if len(parts) >= 5 && volumeDir(homeRoot+strings.Join(parts[:5], "/")) {
				dir = homeRoot + strings.Join(parts[:5], "/")
			}
		}
	}
	if dir == "" {
		return "", "", false, nil
	}
	rel, relErr := filepath.Rel(dir, clean)
	if relErr != nil || rel == ".." || strings.HasPrefix(rel, "../") {
		return "", "", false, &fs.PathError{Op: "open", Path: p, Err: ErrEscape}
	}
	return dir, rel, true, nil
}

// hasDotDotUnderHome catches /home/alice/x/../../bob/y, cleaning first would trust bob's home as the base
func hasDotDotUnderHome(p string) bool {
	if !strings.HasPrefix(p, homeRoot) && !strings.HasPrefix(path.Clean(p), homeRoot) {
		return false
	}
	for _, c := range strings.Split(p, "/") {
		if c == ".." {
			return true
		}
	}
	return false
}

// open resolves p, root is nil when p is outside every volume
func open(p string) (paths.Root, string, error) {
	if hasDotDotUnderHome(p) {
		return nil, "", &fs.PathError{Op: "open", Path: p, Err: ErrEscape}
	}
	if c, base := fsagent.ForSystemPath(p); c != nil {
		root := fsagent.RootOn(c, base)
		rel := strings.TrimPrefix(strings.TrimPrefix(path.Clean(p), base), "/")
		if rel == "" {
			rel = "."
		}
		return root, rel, nil
	}
	if base, hrel, ok := homeSplit(p); ok && fsagent.ForPath(p) != nil {
		root, err := paths.OpenRoot(base)
		if err != nil {
			return nil, "", err
		}
		if hrel == "" {
			hrel = "."
		}
		return root, hrel, nil
	}
	dir, rel, ok, err := volumeOf(p)
	if err != nil || !ok {
		return nil, "", err
	}
	// every component under the account home is the account's, so none of them is followed as a symlink
	ctx, _, _ := strings.Cut(strings.TrimPrefix(dir, homeRoot), "/")
	root, err := paths.OpenAccountDir(homeRoot+ctx, dir)
	if err != nil {
		return nil, "", err
	}
	return root, rel, nil
}

func IsVolumePath(p string) bool {
	_, _, ok, err := volumeOf(p)
	return ok || err != nil
}

// do sends an op through the volume's os.Root, the strict home resolver, or plain os for system paths like /etc/openpanel
func do(p string, inRoot func(paths.Root, string) error, inHome func(base, rel string) error, plain func() error) error {
	root, rel, err := open(p)
	if err != nil {
		return err
	}
	if root != nil {
		defer root.Close()
		return agentErr(root, inRoot(root, rel))
	}
	if base, hrel, ok := homeSplit(p); ok {
		return inHome(base, hrel)
	}
	return plain()
}

// agentErr makes an agent's ELOOP the same ErrSymlink the home resolver gives
func agentErr(root paths.Root, err error) error {
	if _, ok := root.(*fsagent.Root); ok && errors.Is(err, syscall.ELOOP) {
		var pe *fs.PathError
		if errors.As(err, &pe) {
			return &fs.PathError{Op: pe.Op, Path: pe.Path, Err: ErrSymlink}
		}
		return ErrSymlink
	}
	return err
}

// volumeReadFile is os.Root.ReadFile that won't block on or stream from a fifo the account planted, the home branch already refuses those
func volumeReadFile(r paths.Root, rel string) ([]byte, error) {
	f, err := r.OpenFile(rel, os.O_RDONLY|syscall.O_NONBLOCK, 0)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	if err := requireRegular(f); err != nil {
		return nil, err
	}
	return io.ReadAll(f)
}

func ReadFile(p string) ([]byte, error) {
	var data []byte
	err := do(p, func(r paths.Root, rel string) (err error) { data, err = volumeReadFile(r, rel); return },
		func(base, rel string) (err error) { data, err = homeReadFile(base, rel); return },
		func() (err error) { data, err = os.ReadFile(p); return })
	return data, err
}

func WriteFile(p string, data []byte, perm os.FileMode) error {
	// an account often runs out of its quota, a truncated .env or compose file would stop its containers
	return do(p, func(r paths.Root, rel string) error {
		return safefile.With(func(flag int) (*os.File, error) { return r.OpenFile(rel, flag, perm) }, data)
	},
		func(base, rel string) error { return homeWriteFile(base, rel, data, perm) },
		func() error { return safefile.Write(p, data, perm) })
}

func MkdirAll(p string, perm os.FileMode) error {
	return do(p, func(r paths.Root, rel string) error { return r.MkdirAll(rel, perm) },
		func(base, rel string) error { return homeMkdirAll(base, rel, perm) },
		func() error { return os.MkdirAll(p, perm) })
}

func Mkdir(p string, perm os.FileMode) error {
	return do(p, func(r paths.Root, rel string) error { return r.Mkdir(rel, perm) },
		func(base, rel string) error { return homeMkdir(base, rel, perm) },
		func() error { return os.Mkdir(p, perm) })
}

func Remove(p string) error {
	return do(p, func(r paths.Root, rel string) error { return r.Remove(rel) },
		homeRemove,
		func() error { return os.Remove(p) })
}

func RemoveAll(p string) error {
	return do(p, func(r paths.Root, rel string) error {
		if rel == "." {
			return &fs.PathError{Op: "removeall", Path: p, Err: ErrEscape}
		}
		return r.RemoveAll(rel)
	},
		homeRemoveAll,
		func() error { return os.RemoveAll(p) })
}

func Stat(p string) (fs.FileInfo, error) {
	var fi fs.FileInfo
	err := do(p, func(r paths.Root, rel string) (err error) { fi, err = r.Stat(rel); return },
		func(base, rel string) (err error) { fi, err = homeStat(base, rel); return },
		func() (err error) { fi, err = os.Stat(p); return })
	return fi, err
}

func Lstat(p string) (fs.FileInfo, error) {
	var fi fs.FileInfo
	err := do(p, func(r paths.Root, rel string) (err error) { fi, err = r.Lstat(rel); return },
		func(base, rel string) (err error) { fi, err = homeLstat(base, rel); return },
		func() (err error) { fi, err = os.Lstat(p); return })
	return fi, err
}

func Chmod(p string, mode os.FileMode) error {
	return do(p, func(r paths.Root, rel string) error { return r.Chmod(rel, mode) },
		func(base, rel string) error { return homeChmod(base, rel, mode) },
		func() error { return os.Chmod(p, mode) })
}

// Chown never follows a final symlink on a home path; in a volume it may follow while staying inside
func Chown(p string, uid, gid int) error {
	return do(p, func(r paths.Root, rel string) error { return r.Chown(rel, uid, gid) },
		func(base, rel string) error { return homeChown(base, rel, uid, gid) },
		func() error { return os.Chown(p, uid, gid) })
}

func Lchown(p string, uid, gid int) error {
	return do(p, func(r paths.Root, rel string) error { return r.Lchown(rel, uid, gid) },
		func(base, rel string) error { return homeChown(base, rel, uid, gid) },
		func() error { return os.Lchown(p, uid, gid) })
}

func Symlink(target, p string) error {
	return do(p, func(r paths.Root, rel string) error { return r.Symlink(target, rel) },
		func(base, rel string) error { return homeSymlink(target, base, rel) },
		func() error { return os.Symlink(target, p) })
}

func Readlink(p string) (string, error) {
	var s string
	err := do(p, func(r paths.Root, rel string) (err error) { s, err = r.Readlink(rel); return },
		func(base, rel string) (err error) { s, err = homeReadlink(base, rel); return },
		func() (err error) { s, err = os.Readlink(p); return })
	return s, err
}

func ReadDir(p string) ([]fs.DirEntry, error) {
	var entries []fs.DirEntry
	err := do(p, func(r paths.Root, rel string) (err error) { entries, err = fs.ReadDir(r.FS(), rel); return },
		func(base, rel string) (err error) { entries, err = homeReadDir(base, rel); return },
		func() (err error) { entries, err = os.ReadDir(p); return })
	return entries, err
}

// OpenFile hands back a plain file, it stays valid after the volume root is closed
func OpenFile(p string, flag int, perm os.FileMode) (*os.File, error) {
	root, rel, err := open(p)
	if err != nil {
		return nil, err
	}
	if root != nil {
		defer root.Close()
		f, err := root.OpenFile(rel, flag, perm)
		return f, agentErr(root, err)
	}
	if base, hrel, ok := homeSplit(p); ok {
		return openHomeFile(base, hrel, flag, perm)
	}
	return os.OpenFile(p, flag, perm)
}

func Open(p string) (*os.File, error) { return OpenFile(p, os.O_RDONLY, 0) }

// CreateTemp is os.CreateTemp for any dir tenantfs handles, the last * in pattern gets the random part
func CreateTemp(dir, pattern string) (*os.File, error) {
	prefix, suffix := pattern, ""
	if i := strings.LastIndex(pattern, "*"); i >= 0 {
		prefix, suffix = pattern[:i], pattern[i+1:]
	}
	for range 100 {
		name := filepath.Join(dir, prefix+strconv.FormatUint(uint64(rand.Uint32()), 10)+suffix)
		f, err := OpenFile(name, os.O_RDWR|os.O_CREATE|os.O_EXCL, 0o600)
		if !errors.Is(err, fs.ErrExist) {
			return f, err
		}
	}
	return nil, &fs.PathError{Op: "createtemp", Path: filepath.Join(dir, pattern), Err: fs.ErrExist}
}

func Create(p string) (*os.File, error) {
	return OpenFile(p, os.O_RDWR|os.O_CREATE|os.O_TRUNC, 0o666)
}

// Rename handles both ends in volumes, in home dirs, in different ones or outside any
func Rename(oldPath, newPath string) error {
	if hasDotDotUnderHome(oldPath) || hasDotDotUnderHome(newPath) {
		return &os.LinkError{Op: "rename", Old: oldPath, New: newPath, Err: ErrEscape}
	}
	if c := fsagent.ForAny(oldPath); c != nil || fsagent.ForAny(newPath) != nil {
		// renameat needs write access to both dirs, only the account's agent has it
		_, ob := fsagent.ForSystemPath(oldPath)
		_, nb := fsagent.ForSystemPath(newPath)
		if c == nil || c != fsagent.ForAny(newPath) || ob != nb {
			return moveFile(oldPath, newPath)
		}
		return c.Rename(path.Clean(oldPath), path.Clean(newPath))
	}
	if !isVolumeOrHome(oldPath) && !isVolumeOrHome(newPath) {
		return os.Rename(oldPath, newPath)
	}
	oldDir, oldName, err := renameEnd(oldPath)
	if err != nil {
		return err
	}
	defer oldDir.Close()
	newDir, newName, err := renameEnd(newPath)
	if err != nil {
		return err
	}
	defer newDir.Close()
	if err := syscall.Renameat(int(oldDir.Fd()), oldName, int(newDir.Fd()), newName); err != nil {
		return &os.LinkError{Op: "rename", Old: oldPath, New: newPath, Err: err}
	}
	return nil
}

// moveFile is rename across agents or out of one, only for regular files, like mv does across filesystems
func moveFile(oldPath, newPath string) error {
	fi, err := Lstat(oldPath)
	if err != nil {
		return err
	}
	if !fi.Mode().IsRegular() {
		return &os.LinkError{Op: "rename", Old: oldPath, New: newPath, Err: syscall.EXDEV}
	}
	tmp := newPath + ".mv-" + strconv.FormatUint(uint64(rand.Uint32()), 10)
	if err := CopyFile(oldPath, tmp, fi.Mode().Perm()); err != nil {
		_ = Remove(tmp)
		return err
	}
	if err := Rename(tmp, newPath); err != nil {
		_ = Remove(tmp)
		return err
	}
	return Remove(oldPath)
}

// isVolumeOrHome reports whether p is inside a volume or directly under an account home
func isVolumeOrHome(p string) bool {
	if IsVolumePath(p) {
		return true
	}
	_, _, ok := homeSplit(p)
	return ok
}

// renameEnd opens p's parent for renameat the same three ways as do, caller closes the dir
func renameEnd(p string) (dir *os.File, name string, err error) {
	root, rel, err := open(p)
	if err != nil {
		return nil, "", err
	}
	if root != nil {
		defer root.Close()
		if rel == "." {
			return nil, "", &fs.PathError{Op: "rename", Path: p, Err: ErrEscape}
		}
		d, derr := root.Open(path.Dir(rel))
		if derr != nil {
			return nil, "", derr
		}
		return d, filepath.Base(p), nil
	}
	if base, hrel, ok := homeSplit(p); ok {
		if hrel == "" || hrel == "." {
			return nil, "", &fs.PathError{Op: "rename", Path: p, Err: ErrEscape}
		}
		pfd, hname, herr := resolveHomeParent(base, hrel)
		if herr != nil {
			return nil, "", herr
		}
		return os.NewFile(uintptr(pfd), base+"/"+hrel), hname, nil
	}
	d, derr := os.Open(filepath.Dir(p))
	if derr != nil {
		return nil, "", derr
	}
	return d, filepath.Base(p), nil
}

// WalkDir is filepath.WalkDir, inside a volume symlinks are never followed out of it
func WalkDir(p string, fn fs.WalkDirFunc) error {
	root, rel, err := open(p)
	if err != nil {
		return err
	}
	if root == nil {
		return filepath.WalkDir(p, fn)
	}
	defer root.Close()
	base := filepath.Clean(p)
	return fs.WalkDir(root.FS(), rel, func(q string, d fs.DirEntry, err error) error {
		host := base
		if q != rel {
			host = filepath.Join(base, relTo(rel, q))
		}
		return fn(host, d, err)
	})
}

// agentFor is the account agent for a tree op in a home, the system agent never does tree ops
func agentFor(p string) *fsagent.Client {
	if hasDotDotUnderHome(p) {
		return nil
	}
	if c, _ := fsagent.ForSystemPath(p); c != nil {
		return nil
	}
	return fsagent.ForPath(p)
}

// census counts the hard links under p, so the recursive ops below can skip a file also linked from outside it
func census(p string) paths.LinkCensus {
	links := paths.LinkCensus{}
	_ = WalkDir(p, func(_ string, d fs.DirEntry, err error) error {
		if err == nil && d.Type().IsRegular() {
			if fi, ierr := d.Info(); ierr == nil {
				links.Add(fi)
			}
		}
		return nil
	})
	return links
}

// ChownR is chown -R uid:gid p without following symlinks
func ChownR(p string, uid, gid int) error {
	if c := agentFor(p); c != nil {
		return c.ChownR(path.Clean(p), uid, gid)
	}
	links := census(p)
	return WalkDir(p, func(q string, d fs.DirEntry, err error) error {
		if err != nil {
			return nil //nolint:nilerr // best-effort like chown -R, keep going
		}
		if fi, ierr := d.Info(); ierr == nil && links.LinkedOutside(fi) {
			return nil
		}
		_ = Lchown(q, uid, gid)
		return nil
	})
}

// ChmodR is chmod -R mode p, symlinks are skipped
func ChmodR(p string, mode os.FileMode) error {
	if c := agentFor(p); c != nil {
		return c.ChmodR(path.Clean(p), mode)
	}
	links := census(p)
	return WalkDir(p, func(q string, d fs.DirEntry, err error) error {
		if err != nil {
			return nil //nolint:nilerr // best-effort like chmod -R, keep going
		}
		if d.Type()&fs.ModeSymlink != 0 {
			return nil
		}
		if fi, ierr := d.Info(); ierr == nil && links.LinkedOutside(fi) {
			return nil
		}
		return Chmod(q, mode)
	})
}

// CopyFile copies one regular file's contents, dst gets perm when it's created
func CopyFile(src, dst string, perm os.FileMode) error {
	in, err := OpenFile(src, os.O_RDONLY|syscall.O_NONBLOCK, 0)
	if err != nil {
		return err
	}
	defer in.Close()
	if fi, err := in.Stat(); err != nil || !fi.Mode().IsRegular() {
		if err == nil {
			err = &fs.PathError{Op: "copy", Path: src, Err: syscall.EINVAL}
		}
		return err
	}
	out, err := OpenFile(dst, os.O_WRONLY|os.O_CREATE|os.O_TRUNC, perm)
	if err != nil {
		return err
	}
	if _, err := io.Copy(out, in); err != nil {
		_ = out.Close()
		return err
	}
	return out.Close()
}

// CopyDir is cp -a src/. dst/: merges into dst, keeps modes and owners, copies symlinks as links
func CopyDir(src, dst string) error {
	// opening a file to write it over itself empties it
	if filepath.Clean(src) == filepath.Clean(dst) {
		return &fs.PathError{Op: "copy", Path: dst, Err: syscall.EINVAL}
	}
	return WalkDir(src, func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		// a copy inside its own source would be copied into itself without end
		if d.IsDir() && filepath.Clean(p) == filepath.Clean(dst) {
			return fs.SkipDir
		}
		rel, err := filepath.Rel(filepath.Clean(src), p)
		if err != nil {
			return err
		}
		target := filepath.Join(dst, rel)
		info, err := d.Info()
		if err != nil {
			return err
		}
		switch {
		case d.IsDir():
			if err := MkdirAll(target, info.Mode().Perm()); err != nil {
				return err
			}
			_ = Chmod(target, info.Mode().Perm())
		case d.Type()&fs.ModeSymlink != 0:
			link, err := Readlink(p)
			if err != nil {
				return err
			}
			if fi, err := Lstat(target); err == nil && !fi.IsDir() {
				_ = Remove(target)
			}
			if err := Symlink(link, target); err != nil {
				return err
			}
		case d.Type().IsRegular():
			if fi, err := Lstat(target); err == nil && fi.Mode()&fs.ModeSymlink != 0 {
				_ = Remove(target)
			}
			if err := CopyFile(p, target, info.Mode().Perm()); err != nil {
				return err
			}
			_ = Chmod(target, info.Mode().Perm())
		default:
			return nil
		}
		if st, ok := info.Sys().(*syscall.Stat_t); ok {
			_ = Lchown(target, int(st.Uid), int(st.Gid))
		}
		return nil
	})
}

// ExtractTar unpacks a .tar/.tar.gz at archivePath into dest, like tar -xf archive -C dest --strip-components=strip
func ExtractTar(ctx context.Context, archivePath, dest string, strip int) error {
	f, err := Open(archivePath)
	if err != nil {
		return err
	}
	defer f.Close()
	return withDest(dest, func(root paths.Root, rel string) error {
		return paths.ExtractTarReader(ctx, root, rel, f, archivePath, strip)
	})
}

// ExtractZip unpacks a zip at archivePath into dest, like unzip -o archive -d dest
func ExtractZip(ctx context.Context, archivePath, dest string, strip int) error {
	f, err := Open(archivePath)
	if err != nil {
		return err
	}
	defer f.Close()
	fi, err := f.Stat()
	if err != nil {
		return err
	}
	zr, err := zip.NewReader(f, fi.Size())
	if err != nil {
		return err
	}
	return withDest(dest, func(root paths.Root, rel string) error {
		if done, err := paths.AgentExtract(ctx, root, rel, f, "zip", strip); done {
			return err
		}
		return paths.ExtractZip(ctx, root, rel, zr, strip)
	})
}

// WriteTarGz is tar -czf out -C dir . reading dir only through its volume root
func WriteTarGz(ctx context.Context, dir, out string) (err error) {
	w, err := Create(out)
	if err != nil {
		return err
	}
	defer func() {
		if cerr := w.Close(); err == nil {
			err = cerr
		}
	}()
	return withDest(dir, func(root paths.Root, rel string) error {
		return paths.WriteArchive(ctx, root, "tar.gz", rel, []string{"."}, w)
	})
}

// withDest gives fn a root to work under for dest, outside volumes that's a root on dest itself
func withDest(dest string, fn func(paths.Root, string) error) error {
	root, rel, err := open(dest)
	if err != nil {
		return err
	}
	if root == nil {
		if err := os.MkdirAll(dest, 0o755); err != nil {
			return err
		}
		if root, err = paths.OpenRoot(dest); err != nil {
			return err
		}
		rel = "."
	}
	defer root.Close()
	if err := root.MkdirAll(rel, 0o755); err != nil {
		return err
	}
	return fn(root, rel)
}

func relTo(base, p string) string {
	if base == "." {
		return p
	}
	return strings.TrimPrefix(p, base+"/")
}

// ExtractZipSubdir unpacks only what's under prefix/ in the zip straight into dest, like unzip "prefix/*" and moving prefix's contents up
func ExtractZipSubdir(ctx context.Context, archivePath, prefix, dest string) error {
	f, err := Open(archivePath)
	if err != nil {
		return err
	}
	defer f.Close()
	fi, err := f.Stat()
	if err != nil {
		return err
	}
	zr, err := zip.NewReader(f, fi.Size())
	if err != nil {
		return err
	}
	prefix = strings.Trim(prefix, "/")
	sub := &zip.Reader{}
	for _, zf := range zr.File {
		if name, ok := paths.MemberName(zf.Name); ok && strings.HasPrefix(name+"/", prefix+"/") {
			sub.File = append(sub.File, zf)
		}
	}
	if len(sub.File) == 0 {
		return &fs.PathError{Op: "unzip", Path: archivePath, Err: fs.ErrNotExist}
	}
	return withDest(dest, func(root paths.Root, rel string) error {
		return paths.ExtractZip(ctx, root, rel, sub, strings.Count(prefix, "/")+1)
	})
}

// ExtractNestedZip unpacks the zip stored as member inside the outer zip into dest, the inner one is staged in the panel's own temp dir
func ExtractNestedZip(ctx context.Context, archivePath, member, dest string) error {
	outer, err := zip.OpenReader(archivePath)
	if err != nil {
		return err
	}
	defer outer.Close()
	inner, err := outer.Open(member)
	if err != nil {
		return err
	}
	defer inner.Close()
	tmp, err := os.CreateTemp("", "nested-*.zip")
	if err != nil {
		return err
	}
	defer os.Remove(tmp.Name())
	_, copyErr := io.Copy(tmp, paths.CtxReader(ctx, inner))
	if closeErr := tmp.Close(); copyErr == nil {
		copyErr = closeErr
	}
	if copyErr != nil {
		return copyErr
	}
	return ExtractZip(ctx, tmp.Name(), dest, 0)
}

// ReplaceContents moves every top-level entry of src over the same name in dst, leaving the keep names in dst alone, like the app updaters' rm -rf + mv loop
func ReplaceContents(src, dst string, keep ...string) error {
	entries, err := ReadDir(src)
	if err != nil {
		return err
	}
	for _, e := range entries {
		if slices.Contains(keep, e.Name()) {
			continue
		}
		target := filepath.Join(dst, e.Name())
		if err := RemoveAll(target); err != nil {
			return err
		}
		if err := Rename(filepath.Join(src, e.Name()), target); err != nil {
			return err
		}
	}
	return nil
}

// LowPrio puts nice -n19 in front of name, and ionice -c3 too when idle, so one account's big scan doesn't slow every other panel user
func LowPrio(idle bool, name string, args ...string) (string, []string) {
	var p []string
	if _, err := exec.LookPath("nice"); err == nil {
		p = append(p, "nice", "-n19")
	}
	if _, err := exec.LookPath("ionice"); err == nil && idle {
		p = append(p, "ionice", "-c3")
	}
	if len(p) == 0 {
		return name, args
	}
	return p[0], append(append(p[1:], name), args...)
}

// ExitStderr reports whether err is a command that ran and exited non-zero, with its stderr: a local command gives an
// *exec.ExitError, one the file agent ran an *fsagent.ExitError, callers that keep partial output (find, du) need both
func ExitStderr(err error) ([]byte, bool) {
	var ee *exec.ExitError
	if errors.As(err, &ee) {
		return ee.Stderr, true
	}
	var fe *fsagent.ExitError
	if errors.As(err, &fe) {
		return fe.Stderr, true
	}
	return nil, false
}

// HostOwners maps each entry of dir rel under root to its host uid and gid, as ls prints them ("root" for 0). ls run through a
// file agent prints the ids of the agent's user namespace, where the account's own uid reads as root, so listings put these in
// their Owner and Group columns instead
func HostOwners(root paths.Root, rel string) map[string][2]string {
	rel = strings.TrimPrefix(path.Clean("/"+filepath.ToSlash(rel)), "/")
	if rel == "" {
		rel = "."
	}
	ents, err := fs.ReadDir(root.FS(), rel)
	if err != nil {
		return nil
	}
	name := func(id uint32) string {
		if id == 0 {
			return "root"
		}
		return strconv.FormatUint(uint64(id), 10)
	}
	m := make(map[string][2]string, len(ents))
	for _, e := range ents {
		fi, err := e.Info()
		if err != nil {
			continue
		}
		if st, ok := fi.Sys().(*syscall.Stat_t); ok {
			m[e.Name()] = [2]string{name(st.Uid), name(st.Gid)}
		}
	}
	return m
}

// RunOnDir runs name args... /proc/self/fd/3/ with rel of root opened as fd 3, or in that dir as the account when root is its agent
func RunOnDir(ctx context.Context, root paths.Root, rel, name string, args ...string) ([]byte, error) {
	if ar, ok := root.(*fsagent.Root); ok {
		full, err := ar.Path(rel)
		if err != nil {
			return nil, &fs.PathError{Op: "chdir", Path: rel, Err: err}
		}
		if info, err := ar.Stat(rel); err != nil || !info.IsDir() {
			return nil, os.ErrNotExist
		}
		return ar.Client().Output(ctx, full, append(append([]string{name}, args...), ".")...)
	}
	dir, err := root.Open(rel)
	if err != nil {
		return nil, err
	}
	defer dir.Close()
	if info, err := dir.Stat(); err != nil || !info.IsDir() {
		return nil, os.ErrNotExist
	}
	cmd := exec.CommandContext(ctx, name, append(args, "/proc/self/fd/3/")...)
	cmd.ExtraFiles = []*os.File{dir}
	return cmd.Output()
}

// OutputIn runs name args... with its working dir set to dir, which is opened through a root on base first so a symlink on the way can't move it outside base
func OutputIn(ctx context.Context, base, dir, name string, args ...string) ([]byte, error) {
	rel, err := filepath.Rel(filepath.Clean(base), filepath.Clean(dir))
	if err != nil || rel == ".." || strings.HasPrefix(rel, "../") {
		return nil, &fs.PathError{Op: "chdir", Path: dir, Err: ErrEscape}
	}
	if c := fsagent.ForPath(filepath.Clean(dir)); c != nil && !hasDotDotUnderHome(dir) {
		// the agent runs it as the account, so a symlink in dir only gets the account what it already has
		return c.Output(ctx, filepath.Clean(dir), append([]string{name}, args...)...)
	}
	root, err := paths.OpenRoot(base)
	if err != nil {
		return nil, err
	}
	defer root.Close()
	d, err := root.Open(rel)
	if err != nil {
		return nil, err
	}
	defer d.Close()
	if info, err := d.Stat(); err != nil || !info.IsDir() {
		return nil, &fs.PathError{Op: "chdir", Path: dir, Err: syscall.ENOTDIR}
	}
	// the cd happens after exec, once the opened dir is fd 3 in the child
	cmd := exec.CommandContext(ctx, "sh", append([]string{"-c", `cd /proc/self/fd/3 && exec "$@"`, "sh", name}, args...)...)
	cmd.ExtraFiles = []*os.File{d}
	return cmd.Output()
}

// Glob is filepath.Glob for a pattern whose last element alone has wildcards, the dir is listed through its agent
func Glob(pattern string) ([]string, error) {
	dir, base := filepath.Split(pattern)
	if strings.ContainsAny(dir, "*?[\\") {
		return filepath.Glob(pattern)
	}
	if _, err := filepath.Match(base, ""); err != nil {
		return nil, err
	}
	entries, err := ReadDir(filepath.Clean(dir))
	if err != nil {
		// like filepath.Glob, a dir that can't be read matches nothing
		return nil, nil
	}
	var out []string
	for _, e := range entries {
		if ok, _ := filepath.Match(base, e.Name()); ok {
			out = append(out, filepath.Join(dir, e.Name()))
		}
	}
	return out, nil
}

// ReadFileSettled is ReadFile for a file that is never empty but is rewritten in place (an account's .env): a read
// between the writer's truncate and its write saw an empty file and a value like MYSQL_PORT went missing, so an empty
// read is retried for up to 200ms
func ReadFileSettled(p string) ([]byte, error) {
	data, err := ReadFile(p)
	for i := 0; i < 10 && err == nil && len(data) == 0; i++ {
		time.Sleep(20 * time.Millisecond)
		data, err = ReadFile(p)
	}
	return data, err
}
