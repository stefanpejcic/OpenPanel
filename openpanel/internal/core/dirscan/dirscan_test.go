package dirscan

import (
	"context"
	"net/http/httptest"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

const home = "/home/u"

func fake(calls *atomic.Int32, lines ...string) *Scanner {
	return newScanner(func(context.Context, string, string, Kind) []byte {
		calls.Add(1)
		return []byte(strings.Join(lines, "\x00") + "\x00")
	})
}

func TestOneScanAnswersSubfolders(t *testing.T) {
	var calls atomic.Int32
	s := fake(&calls, "5\t./a/b/x", "20\t./a/b", "30\t./a", "2\t./a b\n", "1\t./ab", "40\t.")
	get := func(p string) Result {
		t.Helper()
		res, ready := s.Folder(t.Context(), Size, home, p, PageAge, 0)
		if !ready {
			t.Fatalf("%s not ready", p)
		}
		return res
	}
	top := get(home)
	if top.Total != 40 || len(top.Entries) != 3 || top.Entries[0] != (Entry{"a", 30}) || top.Entries[1].Name != "a b\n" {
		t.Fatalf("home: %+v", top)
	}
	if r := get(home + "/a"); len(r.Entries) != 1 || r.Entries[0] != (Entry{"b", 20}) || r.Total != 30 {
		t.Fatalf("a: %+v", r)
	}
	if r := get(home + "/ab"); len(r.Entries) != 0 || r.Total != 1 {
		t.Fatalf("ab: %+v", r)
	}
	if n := calls.Load(); n != 1 {
		t.Fatalf("%d scans, want 1", n)
	}
	// made after the scan, or deeper than it reaches
	get(home + "/new")
	if n := calls.Load(); n != 2 {
		t.Fatalf("%d scans after a new folder, want 2", n)
	}
	// the other page counts on its own
	s.Folder(t.Context(), Inodes, home, home, PageAge, 0)
	if n := calls.Load(); n != 3 {
		t.Fatalf("%d scans, want 3", n)
	}
}

func TestRefresh(t *testing.T) {
	var calls atomic.Int32
	s := fake(&calls, "1\t./a", "2\t.")
	s.Folder(t.Context(), Size, home, home, PageAge, 0)
	s.Refresh(Size, home+"/a")
	s.Folder(t.Context(), Size, home, home, PageAge, 0)
	if n := calls.Load(); n != 1 {
		t.Fatalf("a scan that just finished was thrown away, %d scans", n)
	}
	s.scans[Size][home].at = time.Now().Add(-time.Minute)
	s.Refresh(Size, home+"/a")
	s.Folder(t.Context(), Size, home, home, PageAge, 0)
	if n := calls.Load(); n != 2 {
		t.Fatalf("reload didn't count again, %d scans", n)
	}
	s.scans[Size][home].at = time.Now().Add(-time.Minute)
	s.Folder(t.Context(), Size, home, home, APIAge, 0)
	if n := calls.Load(); n != 3 {
		t.Fatalf("the API got an old scan, %d scans", n)
	}
}

func TestSlowScanIsSharedAndLimited(t *testing.T) {
	var calls, running, most atomic.Int32
	release := make(chan struct{})
	s := newScanner(func(ctx context.Context, _, _ string, _ Kind) []byte {
		calls.Add(1)
		if n := running.Add(1); n > most.Load() {
			most.Store(n)
		}
		defer running.Add(-1)
		<-release
		if ctx.Err() != nil {
			return nil
		}
		return []byte("3\t.\x00")
	})
	ctx, cancel := context.WithCancel(t.Context())
	for range 3 {
		if _, ready := s.Folder(ctx, Size, home, home, PageAge, 5*time.Millisecond); ready {
			t.Fatal("ready before du finished")
		}
	}
	cancel() // the visitor left
	for i := range 4 {
		s.Folder(t.Context(), Size, home, "/home/x"+strconv.Itoa(i), PageAge, 5*time.Millisecond)
	}
	close(release)
	if res, ready := s.Folder(t.Context(), Size, home, home, PageAge, time.Second); !ready || res.Total != 3 {
		t.Fatalf("got %+v ready=%v", res, ready)
	}
	for i := range 4 {
		s.Folder(t.Context(), Size, home, "/home/x"+strconv.Itoa(i), PageAge, time.Second)
	}
	if calls.Load() != 5 || most.Load() > maxParallel {
		t.Fatalf("%d scans, %d at once", calls.Load(), most.Load())
	}
}

func TestPanicDoesNotHang(t *testing.T) {
	s := newScanner(func(context.Context, string, string, Kind) []byte { panic("boom") })
	if res, ready := s.Folder(t.Context(), Size, home, home, PageAge, time.Second); !ready || len(res.Entries) != 0 {
		t.Fatalf("got %+v ready=%v", res, ready)
	}
}

func TestTrimDropsDeepLevels(t *testing.T) {
	deep := strings.Repeat("1\t./a/b/"+strings.Repeat("c", 200)+"\x00", 12000)
	out, depth := trim([]byte("9\t./a\x00"+deep+"9\t.\x00"), 6)
	if depth != 2 || len(out) > maxKept {
		t.Fatalf("depth %d, %d bytes", depth, len(out))
	}
	s := &scan{root: home, depth: depth, out: out}
	if _, ok := s.folder(home); !ok {
		t.Error("the top level is gone")
	}
	if _, ok := s.folder(home + "/a/b"); ok {
		t.Error("a level that was dropped is shown as empty")
	}
}

// the numbers have to stay what du -sh printed
func TestHumanKBLikeDu(t *testing.T) {
	for kb, want := range map[int64]string{0: "0", 4: "4.0K", 10: "10K", 940: "940K", 1023: "1023K", 1024: "1.0M", 1500: "1.5M", 10239: "10M", 24000: "24M", 7549747: "7.2G", 1048575: "1.0G"} {
		if got := HumanKB(kb); got != want {
			t.Errorf("HumanKB(%d) = %s, want %s", kb, got, want)
		}
	}
}

func TestShare(t *testing.T) {
	for _, c := range []struct {
		v, total int64
		want     string
	}{{0, 10, "0%"}, {1, 1000, "<1%"}, {1, 2, "50%"}, {5, 0, "0%"}, {9, 3, "100%"}} {
		if _, got := Share(c.v, c.total); got != c.want {
			t.Errorf("Share(%d, %d) = %s, want %s", c.v, c.total, got, c.want)
		}
	}
}

func TestIsReload(t *testing.T) {
	r := httptest.NewRequest("GET", "/disk-usage/", nil)
	if IsReload(r) {
		t.Error("a link is not a reload")
	}
	r.Header.Set("Cache-Control", "max-age=0")
	if !IsReload(r) {
		t.Error("reload not seen")
	}
}

func TestRealDu(t *testing.T) {
	if out, err := exec.Command("du", "--version").Output(); err != nil || !strings.Contains(string(out), "GNU") {
		t.Skip("no GNU du")
	}
	dir := t.TempDir()
	if err := exec.Command("sh", "-c", `mkdir -p "$1/a/b" "$1/ c" && touch "$1/a/1" "$1/a/b/2"`, "sh", dir).Run(); err != nil {
		t.Fatal(err)
	}
	res, _ := newScanner(runDu).Folder(t.Context(), Inodes, filepath.Dir(dir), dir, PageAge, 0)
	if res.Total != 6 || len(res.Entries) != 2 || res.Entries[0] != (Entry{"a", 4}) || res.Entries[1] != (Entry{" c", 1}) {
		t.Fatalf("got %+v", res)
	}
}
