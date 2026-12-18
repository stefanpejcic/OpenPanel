package web

import (
	"os"
	"path/filepath"
	"testing"
)

func TestOwnTemplate(t *testing.T) {
	dir := t.TempDir()
	if err := os.MkdirAll(filepath.Join(dir, "emails"), 0o755); err != nil {
		t.Fatal(err)
	}
	d := &themeDef{name: "x", dir: dir}
	if builtinTheme.ownTemplate("emails/accounts.html") || d.ownTemplate("emails/accounts.html") || d.ownTemplate("emails") {
		t.Fatal("page comes from the built-in templates")
	}
	if err := os.WriteFile(filepath.Join(dir, "emails", "accounts.html"), nil, 0o644); err != nil {
		t.Fatal(err)
	}
	if !d.ownTemplate("emails/accounts.html") {
		t.Fatal("theme has its own page")
	}
}
