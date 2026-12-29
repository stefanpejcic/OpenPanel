package appinstall

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/appdeploy"
)

var (
	commitA = strings.Repeat("a", 40)
	commitB = strings.Repeat("b", 40)
)

// fakeApp plays a container: up says how it behaves on a commit, after how long
type fakeApp struct {
	t         *testing.T
	root      string
	clock     time.Time
	started   time.Time
	newest    string
	up        func(commit string, since time.Duration) (h appHealth, crashes int)
	recreates int
	// broken is a commit whose build fails, the container then idles
	broken  string
	onSleep func()
}

func up(status int) appHealth {
	return appHealth{Container: "running", Listening: true, HTTPStatus: status}
}

var building = appHealth{Container: "running"}

func (f *fakeApp) file(name string) string {
	b, _ := os.ReadFile(filepath.Join(f.root, name))
	return strings.TrimSpace(string(b))
}

func (f *fakeApp) put(name, text string) {
	p := filepath.Join(f.root, name)
	if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
		f.t.Fatal(err)
	}
	if err := os.WriteFile(p, []byte(text+"\n"), 0o644); err != nil {
		f.t.Fatal(err)
	}
}

// start does what the start command does with the marks
func (f *fakeApp) start() {
	f.started = f.clock
	head := f.newest
	if f.file(".git/op-bad") == head && f.file(".git/refs/op/good") != "" {
		head = f.file(".git/refs/op/good")
	}
	f.put(".git/refs/heads/master", head)
}

func (f *fakeApp) look() (appHealth, int) {
	return f.up(f.file(".git/refs/heads/master"), f.clock.Sub(f.started))
}

func newFakeApp(t *testing.T, running string) (*fakeApp, *restartCheck) {
	f := &fakeApp{t: t, root: t.TempDir(), clock: time.Now()}
	f.put(".git/HEAD", "ref: refs/heads/master")
	f.put(".git/refs/heads/master", running)
	f.put(".git/op-built", running)
	return f, &restartCheck{dir: appdeploy.At("nobody", f.root), canProbe: true, lock: &sync.Mutex{}, ops: restartOps{
		probe:    func(context.Context) appHealth { h, _ := f.look(); return h },
		crashes:  func(context.Context) int { _, n := f.look(); return n },
		recreate: func(context.Context) ([]byte, error) { f.recreates++; f.start(); return nil, nil },
		buildFailed: func() bool {
			return f.broken != "" && f.file(".git/refs/heads/master") == f.broken && f.clock.Sub(f.started) >= time.Minute
		},
		logs: func(context.Context) []string { return []string{"npm error"} },
		now:  func() time.Time { return f.clock },
		sleep: func(d time.Duration) {
			f.clock = f.clock.Add(d)
			if f.onSleep != nil {
				f.onSleep()
			}
		},
	}}
}

// deploy restarts the app with newest pushed and lets the check finish
func (f *fakeApp) deploy(c *restartCheck, newest string) appdeploy.State {
	c.begin(context.Background())
	f.newest = newest
	f.start()
	c.run(context.Background())
	s, _ := c.dir.Load()
	return s
}

func TestRestartCheckGoodCommit(t *testing.T) {
	f, c := newFakeApp(t, commitA)
	f.up = func(commit string, since time.Duration) (appHealth, int) {
		if commit == commitB && since < 4*time.Minute {
			return building, 0
		}
		return up(200), 0
	}
	s := f.deploy(c, commitB)
	if s.Status != appdeploy.OK || s.Commit != commitB || f.recreates != 0 {
		t.Errorf("a slow but good build: %+v, recreated %d times", s, f.recreates)
	}
	if got := c.dir.LastGood(); got != commitB {
		t.Errorf("last good = %s, want the new commit", got)
	}
}

func TestRestartCheckGoesBack(t *testing.T) {
	broken := map[string]struct {
		reason string
		up     func(since time.Duration) (appHealth, int)
	}{
		"build fails in a loop": {appdeploy.Crashed, func(since time.Duration) (appHealth, int) { return building, int(since / (40 * time.Second)) }},
		"crashes at once":       {appdeploy.Crashed, func(since time.Duration) (appHealth, int) { return building, int(since / time.Second) }},
		"answers 500":           {appdeploy.ServerError, func(time.Duration) (appHealth, int) { return up(500), 0 }},
		"never answers":         {appdeploy.NoAnswer, func(time.Duration) (appHealth, int) { return building, 0 }},
		"answers, then crashes": {appdeploy.Crashed, func(since time.Duration) (appHealth, int) {
			if since%(10*time.Second) == 5*time.Second {
				return up(200), int(since / (10 * time.Second))
			}
			return building, int(since / (10 * time.Second))
		}},
	}
	for name, b := range broken {
		t.Run(name, func(t *testing.T) {
			f, c := newFakeApp(t, commitA)
			f.up = func(commit string, since time.Duration) (appHealth, int) {
				if commit == commitB {
					return b.up(since)
				}
				return up(404), 0
			}
			s := f.deploy(c, commitB)
			if s.Status != appdeploy.RolledBack || s.Reason != b.reason || s.Commit != commitB || s.LastGood != commitA || len(s.Logs) == 0 || s.FinishedAt == nil {
				t.Errorf("state = %+v", s)
			}
			if f.recreates != 1 || c.dir.Head() != commitA {
				t.Errorf("recreated %d times, running %s", f.recreates, c.dir.Head())
			}
			if f.file(".git/op-built") != "" {
				t.Error("the old commit has to be built again, the failed build may have left half its output")
			}
			// a reboot must not bring the broken commit back, a new push must get through
			if f.start(); c.dir.Head() != commitA {
				t.Error("a plain container start took the broken commit")
			}
			fixed := strings.Repeat("c", 40)
			f.newest = fixed
			if f.start(); c.dir.Head() != fixed {
				t.Error("a pushed fix was not picked up")
			}
			// pressing restart gives the same commit another try
			f.newest = commitB
			f.start()
			c.begin(context.Background())
			if f.start(); c.dir.Head() != commitB {
				t.Error("restart didn't try the commit again")
			}
		})
	}
}

func TestRestartCheckLeavesItAlone(t *testing.T) {
	never := func(string, time.Duration) (appHealth, int) { return building, 0 }
	t.Run("same commit", func(t *testing.T) {
		f, c := newFakeApp(t, commitA)
		f.put(".git/refs/op/good", commitA)
		f.up = never
		if s := f.deploy(c, commitA); s.Status != appdeploy.Failed || f.recreates != 0 {
			t.Errorf("state = %+v, recreated %d times", s, f.recreates)
		}
	})
	t.Run("no working commit known", func(t *testing.T) {
		f, c := newFakeApp(t, commitA)
		f.up = never
		if s := f.deploy(c, commitB); s.Status != appdeploy.Failed || f.recreates != 0 {
			t.Errorf("state = %+v, recreated %d times", s, f.recreates)
		}
	})
	t.Run("both fail", func(t *testing.T) {
		f, c := newFakeApp(t, commitA)
		f.put(".git/refs/op/good", commitA)
		f.up = func(string, time.Duration) (appHealth, int) { return up(502), 0 }
		s := f.deploy(c, commitB)
		if s.Status != appdeploy.RollbackFailed || f.recreates != 1 || f.file(".git/op-bad") != "" {
			t.Errorf("state = %+v, recreated %d times, bad %q", s, f.recreates, f.file(".git/op-bad"))
		}
	})
	t.Run("two crashes while the database starts", func(t *testing.T) {
		f, c := newFakeApp(t, commitA)
		f.up = func(commit string, since time.Duration) (appHealth, int) {
			if commit == commitA {
				return up(200), 0
			}
			if since < 12*time.Second {
				return building, int(since / (3 * time.Second))
			}
			return up(200), 4
		}
		if s := f.deploy(c, commitB); s.Status != appdeploy.OK || f.recreates != 0 {
			t.Errorf("state = %+v, recreated %d times", s, f.recreates)
		}
	})
	t.Run("stopped meanwhile", func(t *testing.T) {
		f, c := newFakeApp(t, commitA)
		f.up = func(commit string, since time.Duration) (appHealth, int) {
			if commit == commitA {
				return up(200), 0
			}
			return appHealth{Container: "not_found"}, 0
		}
		if s := f.deploy(c, commitB); s.ID != "" || f.recreates != 0 {
			t.Errorf("state = %+v, recreated %d times, a stopped app was started", s, f.recreates)
		}
	})
	t.Run("another restart took over", func(t *testing.T) {
		f, c := newFakeApp(t, commitA)
		f.put(".git/refs/op/good", commitA)
		f.up = never
		n := 0
		f.onSleep = func() {
			if n++; n == 3 {
				_ = c.dir.Save(appdeploy.State{ID: "other", Status: appdeploy.Checking, StartedAt: time.Now()})
			}
		}
		if s := f.deploy(c, commitB); s.ID != "other" || s.Status != appdeploy.Checking || f.recreates != 0 {
			t.Errorf("state = %+v, recreated %d times", s, f.recreates)
		}
	})
	t.Run("no port", func(t *testing.T) {
		f, c := newFakeApp(t, commitA)
		c.canProbe = false
		f.up = never
		if s := f.deploy(c, commitB); s.Status != appdeploy.OK || c.dir.LastGood() != "" {
			t.Errorf("state = %+v, last good %q", s, c.dir.LastGood())
		}
	})
}

func TestStartCheckFitsTheComposeCommand(t *testing.T) {
	// it goes into sh -c "..." and compose fills in anything with a $
	if strings.ContainsAny(appdeploy.StartCheck, "$\"\\`\n") {
		t.Errorf("start check has a character that breaks the compose command: %s", appdeploy.StartCheck)
	}
}

func TestRestartMessage(t *testing.T) {
	s := appdeploy.State{Commit: commitB, LastGood: commitA, Reason: appdeploy.Crashed}
	for _, status := range []string{appdeploy.Checking, appdeploy.OK, appdeploy.RollingBack, appdeploy.RolledBack, appdeploy.RollbackFailed, appdeploy.Failed} {
		s.Status = status
		if restartMessage(s) == "" {
			t.Errorf("%s has no message", status)
		}
	}
	s.Status = appdeploy.RolledBack
	if got := restartMessage(s); !strings.Contains(got, "Commit bbbbbbb didn't work (it kept crashing), so the app runs aaaaaaa again") {
		t.Errorf("message = %q", got)
	}
}

// Start on an app that already runs must not forget the commit that failed
func TestStartOfARunningAppIsNotChecked(t *testing.T) {
	orig := serviceState
	t.Cleanup(func() { serviceState = orig })
	serviceState = func(context.Context, string, string) string { return "running" }
	if c := beginStartCheck(context.Background(), nil, "nobody", "shop", "example.com", NodeJS); c != nil {
		t.Error("a running app got a new check")
	}
}

// a failed build leaves the container idling, that must not take the whole 15 minutes to notice
func TestRestartCheckFailedBuild(t *testing.T) {
	behave := func(broken string) func(string, time.Duration) (appHealth, int) {
		return func(commit string, _ time.Duration) (appHealth, int) {
			if commit == broken {
				return building, 0
			}
			return up(200), 0
		}
	}
	f, c := newFakeApp(t, commitA)
	f.broken, f.up = commitB, behave(commitB)
	began := f.clock
	s := f.deploy(c, commitB)
	if s.Status != appdeploy.RolledBack || s.Reason != appdeploy.BuildFailed || s.Commit != commitB || f.recreates != 1 {
		t.Errorf("a commit that doesn't build: %+v, recreated %d times", s, f.recreates)
	}
	if took := f.clock.Sub(began); took > 3*time.Minute {
		t.Errorf("going back took %s", took)
	}
	if msg := restartMessage(s); !strings.Contains(msg, "its build failed") {
		t.Errorf("message = %q", msg)
	}

	// the first deploy has nothing to go back to
	f, c = newFakeApp(t, commitB)
	f.broken, f.up = commitB, behave(commitB)
	if s := f.deploy(c, commitB); s.Status != appdeploy.Failed || s.Reason != appdeploy.BuildFailed || f.recreates != 0 {
		t.Errorf("no working commit: %+v, recreated %d times", s, f.recreates)
	}
}
