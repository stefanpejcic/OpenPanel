package safefile

import (
	"errors"
	"os"
	"path/filepath"
	"testing"
)

// fullDisk has room for only so many bytes in the file
type fullDisk struct {
	*os.File
	room int64
}

func (d fullDisk) WriteAt(p []byte, off int64) (int, error) {
	if over := off + int64(len(p)) - d.room; over > 0 {
		n, _ := d.File.WriteAt(p[:int64(len(p))-over], off)
		return n, errors.New("no space left on device")
	}
	return d.File.WriteAt(p, off)
}

func TestFullDiskKeepsTheOldContent(t *testing.T) {
	path := filepath.Join(t.TempDir(), ".env")
	if err := Write(path, []byte("Port 22\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	before, _ := os.Stat(path)
	if err := Write(path, []byte("x"), 0o644); err != nil {
		t.Fatal(err)
	}
	after, _ := os.Stat(path)
	if b, _ := os.ReadFile(path); string(b) != "x" || !os.SameFile(before, after) || after.Mode().Perm() != 0o600 {
		t.Errorf("%q %v", b, after.Mode())
	}
	os.WriteFile(path, []byte("Port 22\n"), 0o600)
	f, _ := os.OpenFile(path, os.O_RDWR, 0)
	defer f.Close()
	if err := overwrite(fullDisk{f, 10}, []byte("Port 2222\nPermitRootLogin no\n")); err == nil {
		t.Error("no error")
	}
	if b, _ := os.ReadFile(path); string(b) != "Port 22\n" {
		t.Errorf("got %q", b)
	}
}
