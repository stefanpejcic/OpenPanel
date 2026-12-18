package appkit

import (
	"errors"
	"os"
	"path/filepath"
	"sync"
	"testing"
	"time"
)

func tempLockDir(t *testing.T) {
	old := lockBaseDir
	lockBaseDir = t.TempDir() + "/"
	t.Cleanup(func() { lockBaseDir = old })
}

func TestInstallTarget(t *testing.T) {
	for _, c := range [][3]string{
		{"Example.com", "", "example.com"},
		{"example.com", "/", "example.com"},
		{"example.com", "Blog/", "example.com/blog"},
		{"example.com", "a//b/../c", "example.com/a/c"},
		{"example.com/shop", "", "example.com/shop"},
	} {
		if got := InstallTarget(c[0], c[1]); got != c[2] {
			t.Errorf("InstallTarget(%q, %q) = %q, want %q", c[0], c[1], got, c[2])
		}
	}
}

func TestCreateLockFilePerFolder(t *testing.T) {
	tempLockDir(t)

	if err := CreateLockFile("alice", "example.com/blog"); err != nil {
		t.Fatalf("first lock: %v", err)
	}
	// the same folder, the domain root above it and a folder inside it are refused
	for _, target := range []string{"example.com/blog", "example.com", "example.com/blog/wiki"} {
		if err := CreateLockFile("alice", target); !errors.Is(err, ErrInstallInProgress) {
			t.Errorf("lock on %s = %v, want ErrInstallInProgress", target, err)
		}
	}
	// other folders and domains of the same account run at the same time
	for _, target := range []string{"example.com/blog2", "example.com/shop", "other.com"} {
		if err := CreateLockFile("alice", target); err != nil {
			t.Errorf("lock on %s: %v", target, err)
		}
	}
	// a different user is unaffected
	if err := CreateLockFile("bob", "example.com/blog"); err != nil {
		t.Fatalf("other user lock: %v", err)
	}
	if !InstallRunning("alice") {
		t.Fatal("InstallRunning should see alice's locks")
	}
	// releasing lets the next one through
	RemoveLockFile("alice", "example.com/blog")
	if err := CreateLockFile("alice", "example.com/blog"); err != nil {
		t.Fatalf("re-lock after release: %v", err)
	}
}

func TestBeginInstallCountsRunningInstalls(t *testing.T) {
	tempLockDir(t)

	// a plan with room for one more site: only the first of several installs started at once gets it
	errFull := errors.New("full")
	limit := func(running int) error {
		if 9+running >= 10 {
			return errFull
		}
		return nil
	}
	var wg sync.WaitGroup
	var mu sync.Mutex
	started, refused := 0, 0
	for _, target := range []string{"a.com", "b.com", "c.com", "d.com"} {
		wg.Add(1)
		go func(target string) {
			defer wg.Done()
			err := BeginInstall("erin", target, limit)
			mu.Lock()
			defer mu.Unlock()
			switch {
			case err == nil:
				started++
			case errors.Is(err, errFull):
				refused++
			default:
				t.Errorf("%s: %v", target, err)
			}
		}(target)
	}
	wg.Wait()
	if started != 1 || refused != 3 {
		t.Fatalf("started %d and refused %d, want 1 and 3", started, refused)
	}
	// a refused install takes no lock
	if n := len(runningInstalls("erin")); n != 1 {
		t.Fatalf("%d locks held, want 1", n)
	}
}

func TestCreateLockFileTakesOverStaleLock(t *testing.T) {
	tempLockDir(t)

	path := LockFilePath("carol", "example.com")
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte("example.com"), 0o644); err != nil {
		t.Fatal(err)
	}
	stale := time.Now().Add(-installLockStaleAfter - time.Minute)
	if err := os.Chtimes(path, stale, stale); err != nil {
		t.Fatal(err)
	}

	if err := CreateLockFile("carol", "example.com"); err != nil {
		t.Fatalf("stale lock should be taken over, got %v", err)
	}
}

func TestExpireInstallLocks(t *testing.T) {
	tempLockDir(t)

	// the one lock per account of older versions goes away on startup
	old := lockBaseDir + "dave/krompir.lock"
	if err := os.MkdirAll(filepath.Dir(old), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(old, nil, 0o644); err != nil {
		t.Fatal(err)
	}
	if err := CreateLockFile("dave", "example.com"); err != nil {
		t.Fatal(err)
	}
	if n := ExpireInstallLocks(); n != 1 {
		t.Fatalf("expired %d locks, want 1", n)
	}
	if _, err := os.Stat(old); !os.IsNotExist(err) {
		t.Fatalf("old krompir.lock still there: %v", err)
	}
	// still held during the grace, a command of the old install may be running
	if err := CreateLockFile("dave", "example.com"); !errors.Is(err, ErrInstallInProgress) {
		t.Fatalf("lock during the grace = %v, want ErrInstallInProgress", err)
	}
	// a second restart must not make it last longer
	path := LockFilePath("dave", "example.com")
	almost := time.Now().Add(-installLockStaleAfter + time.Second)
	if err := os.Chtimes(path, almost, almost); err != nil {
		t.Fatal(err)
	}
	if n := ExpireInstallLocks(); n != 0 {
		t.Fatalf("second restart touched %d locks, want 0", n)
	}
	gone := time.Now().Add(-installLockStaleAfter - time.Second)
	if err := os.Chtimes(path, gone, gone); err != nil {
		t.Fatal(err)
	}
	if err := CreateLockFile("dave", "example.com"); err != nil {
		t.Fatalf("lock after the grace: %v", err)
	}
}
