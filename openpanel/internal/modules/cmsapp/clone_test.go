package cmsapp

import (
	"context"
	"os"
	"path/filepath"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

func TestCloneUndoRemovesOnlyTheCopy(t *testing.T) {
	home := t.TempDir()
	defer tenantfs.SetHomeRootForTest(home)()
	html := filepath.Join(home, "u1", "docker-data", "volumes", "u1_html_data", "_data")
	for _, d := range []string{"empty", "used"} {
		if err := os.MkdirAll(filepath.Join(html, d), 0o755); err != nil {
			t.Fatal(err)
		}
	}
	mine := filepath.Join(html, "used", "mine.txt")
	if err := os.WriteFile(mine, []byte("mine"), 0o644); err != nil {
		t.Fatal(err)
	}
	for dir, stays := range map[string]bool{"new": false, "empty": true, "used": true} {
		c := &Clone{Ctx: context.Background(), DstPath: filepath.Join(html, dir)}
		undo, err := newCloneUndo(c, false)
		if err != nil {
			t.Fatal(err)
		}
		if err := tenantfs.MkdirAll(filepath.Join(c.DstPath, "cache"), 0o755); err != nil {
			t.Fatal(err)
		}
		undo.run(c)
		if _, err := os.Stat(c.DstPath); (err == nil) != stays {
			t.Errorf("%s: folder is there %v, want %v", dir, err == nil, stays)
		}
		if _, err := os.Stat(filepath.Join(c.DstPath, "cache")); err == nil && dir != "used" {
			t.Errorf("%s: the copy is still there", dir)
		}
	}
	if b, _ := os.ReadFile(mine); string(b) != "mine" {
		t.Error("a file that was there before is gone")
	}
}
