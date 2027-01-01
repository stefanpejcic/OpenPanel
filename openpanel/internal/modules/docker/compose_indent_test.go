package docker

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestSaveComposeKeepsTwoSpaces(t *testing.T) {
	homeDirOverride = t.TempDir()
	defer func() { homeDirOverride = "" }()
	if err := SaveCompose("u", map[string]any{"services": map[string]any{"tor": map[string]any{"image": "x", "ports": []any{"1:1"}}}}); err != nil {
		t.Fatal(err)
	}
	raw, err := os.ReadFile(filepath.Join(homeDirOverride, "docker-compose.yml"))
	if err != nil || !strings.Contains(string(raw), "\n  tor:\n    image: x\n") {
		t.Fatalf("%v\n%s", err, raw)
	}
}
