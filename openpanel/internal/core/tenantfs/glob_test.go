package tenantfs

import (
	"os"
	"path/filepath"
	"testing"
)

func TestGlob(t *testing.T) {
	d := t.TempDir()
	for _, n := range []string{"a.conf", "b.conf", "c.txt"} {
		if err := os.WriteFile(filepath.Join(d, n), nil, 0o644); err != nil {
			t.Fatal(err)
		}
	}
	got, err := Glob(filepath.Join(d, "*.conf"))
	if err != nil || len(got) != 2 || got[0] != filepath.Join(d, "a.conf") || got[1] != filepath.Join(d, "b.conf") {
		t.Fatalf("Glob = %v, %v", got, err)
	}
	if got, err := Glob(filepath.Join(d, "missing", "*.conf")); err != nil || len(got) != 0 {
		t.Fatalf("missing dir: %v, %v", got, err)
	}
	if _, err := Glob(filepath.Join(d, "[")); err == nil {
		t.Fatal("bad pattern accepted")
	}
}
