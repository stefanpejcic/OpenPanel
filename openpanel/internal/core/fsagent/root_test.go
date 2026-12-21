package fsagent

import (
	"archive/tar"
	"bytes"
	"compress/gzip"
	"context"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestAgentRoot(t *testing.T) {
	c, home := startAgent(t)
	r := &Root{c: c, dir: home}
	if err := r.MkdirAll("site/sub", 0o755); err != nil {
		t.Fatal(err)
	}
	if err := r.WriteFile("site/sub/x.txt", []byte("x"), 0o644); err != nil {
		t.Fatal(err)
	}
	sub, err := r.OpenRoot("site")
	if err != nil {
		t.Fatal(err)
	}
	if b, err := sub.ReadFile("sub/x.txt"); err != nil || string(b) != "x" {
		t.Fatalf("sub read %q %v", b, err)
	}
	if _, err := sub.Stat("../site"); err == nil {
		t.Fatal(".. was let through")
	}
	var seen []string
	if err := fs.WalkDir(r.FS(), "site", func(p string, _ fs.DirEntry, err error) error { seen = append(seen, p); return err }); err != nil {
		t.Fatal(err)
	}
	if strings.Join(seen, ",") != "site,site/sub,site/sub/x.txt" {
		t.Fatalf("walk %v", seen)
	}
	out, err := c.Output(context.Background(), home+"/site", "ls", "sub")
	if err != nil || strings.TrimSpace(string(out)) != "x.txt" {
		t.Fatalf("output %q %v", out, err)
	}
	var ee *ExitError
	if _, err := c.Output(context.Background(), home, "sh", "-c", "echo no >&2; exit 3"); !errors.As(err, &ee) || ee.Code != 3 || strings.TrimSpace(string(ee.Stderr)) != "no" {
		t.Fatalf("exit %v", err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 300*time.Millisecond)
	defer cancel()
	start := time.Now()
	if _, err := c.Output(ctx, home, "sh", "-c", "sleep 30"); err == nil || time.Since(start) > 5*time.Second {
		t.Fatalf("cancel took %v, %v", time.Since(start), err)
	}
}

func TestAgentExtract(t *testing.T) {
	c, home := startAgent(t)
	var buf bytes.Buffer
	gz := gzip.NewWriter(&buf)
	tw := tar.NewWriter(gz)
	for i := 0; i < 500; i++ {
		body := strings.Repeat("x", i)
		tw.WriteHeader(&tar.Header{Name: fmt.Sprintf("wp/d%d/f%d.php", i%20, i), Mode: 0o644, Size: int64(len(body)), Typeflag: tar.TypeReg})
		tw.Write([]byte(body))
	}
	tw.Close()
	gz.Close()
	p := filepath.Join(t.TempDir(), "a.tgz")
	os.WriteFile(p, buf.Bytes(), 0o644)
	f, _ := os.Open(p)
	defer f.Close()
	n, err := c.Extract(context.Background(), f, home+"/site", "tgz", 1, 0)
	if err != nil || n != 124750 {
		t.Fatalf("extract %d %v", n, err)
	}
	if b, err := os.ReadFile(home + "/site/d3/f3.php"); err != nil || string(b) != "xxx" {
		t.Fatalf("file %q %v", b, err)
	}
	f.Seek(0, 0)
	if _, err := c.Extract(context.Background(), f, home+"/small", "tgz", 1, 100); !errors.Is(err, ErrTooLarge) {
		t.Fatalf("cap: %v", err)
	}
}
