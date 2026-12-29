package fsagent

import (
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"testing"
	"time"
)

// runs the real opencli fs-agent in a user namespace, FSAGENT_OPENCLI names the binary
func startAgent(t *testing.T) (*Client, string) {
	t.Helper()
	bin := os.Getenv("FSAGENT_OPENCLI")
	if bin == "" {
		t.Skip("FSAGENT_OPENCLI not set")
	}
	dir := t.TempDir()
	home := filepath.Join(dir, "home", "alice")
	os.MkdirAll(home, 0o755)
	os.MkdirAll(filepath.Join(dir, "fs"), 0o755)
	l, err := net.ListenUnix("unix", &net.UnixAddr{Name: filepath.Join(dir, "fs", "alice.sock"), Net: "unix"})
	if err != nil {
		t.Fatal(err)
	}
	lf, _ := l.File()
	cmd := exec.Command("unshare", "-r", bin, "fs-agent", "alice")
	cmd.ExtraFiles = []*os.File{lf}
	cmd.Env = append(os.Environ(), "LISTEN_FDS=1", "OPENCLI_RAW=1", "OPENCLI_FSAGENT_HOME="+home)
	cmd.Stderr = os.Stderr
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { cmd.Process.Kill(); cmd.Wait(); l.Close() })
	old := Dir
	Dir = filepath.Join(dir, "fs")
	t.Cleanup(func() { Dir = old; clientsMu.Lock(); delete(clients, "alice"); clientsMu.Unlock() })
	return For("alice"), home
}

func TestAgentRoundTrip(t *testing.T) {
	c, home := startAgent(t)
	if err := c.MkdirAll(home+"/a/b", 0o755); err != nil {
		t.Fatal(err)
	}
	if err := c.WriteFile(home+"/a/b/f.txt", []byte("hi"), 0o640); err != nil {
		t.Fatal(err)
	}
	if b, err := c.ReadFile(home + "/a/b/f.txt"); err != nil || string(b) != "hi" {
		t.Fatalf("read %q %v", b, err)
	}
	fi, err := c.Stat(home + "/a/b/f.txt")
	if err != nil || fi.Size() != 2 || fi.Mode().Perm() != 0o640 || fi.Sys().(*syscall.Stat_t).Uid != uint32(os.Getuid()) {
		t.Fatalf("stat %v %v", fi, err)
	}
	if err := c.Rename(home+"/a/b/f.txt", home+"/a/g.txt"); err != nil {
		t.Fatal(err)
	}
	ents, err := c.ReadDir(home + "/a")
	if err != nil || len(ents) != 2 || ents[0].Name() != "b" || !ents[0].IsDir() || ents[1].Name() != "g.txt" {
		t.Fatalf("readdir %v %v", ents, err)
	}
	if _, err := c.Stat(home + "/nope"); !os.IsNotExist(err) {
		t.Fatalf("missing file: %v", err)
	}
	if err := c.Chtimes(home+"/a/g.txt", time.Unix(5000, 0)); err != nil {
		t.Fatal(err)
	}
	if fi, _ := os.Stat(home + "/a/g.txt"); fi.ModTime().Unix() != 5000 {
		t.Fatal("chtimes")
	}
	os.Symlink("/etc", home+"/out")
	if _, err := c.ReadFile(home + "/out/hostname"); err == nil {
		t.Fatal("followed a symlink out of the home")
	}
	if err := c.RemoveAll(home + "/a"); err != nil {
		t.Fatal(err)
	}
}

func TestAgentExec(t *testing.T) {
	c, home := startAgent(t)
	r, w, _ := os.Pipe()
	null, _ := os.Open(os.DevNull)
	code, err := c.Exec(home, []string{"sh", "-c", "id -u; pwd; exit 4"}, nil, null, w, w)
	w.Close()
	b := make([]byte, 200)
	n, _ := r.Read(b)
	// uid 0 in the namespace is the account itself
	if err != nil || code != 4 || strings.TrimSpace(string(b[:n])) != "0\n"+home {
		t.Fatalf("exec %d %v %q", code, err, b[:n])
	}
}

// the agent quits when idle, the next op on a kept connection must still work
func TestAgentReconnect(t *testing.T) {
	c, home := startAgent(t)
	if _, err := c.Stat(home); err != nil {
		t.Fatal(err)
	}
	c.mu.Lock()
	for _, uc := range c.idle {
		uc.Close()
	}
	c.mu.Unlock()
	// the closed one fails, the retry dials again
	if _, err := c.Stat(home); err != nil {
		t.Fatal(err)
	}
}
