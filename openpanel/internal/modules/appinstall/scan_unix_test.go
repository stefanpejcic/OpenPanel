//go:build unix

package appinstall

import (
	"path/filepath"
	"syscall"
	"testing"
	"time"
)

// finishes runs fn and fails the test if it is still blocked after a few seconds
func finishes(t *testing.T, what string, fn func()) {
	t.Helper()
	done := make(chan struct{})
	go func() { fn(); close(done) }()
	select {
	case <-done:
	case <-time.After(3 * time.Second):
		t.Fatalf("%s blocked on a fifo", what)
	}
}

func TestRebuildFlagFifoDoesNotBlock(t *testing.T) {
	vol := scanVolume(t, map[string]string{"example.com/shop/package.json": nextPkg})
	if err := syscall.Mkfifo(filepath.Join(vol, "example.com", "shop", rebuildFlag), 0o644); err != nil {
		t.Fatal(err)
	}
	cmd := buildUnlessBuilt("npm run build", ".next/BUILD_ID") + " && npm start"
	var err error
	finishes(t, "writeRebuildFlag", func() { err = writeRebuildFlag(vol, cmd, "/var/www/html/example.com/shop") })
	if err == nil {
		t.Error("a fifo at the flag's name was accepted")
	}
}

func TestReadSmallFifoDoesNotBlock(t *testing.T) {
	vol := scanVolume(t, nil)
	dir := filepath.Join(vol, "example.com")
	if err := syscall.Mkdir(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := syscall.Mkfifo(filepath.Join(dir, "package.json"), 0o644); err != nil {
		t.Fatal(err)
	}
	var got string
	finishes(t, "readSmall", func() { got = readSmall(dir, "package.json") })
	if got != "" {
		t.Errorf("readSmall on a fifo = %q, want empty", got)
	}
}
