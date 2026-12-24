package git

import (
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/core/fsagent"
)

// a git dir root made is 0700, the panel has to get it handed over before it can open it
func TestOpenAccountStoreHandsOverRootDir(t *testing.T) {
	oldRoot, oldBy, oldDir := rootOverride, gitDirByRoot, fsagent.Dir
	t.Cleanup(func() { rootOverride, gitDirByRoot, fsagent.Dir = oldRoot, oldBy, oldDir })
	fsagent.Dir = t.TempDir()
	calls := 0
	gitDirByRoot = func(string) error { calls++; return nil }

	// a closed dir of the account itself isn't root's, nobody is asked for it
	rootOverride = t.TempDir()
	if err := os.Mkdir(filepath.Join(rootOverride, "alice"), 0); err != nil {
		t.Fatal(err)
	}
	if os.Geteuid() == 0 {
		t.Skip("root can open everything")
	}
	if _, err := openAccountStore("alice"); !errors.Is(err, fs.ErrPermission) || calls != 0 {
		t.Fatalf("err %v, %d handovers", err, calls)
	}

	// /root is the one dir every system has that only root can open
	if f, err := os.Open("/root"); err == nil {
		_ = f.Close()
		t.Skip("/root is open to everyone here")
	}
	rootOverride = "/"
	if _, err := openAccountStore("root"); !errors.Is(err, fs.ErrPermission) || calls != 1 {
		t.Fatalf("err %v, %d handovers", err, calls)
	}
	gitDirByRoot = func(string) error { return errors.New("broker down") }
	if _, err := openAccountStore("root"); err == nil || err.Error() != "broker down" {
		t.Fatalf("got %v", err)
	}
}
