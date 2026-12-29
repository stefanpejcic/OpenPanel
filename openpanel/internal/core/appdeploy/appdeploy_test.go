package appdeploy

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

var hash = strings.Repeat("0123456789", 4)

func folder(t *testing.T, files map[string]string) (Dir, string) {
	root := t.TempDir()
	for name, text := range files {
		p := filepath.Join(root, name)
		_ = os.MkdirAll(filepath.Dir(p), 0o755)
		if err := os.WriteFile(p, []byte(text), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	return At("nobody", root), root
}

func TestHead(t *testing.T) {
	cases := map[string]struct {
		files map[string]string
		want  string
	}{
		"loose ref":    {map[string]string{".git/HEAD": "ref: refs/heads/main\n", ".git/refs/heads/main": hash + "\n"}, hash},
		"packed ref":   {map[string]string{".git/HEAD": "ref: refs/heads/main\n", ".git/packed-refs": "# pack-refs with: peeled\n" + hash + " refs/heads/main\n"}, hash},
		"detached":     {map[string]string{".git/HEAD": hash + "\n"}, hash},
		"no commit":    {map[string]string{".git/HEAD": "ref: refs/heads/main\n"}, ""},
		"no repo":      {nil, ""},
		"outside .git": {map[string]string{".git/HEAD": "ref: refs/heads/../../../secret\n", "secret": hash}, ""},
		"not a hash":   {map[string]string{".git/HEAD": "ref: refs/heads/main\n", ".git/refs/heads/main": "<script>"}, ""},
	}
	for name, c := range cases {
		if d, _ := folder(t, c.files); d.Head() != c.want {
			t.Errorf("%s: Head() = %q, want %q", name, d.Head(), c.want)
		}
	}
}

func TestFolder(t *testing.T) {
	d, ok := Folder("bob", "/var/www/html/example.com/blog/")
	if !ok || d.path != "/home/bob/docker-data/volumes/bob_html_data/_data/example.com/blog" {
		t.Errorf("Folder = %q %v", d.path, ok)
	}
	for _, bad := range []string{"", "/var/www/html/", "/etc", "example.com"} {
		if _, ok := Folder("bob", bad); ok {
			t.Errorf("Folder(%q) is accepted", bad)
		}
	}
}

func TestMarks(t *testing.T) {
	d, root := folder(t, map[string]string{".git/op-built": hash})
	if err := d.SetLastGood(hash); err != nil || d.LastGood() != hash {
		t.Fatalf("LastGood = %q, %v", d.LastGood(), err)
	}
	if err := d.MarkBad(hash); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(root, ".git/op-built")); err == nil {
		t.Error("the build marker is still there")
	}
	_ = d.Save(State{ID: "x", Status: Checking, StartedAt: time.Now()})
	d.Forget()
	if _, ok := d.Load(); ok || d.readHash(badFile) != "" {
		t.Error("Forget left something")
	}
	if d.LastGood() != hash {
		t.Error("Forget dropped the last working commit")
	}
}

func TestForgetAll(t *testing.T) {
	packed := "# pack-refs with: peeled\n" + hash + " refs/heads/main\n"
	d, root := folder(t, map[string]string{".git/packed-refs": packed + hash + " refs/op/good\n"})
	_ = d.SetLastGood(hash)
	_ = d.MarkBad(hash)
	d.ForgetAll()
	if d.LastGood() != "" || d.readHash(badFile) != "" {
		t.Errorf("still there: good %q, bad %q", d.LastGood(), d.readHash(badFile))
	}
	if b, _ := os.ReadFile(filepath.Join(root, ".git/packed-refs")); string(b) != packed {
		t.Errorf("packed-refs = %q", b)
	}
}

func TestLoad(t *testing.T) {
	d, root := folder(t, map[string]string{".git/x": ""})
	want := State{ID: "x", Status: RolledBack, Commit: hash, LastGood: hash, Logs: []string{"a"}, StartedAt: time.Now().Add(-48 * time.Hour)}
	_ = d.Save(want)
	if s, ok := d.Load(); !ok || s.Short() != hash[:7] || !s.Bad() || s.Running() {
		t.Errorf("Load = %+v %v", s, ok)
	}
	want.Status = Checking
	_ = d.Save(want)
	if _, ok := d.Load(); ok {
		t.Error("a check from two days ago still counts as running")
	}
	_ = os.WriteFile(filepath.Join(root, ".git/op-redeploy.json"), []byte(`{"id":"x","status":"rolled_back","commit":"<b>"}`), 0o644)
	if s, _ := d.Load(); s.Commit != "" {
		t.Errorf("commit = %q", s.Commit)
	}
	// the account can put anything in its place
	_ = os.Remove(filepath.Join(root, ".git/op-redeploy.json"))
	if err := os.Mkdir(filepath.Join(root, ".git/op-redeploy.json"), 0o755); err != nil {
		t.Fatal(err)
	}
	if _, ok := d.Load(); ok {
		t.Error("a folder was read as the state")
	}
}
