package docker

import (
	"fmt"
	"os"
	"path/filepath"
	"sync"
	"testing"
)

// several requests of an account at once, each must find what the others wrote
func TestParallelChangesAreAllKept(t *testing.T) {
	dir := t.TempDir()
	oldHome := homeDirOverride
	homeDirOverride = dir
	defer func() { homeDirOverride = oldHome }()
	if err := os.WriteFile(filepath.Join(dir, "docker-compose.yml"), []byte("services:\n  apache:\n    image: httpd\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, ".env"), []byte("OLD_CPU=\"1\"\n"), 0o644); err != nil {
		t.Fatal(err)
	}

	const n = 20
	var wg sync.WaitGroup
	for i := range n {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if err := addService("u", fmt.Sprintf("app%d", i), map[string]any{"image": "x"}, nil); err != nil {
				t.Error(err)
			}
			if i%2 == 0 {
				SetEnvValue("u", fmt.Sprintf("APP%d_CPU", i), "1")
			} else {
				_ = ReplaceEnvKeys("u", fmt.Sprintf("APP%d_", i), map[string]string{fmt.Sprintf("APP%d_CPU", i): "1"})
			}
		}()
	}
	wg.Wait()

	data, err := LoadCompose("u")
	if err != nil {
		t.Fatal(err)
	}
	if got := len(servicesRaw(data)); got != n+1 {
		t.Errorf("%d services, want %d", got, n+1)
	}
	if got := len(LoadEnvFile("u")); got != n+1 {
		t.Errorf("%d env keys, want %d", got, n+1)
	}
	if err := addService("u", "app1", map[string]any{}, nil); err == nil {
		t.Error("a name taken in the meantime has to be refused")
	}
	if err := replaceService("u", "gone", map[string]any{}, nil); err == nil {
		t.Error("a service deleted in the meantime must not come back")
	}
}
