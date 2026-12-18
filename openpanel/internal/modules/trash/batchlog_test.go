package trash

import (
	"strings"
	"testing"
)

func TestTrashLogLines(t *testing.T) {
	if got, want := restoreLogLine([]string{"/d/a"}, "File Manager"), "restored /d/a from Trash using File Manager"; got != want {
		t.Errorf("got %q, want %q", got, want)
	}
	if got, want := restoreLogLine([]string{"/d/a", "/d/b"}, "Restore All"), "restored 2 items from Trash using Restore All: /d/a, /d/b"; got != want {
		t.Errorf("got %q, want %q", got, want)
	}
	if got, want := trashDeleteLogLine("directory", []string{"/t/a"}), "permanently deleted directory /t/a using File Manager"; got != want {
		t.Errorf("got %q, want %q", got, want)
	}
	if got, want := trashDeleteLogLine("file", []string{"/t/a", "/t/b"}), "permanently deleted 2 items from Trash using File Manager: /t/a, /t/b"; got != want {
		t.Errorf("got %q, want %q", got, want)
	}
}

func TestCleanTrashName(t *testing.T) {
	if got, err := cleanTrashName("../../etc/passwd"); err != nil || got != "passwd" {
		t.Errorf("cleanTrashName = %q, %v", got, err)
	}
	for _, bad := range []string{"", ".", "/", "..", "../..", "a/..", "../"} {
		if got, err := cleanTrashName(bad); err == nil {
			t.Errorf("cleanTrashName(%q) = %q, want an error", bad, got)
		}
	}
}

func TestDeleteTrashKeepsBookkeeping(t *testing.T) {
	for _, name := range []string{".trash_restore", "x/.trash_restore"} {
		if _, _, err := deleteTrashOne("nosuchuser", name); err == nil || !strings.Contains(err.Error(), "not allowed") {
			t.Errorf("deleteTrashOne(%q) = %v", name, err)
		}
	}
}
