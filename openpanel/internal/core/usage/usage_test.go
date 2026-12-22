package usage

import (
	"encoding/json"
	"os"
	"path/filepath"
	"sync"
	"testing"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

func setup(t *testing.T) (home string) {
	t.Helper()
	old, oldHome := Dir, homeDir
	Dir = filepath.Join(t.TempDir(), "usage")
	home = t.TempDir()
	homeDir = home + "/"
	undo := tenantfs.SetHomeRootForTest(home)
	t.Cleanup(func() { Dir, homeDir = old, oldHome; undo() })
	return home
}

func readDay(t *testing.T, date string) Day {
	t.Helper()
	b, err := os.ReadFile(filepath.Join(Dir, date+".json"))
	if err != nil {
		t.Fatal(err)
	}
	var d Day
	if err := json.Unmarshal(b, &d); err != nil {
		t.Fatal(err)
	}
	return d
}

func today() string { return time.Now().Format(time.DateOnly) }

func TestNothingIsCountedWhileOff(t *testing.T) {
	setup(t)
	Record("dns", 7, "alice", "session", Count{1, 0, 0})
	c.flush()
	if _, err := os.Stat(Dir); !os.IsNotExist(err) {
		t.Fatalf("usage folder was made while stats are off: %v", err)
	}
}

func TestCountsAddUp(t *testing.T) {
	setup(t)
	stop := Start()
	Record("dns", 7, "alice", "session", Count{1, 1, 0})
	Record("dns", 7, "alice", "session", Count{1, 0, 0})
	c.flush()
	Record("dns", 7, "alice", "mcp_token", Count{1, 0, 1})
	Record("git", 9, "bob", "session", Count{1, 0, 0})
	Record("", 9, "bob", "session", Count{1, 0, 0})
	Record("git", 0, "", "session", Count{1, 0, 0})
	stop()

	d := readDay(t, today())
	if got := d["dns"]["7"]["session"]; got != (Count{2, 1, 0}) {
		t.Errorf("dns by session = %v", got)
	}
	if got := d["dns"]["7"]["mcp_token"]; got != (Count{1, 0, 1}) {
		t.Errorf("dns by token = %v", got)
	}
	if got := d["git"]["9"]["session"]; got != (Count{1, 0, 0}) || len(d) != 2 || len(d["git"]) != 1 {
		t.Errorf("git = %v, all = %v", got, d)
	}
	if Enabled() {
		t.Error("still counting after stop")
	}
}

// during an update the old and the new panel both write
func TestTwoWritersLoseNothing(t *testing.T) {
	setup(t)
	var wg sync.WaitGroup
	for range 2 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for range 50 {
				d := Day{}
				d.add("dns", "7", "session", Count{1, 0, 0})
				if err := addToFile("2026-12-21", d); err != nil {
					t.Error(err)
				}
			}
		}()
	}
	wg.Wait()
	if got := readDay(t, "2026-12-21")["dns"]["7"]["session"][0]; got != 100 {
		t.Fatalf("got %d uses, want 100", got)
	}
}

func TestOptOut(t *testing.T) {
	home := setup(t)
	if err := os.Mkdir(filepath.Join(home, "alice"), 0o755); err != nil {
		t.Fatal(err)
	}
	stop := Start()
	defer stop()
	Record("dns", 7, "alice", "session", Count{1, 0, 0})
	if err := SetOptOut("alice", true); err != nil {
		t.Fatal(err)
	}
	if !OptedOut("alice") || OptedOut("bob") {
		t.Fatal("wrong opt out state")
	}
	Record("dns", 7, "alice", "session", Count{1, 0, 0})
	if err := SetOptOut("alice", false); err != nil {
		t.Fatal(err)
	}
	if err := SetOptOut("alice", false); err != nil {
		t.Fatalf("opting in twice: %v", err)
	}
	Record("dns", 7, "alice", "session", Count{1, 0, 0})
	c.flush()
	if got := readDay(t, today())["dns"]["7"]["session"][0]; got != 2 {
		t.Fatalf("got %d uses, want 2 without the one made while opted out", got)
	}
}

func TestOldDaysAreRemoved(t *testing.T) {
	setup(t)
	d := Day{}
	d.add("dns", "7", "session", Count{1, 0, 0})
	for _, date := range []string{"2026-09-01", "2026-09-22", "2026-12-21"} {
		if err := addToFile(date, d); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := os.Stat(filepath.Join(Dir, "2026-09-01.json")); !os.IsNotExist(err) {
		t.Error("a file older than 90 days is still there")
	}
	readDay(t, "2026-09-22")
}

func TestBrokenFileStartsOver(t *testing.T) {
	setup(t)
	if err := os.MkdirAll(Dir, 0o750); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(Dir, "2026-12-21.json"), []byte(`{"dns":`), 0o640); err != nil {
		t.Fatal(err)
	}
	d := Day{}
	d.add("dns", "7", "session", Count{1, 0, 0})
	if err := addToFile("2026-12-21", d); err != nil {
		t.Fatal(err)
	}
	if got := readDay(t, "2026-12-21")["dns"]["7"]["session"][0]; got != 1 {
		t.Fatalf("got %d", got)
	}
}
