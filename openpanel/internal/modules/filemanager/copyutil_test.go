package filemanager

import (
	"errors"
	"os"
	"path/filepath"
	"syscall"
	"testing"
	"time"
)

func writeHomeFile(t *testing.T, home, name, content string) {
	t.Helper()
	if err := os.WriteFile(filepath.Join(home, name), []byte(content), 0o644); err != nil {
		t.Fatal(err)
	}
}

func readHomeFile(home, name string) string {
	b, err := os.ReadFile(filepath.Join(home, name))
	if err != nil {
		return "<" + err.Error() + ">"
	}
	return string(b)
}

func TestCopyFileRefusesExistingDst(t *testing.T) {
	root, home := withUserRoot(t)
	writeHomeFile(t, home, "a.txt", "a")
	writeHomeFile(t, home, "b.txt", "keep me")

	// copying into the same folder makes dst == src, this used to truncate a.txt to 0 bytes
	if err := copyFile(root.Root, "a.txt", "a.txt"); !errors.Is(err, os.ErrExist) {
		t.Fatalf("copy onto itself: err = %v, want ErrExist", err)
	}
	if got := readHomeFile(home, "a.txt"); got != "a" {
		t.Fatalf("a.txt = %q after copying onto itself, want it untouched", got)
	}
	if err := copyFile(root.Root, "a.txt", "b.txt"); !errors.Is(err, os.ErrExist) {
		t.Fatalf("copy onto an existing file: err = %v, want ErrExist", err)
	}
	if got := readHomeFile(home, "b.txt"); got != "keep me" {
		t.Fatalf("b.txt = %q, want it untouched", got)
	}
	if err := copyFile(root.Root, "a.txt", "c.txt"); err != nil || readHomeFile(home, "c.txt") != "a" {
		t.Fatalf("copy to a new name: err = %v, c.txt = %q", err, readHomeFile(home, "c.txt"))
	}
}

func TestCopyTreeStillCopiesFiles(t *testing.T) {
	root, home := withUserRoot(t)
	if err := os.MkdirAll(filepath.Join(home, "site", "css"), 0o755); err != nil {
		t.Fatal(err)
	}
	writeHomeFile(t, home, "site/css/a.css", "body{}")
	if err := copyTree(root.Root, "site", "site-copy"); err != nil {
		t.Fatalf("copyTree: %v", err)
	}
	if got := readHomeFile(home, "site-copy/css/a.css"); got != "body{}" {
		t.Fatalf("copied a.css = %q", got)
	}
}

func TestMkdirNew(t *testing.T) {
	root, home := withUserRoot(t)
	if err := os.Mkdir(filepath.Join(home, "site"), 0o755); err != nil {
		t.Fatal(err)
	}

	// MkdirAll used to report an existing folder as created
	if err := mkdirNew(root.Root, "site", "site"); !errors.Is(err, os.ErrExist) {
		t.Fatalf("existing folder: err = %v, want ErrExist", err)
	}
	// and build a nested tree out of one name
	if err := mkdirNew(root.Root, "a/b/c", "a/b/c"); !errors.Is(err, errFolderNameSlash) {
		t.Fatalf("name with a slash: err = %v, want errFolderNameSlash", err)
	}
	if _, err := os.Stat(filepath.Join(home, "a")); err == nil {
		t.Fatal("a/ got created for the name \"a/b/c\"")
	}
	if err := mkdirNew(root.Root, "blog", "blog"); err != nil {
		t.Fatalf("new folder: %v", err)
	}
	if info, err := os.Stat(filepath.Join(home, "blog")); err != nil || !info.IsDir() {
		t.Fatalf("blog not created: %v", err)
	}
}

func TestRenameNoReplace(t *testing.T) {
	root, home := withUserRoot(t)
	writeHomeFile(t, home, "a.txt", "a")
	writeHomeFile(t, home, "b.txt", "keep me")
	if err := os.Mkdir(filepath.Join(home, "dir"), 0o755); err != nil {
		t.Fatal(err)
	}

	// plain rename(2) would silently replace b.txt here
	if err := renameNoReplace(root.Root, "a.txt", "b.txt"); !errors.Is(err, os.ErrExist) {
		t.Fatalf("rename onto an existing file: err = %v, want ErrExist", err)
	}
	if a, b := readHomeFile(home, "a.txt"), readHomeFile(home, "b.txt"); a != "a" || b != "keep me" {
		t.Fatalf("files changed: a.txt = %q, b.txt = %q", a, b)
	}
	if err := renameNoReplace(root.Root, "a.txt", "dir"); !errors.Is(err, os.ErrExist) {
		t.Fatalf("rename onto an existing dir: err = %v, want ErrExist", err)
	}
	if err := renameNoReplace(root.Root, "a.txt", "a.txt"); err != nil {
		t.Fatalf("rename to the same name: %v", err)
	}
	if err := renameNoReplace(root.Root, "a.txt", "c.txt"); err != nil || readHomeFile(home, "c.txt") != "a" {
		t.Fatalf("rename to a new name: err = %v, c.txt = %q", err, readHomeFile(home, "c.txt"))
	}
}

func TestOpenRegularRefusesFifo(t *testing.T) {
	dir := t.TempDir()
	root, err := os.OpenRoot(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer root.Close()
	if err := syscall.Mkfifo(filepath.Join(dir, "notes.txt"), 0o644); err != nil {
		t.Skip("mkfifo not available:", err)
	}
	if err := os.WriteFile(filepath.Join(dir, "ok.txt"), []byte("hi"), 0o644); err != nil {
		t.Fatal(err)
	}
	// a fifo used to block the open and then stream past the view size limit
	done := make(chan error, 1)
	go func() {
		f, err := openRegular(root, "notes.txt")
		if f != nil {
			f.Close()
		}
		done <- err
	}()
	select {
	case err := <-done:
		if !errors.Is(err, errNotRegular) {
			t.Fatalf("fifo: err=%v, want errNotRegular", err)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("opening a fifo blocked")
	}
	f, err := openRegular(root, "ok.txt")
	if err != nil {
		t.Fatalf("regular file refused: %v", err)
	}
	f.Close()
}

func TestCopyIntoItselfIsRefused(t *testing.T) {
	base := t.TempDir()
	os.MkdirAll(filepath.Join(base, "site", "sub"), 0o755)
	os.WriteFile(filepath.Join(base, "site", "a.txt"), []byte("x"), 0o644)
	os.MkdirAll(filepath.Join(base, "site2"), 0o755)
	root, err := os.OpenRoot(base)
	if err != nil {
		t.Fatal(err)
	}
	defer root.Close()
	for _, dst := range []string{"site/copy", "site/sub/site"} {
		if err := copyTree(root, "site", dst); !errors.Is(err, errCopyIntoItself) {
			t.Errorf("copying site to %s: %v", dst, err)
		}
	}
	if err := copyTree(root, "site", "site2/site"); err != nil {
		t.Errorf("a folder whose name only starts the same: %v", err)
	}
}
