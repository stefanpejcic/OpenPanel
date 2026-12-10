package paths

import (
	"os"
	"path/filepath"
	"testing"
)

func TestLinkCensusSpotsLinksOutsideTheTree(t *testing.T) {
	dir := t.TempDir()
	tree := filepath.Join(dir, "tree")
	os.MkdirAll(tree, 0o755)
	os.WriteFile(filepath.Join(dir, "shadow"), []byte("x"), 0o600)
	if err := os.Link(filepath.Join(dir, "shadow"), filepath.Join(tree, "out")); err != nil {
		t.Skip("no hard links here:", err)
	}
	os.WriteFile(filepath.Join(tree, "a"), []byte("x"), 0o644)
	os.Link(filepath.Join(tree, "a"), filepath.Join(tree, "b"))
	os.WriteFile(filepath.Join(tree, "plain"), []byte("x"), 0o644)

	links := CensusTree(os.DirFS(dir), "tree")
	for name, want := range map[string]bool{"out": true, "a": false, "b": false, "plain": false} {
		fi, err := os.Lstat(filepath.Join(tree, name))
		if err != nil {
			t.Fatal(err)
		}
		if got := links.LinkedOutside(fi); got != want {
			t.Errorf("LinkedOutside(%s) = %v, want %v", name, got, want)
		}
	}

	fi, _ := os.Lstat(filepath.Join(tree, "out"))
	if !ForeignHardLink(fi, 12345) || ForeignHardLink(fi, uint32(os.Getuid())) {
		t.Error("ForeignHardLink should only flag a linked file owned by someone else")
	}
}
