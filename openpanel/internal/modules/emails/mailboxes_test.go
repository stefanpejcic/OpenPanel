package emails

import (
	"os"
	"path/filepath"
	"testing"
)

func mkMail(t *testing.T, dir string, files map[string]string) {
	t.Helper()
	for p, c := range files {
		full := filepath.Join(dir, p)
		if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(full, []byte(c), 0o644); err != nil {
			t.Fatal(err)
		}
	}
}

func TestMailboxesListAndDelete(t *testing.T) {
	store := t.TempDir()
	old := baseMailPath
	baseMailPath = store
	t.Cleanup(func() { baseMailPath = old })

	mkMail(t, store, map[string]string{
		"example.com/info/cur/1":    "hello",
		"example.com/old/cur/1":     "0123456789",
		"example.com/.hidden/cur/1": "x",
		"other.net/boss/cur/1":      "secret",
	})
	// symlinked mailbox pointing at another domain's mail
	if err := os.Symlink(filepath.Join(store, "other.net", "boss"), filepath.Join(store, "example.com", "link")); err != nil {
		t.Fatal(err)
	}

	have := map[string]bool{"info@example.com": true, "boss@other.net": true}
	list := listMailboxes("ctx", []string{"example.com"}, have)
	if len(list) != 2 || list[0].Address != "old@example.com" || list[0].HasAccount || list[0].Bytes != 10 || !list[1].HasAccount {
		t.Fatalf("list: %+v", list)
	}

	mine := map[string]bool{"example.com": true}
	for _, addr := range []string{"info@example.com", "boss@other.net", "link@example.com", "../other.net@example.com", "x@../other.net", ".hidden@example.com", "nope@example.com"} {
		if err := deleteMailboxData("ctx", addr, mine, have); err == nil {
			t.Errorf("%s was deleted", addr)
		}
	}
	if _, err := os.Stat(filepath.Join(store, "other.net", "boss", "cur", "1")); err != nil {
		t.Fatal("other domain's mail is gone")
	}
	if err := deleteMailboxData("ctx", "OLD@example.com", mine, have); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(store, "example.com", "old")); !os.IsNotExist(err) {
		t.Fatal("old@example.com still there")
	}
}
