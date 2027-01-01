package web

import (
	"os"
	"path/filepath"
	"testing"
)

func TestUserThemesLeavesOutTheStarter(t *testing.T) {
	old := ThemesDir
	defer func() { ThemesDir = old }()
	ThemesDir = t.TempDir()
	for _, name := range []string{"bootstrap", "saturn"} {
		if err := os.MkdirAll(filepath.Join(ThemesDir, name), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(ThemesDir, name, "readme.txt"), []byte("Theme Name: "+name+"\n"), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	// Bootstrap and Graphite come with the panel
	for current, want := range map[string]int{"default": 3, "saturn": 3, "bootstrap": 4} {
		if got := UserThemes(current); len(got) != want {
			t.Errorf("on %s: %v", current, got)
		}
	}
}
