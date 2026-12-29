package web

import (
	"os"
	"path/filepath"
	"testing"
)

func TestPageHas(t *testing.T) {
	const page, text = "emails/accounts.html", "@bulk-export"
	dir := t.TempDir()
	if err := os.MkdirAll(filepath.Join(dir, "emails"), 0o755); err != nil {
		t.Fatal(err)
	}
	d := &themeDef{name: "x", dir: dir, fsys: overlayFS{custom: os.DirFS(dir)}}
	if !builtinTheme.pageHas(page, text) || !d.pageHas(page, text) {
		t.Fatal("the built-in Emails page has bulk export, themes without their own page use it")
	}
	if err := os.WriteFile(filepath.Join(dir, "emails", "accounts.html"), []byte("old copy"), 0o644); err != nil {
		t.Fatal(err)
	}
	if d.pageHas(page, text) {
		t.Fatal("the theme's own page has no bulk export")
	}
}
