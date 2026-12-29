package websites

import (
	"os"
	"path/filepath"
	"slices"
	"testing"
)

func TestFindScanFiles(t *testing.T) {
	base := t.TempDir()
	for _, p := range []string{
		"a.example.com/wp-config.php", "b.example.com/blog/wp-config.php", "b.example.com/config.php", "b.example.com/index.php",
		"b.example.com/cache/wp-config.php", "b.example.com/node_modules/x/config.php", "c.example.com/config/config.ini.php",
	} {
		full := filepath.Join(base, p)
		if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(full, nil, 0o644); err != nil {
			t.Fatal(err)
		}
	}
	files := findScanFiles(base)
	for name, want := range map[string][]string{
		"wp-config.php":  {"a.example.com/wp-config.php", "b.example.com/blog/wp-config.php"},
		"config.php":     {"b.example.com/config.php"},
		"config.ini.php": {"c.example.com/config/config.ini.php"},
		"index.php":      nil,
	} {
		var got []string
		files.each(name, func(p string) {
			rel, _ := filepath.Rel(base, p)
			got = append(got, rel)
		})
		if !slices.Equal(got, want) {
			t.Errorf("%s: got %v, want %v", name, got, want)
		}
	}
}
