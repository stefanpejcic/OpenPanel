package backups

import (
	"context"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// fakeDB is one account database the restore hooks read and write
type fakeDB struct {
	exists   bool
	content  string
	saveErr  error
	failWith map[string]error // dump content -> error replaceDB returns after wiping the db
	free     uint64
	saves    int
	replaces []string
	tmp      string
}

func useFakeDB(t *testing.T, db *fakeDB) {
	db.tmp = t.TempDir()
	t.Setenv("TMPDIR", db.tmp)
	origSize, origSave, origReplace, origFree := currentDBSize, saveCurrentDB, replaceDB, freeSpaceUnder
	t.Cleanup(func() {
		currentDBSize, saveCurrentDB, replaceDB, freeSpaceUnder = origSize, origSave, origReplace, origFree
	})
	currentDBSize = func(context.Context, string, string, string) (int64, bool, error) {
		return int64(len(db.content)), db.exists, nil
	}
	saveCurrentDB = func(_ context.Context, _, _, _ string, w io.Writer) error {
		db.saves++
		if db.saveErr != nil {
			io.WriteString(w, "half a dump")
			return db.saveErr
		}
		_, err := io.WriteString(w, db.content)
		return err
	}
	replaceDB = func(ctx context.Context, _, _, _ string, dump io.Reader) error {
		if err := ctx.Err(); err != nil {
			db.content = "partial"
			return err
		}
		b, _ := io.ReadAll(dump)
		db.replaces = append(db.replaces, string(b))
		db.exists = true
		if err := db.failWith[string(b)]; err != nil {
			var de *dropError
			if errors.As(err, &de) {
				return err
			}
			db.content = "partial"
			return err
		}
		db.content = string(b)
		return nil
	}
	freeSpaceUnder = func(string) (uint64, bool) {
		if db.free == 0 {
			return 1 << 40, true
		}
		return db.free, true
	}
}

func leftovers(t *testing.T, dir string) []string {
	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	var names []string
	for _, e := range entries {
		names = append(names, e.Name())
	}
	return names
}

func TestRestoreSafelyNewDatabaseSkipsCopy(t *testing.T) {
	db := &fakeDB{}
	useFakeDB(t, db)
	if err := restoreDumpSafely(context.Background(), "u", "mysql", "shop", strings.NewReader("new")); err != nil {
		t.Fatal(err)
	}
	if db.saves != 0 || len(db.replaces) != 1 || db.content != "new" {
		t.Errorf("saves=%d replaces=%q content=%q", db.saves, db.replaces, db.content)
	}
}

func TestRestoreSafelySuccessCleansUp(t *testing.T) {
	db := &fakeDB{exists: true, content: "old"}
	useFakeDB(t, db)
	if err := restoreDumpSafely(context.Background(), "u", "mysql", "shop", strings.NewReader("new")); err != nil {
		t.Fatal(err)
	}
	if db.saves != 1 || len(db.replaces) != 1 || db.content != "new" {
		t.Errorf("saves=%d replaces=%q content=%q", db.saves, db.replaces, db.content)
	}
	if left := leftovers(t, db.tmp); len(left) != 0 {
		t.Errorf("safety copy left behind: %v", left)
	}
}

func TestRestoreSafelyFailurePutsOldBack(t *testing.T) {
	for _, engine := range []string{"mysql", "postgres"} {
		db := &fakeDB{exists: true, content: "old", failWith: map[string]error{"broken": errors.New("ERROR 1064 at line 9")}}
		useFakeDB(t, db)
		err := restoreDumpSafely(context.Background(), "u", engine, "shop", strings.NewReader("broken"))
		if err == nil || !strings.Contains(err.Error(), "ERROR 1064") || !strings.Contains(err.Error(), "put back") {
			t.Fatalf("%s: err = %v", engine, err)
		}
		if db.content != "old" || len(db.replaces) != 2 || db.replaces[1] != "old" {
			t.Errorf("%s: content=%q replaces=%q", engine, db.content, db.replaces)
		}
		if left := leftovers(t, db.tmp); len(left) != 0 {
			t.Errorf("%s: safety copy left behind: %v", engine, left)
		}
	}
}

func TestRestoreSafelyCopyFailsLeavesDatabaseAlone(t *testing.T) {
	db := &fakeDB{exists: true, content: "old", saveErr: errors.New("mysqldump: Got errno 28 on write")}
	useFakeDB(t, db)
	err := restoreDumpSafely(context.Background(), "u", "mysql", "shop", strings.NewReader("new"))
	if err == nil || !strings.Contains(err.Error(), "nothing was changed") || !strings.Contains(err.Error(), "errno 28") {
		t.Fatalf("err = %v", err)
	}
	if len(db.replaces) != 0 || db.content != "old" {
		t.Errorf("db touched: replaces=%q content=%q", db.replaces, db.content)
	}
	if left := leftovers(t, db.tmp); len(left) != 0 {
		t.Errorf("half a copy left behind: %v", left)
	}
}

func TestRestoreSafelyNotEnoughSpace(t *testing.T) {
	db := &fakeDB{exists: true, content: "old", free: 1024}
	useFakeDB(t, db)
	err := restoreDumpSafely(context.Background(), "u", "mysql", "shop", strings.NewReader("new"))
	if err == nil || !strings.Contains(err.Error(), "not enough free disk space") {
		t.Fatalf("err = %v", err)
	}
	if db.saves != 0 || len(db.replaces) != 0 {
		t.Errorf("saves=%d replaces=%q", db.saves, db.replaces)
	}
}

func TestRestoreSafelyRollbackFailsKeepsCopy(t *testing.T) {
	for _, homeOK := range []bool{true, false} {
		db := &fakeDB{exists: true, content: "old", failWith: map[string]error{"broken": errors.New("lost connection"), "old": errors.New("disk full")}}
		useFakeDB(t, db)
		home := t.TempDir()
		orig := keptCopyDir
		keptCopyDir = func(string) string { return filepath.Join(home, "db-restore-copies") }
		marker := "kept at "
		if !homeOK {
			// a file where the folder should be, so the move fails and the copy stays in /tmp
			os.WriteFile(filepath.Join(home, "db-restore-copies"), nil, 0o600)
			marker = "kept in the panel container at "
		}
		err := restoreDumpSafely(context.Background(), "u", "mysql", "shop", strings.NewReader("broken"))
		keptCopyDir = orig
		if err == nil || !strings.Contains(err.Error(), "lost connection") || !strings.Contains(err.Error(), "disk full") {
			t.Fatalf("homeOK=%v: err = %v", homeOK, err)
		}
		i := strings.Index(err.Error(), marker)
		if i < 0 {
			t.Fatalf("homeOK=%v: no path in %v", homeOK, err)
		}
		path := err.Error()[i+len(marker):]
		if b, readErr := os.ReadFile(path); readErr != nil || string(b) != "old" {
			t.Errorf("homeOK=%v: kept copy %s = %q, %v", homeOK, path, b, readErr)
		}
		if homeOK {
			if !strings.HasPrefix(path, home) {
				t.Errorf("copy kept at %s, want it under the home", path)
			}
			if left := leftovers(t, db.tmp); len(left) != 0 {
				t.Errorf("copy also left in tmp: %v", left)
			}
		}
	}
}

func TestRestoreSafelyDropRefusedChangesNothing(t *testing.T) {
	db := &fakeDB{exists: true, content: "old", failWith: map[string]error{"new": &dropError{errors.New(`database "shop" is being accessed by other users`)}}}
	useFakeDB(t, db)
	err := restoreDumpSafely(context.Background(), "u", "postgres", "shop", strings.NewReader("new"))
	if err == nil || !strings.Contains(err.Error(), "nothing was changed") || !strings.Contains(err.Error(), "other users") || strings.Contains(err.Error(), "put back") {
		t.Fatalf("err = %v", err)
	}
	if db.content != "old" || len(db.replaces) != 1 {
		t.Errorf("content=%q replaces=%q", db.content, db.replaces)
	}
	if left := leftovers(t, db.tmp); len(left) != 0 {
		t.Errorf("safety copy left behind: %v", left)
	}
}

func TestRestoreSafelyCancelledStillPutsOldBack(t *testing.T) {
	db := &fakeDB{exists: true, content: "old"}
	useFakeDB(t, db)
	ctx, cancel := context.WithCancel(context.Background())
	save := saveCurrentDB
	saveCurrentDB = func(c context.Context, u, e, d string, w io.Writer) error {
		defer cancel()
		return save(c, u, e, d, w)
	}
	err := restoreDumpSafely(ctx, "u", "mysql", "shop", strings.NewReader("new"))
	if err == nil || !strings.Contains(err.Error(), "put back the way it was") {
		t.Fatalf("err = %v", err)
	}
	if db.content != "old" {
		t.Errorf("content = %q, want the old database back", db.content)
	}
}

func TestClientErrorLine(t *testing.T) {
	psql := "psql:<stdin>:3: ERROR:  syntax error at or near \"THIS\"\nLINE 1: THIS IS NOT SQL;\n        ^"
	mysql := "ERROR 1064 (42000) at line 3: You have an error in your SQL syntax"
	for in, want := range map[string]string{
		psql:                 `psql:<stdin>:3: ERROR:  syntax error at or near "THIS"`,
		mysql:                mysql,
		"warning\nsomething": "something",
	} {
		if got := clientErrorLine(in); got != want {
			t.Errorf("clientErrorLine(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestHumanBytes(t *testing.T) {
	for n, want := range map[uint64]string{512: "512 B", 2048: "2.0 KiB", 300 << 20: "300.0 MiB", 3 << 30: "3.0 GiB"} {
		if got := humanBytes(n); got != want {
			t.Errorf("humanBytes(%d) = %q, want %q", n, got, want)
		}
	}
}
