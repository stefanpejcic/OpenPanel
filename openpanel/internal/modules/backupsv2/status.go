package backupsv2

import (
	"context"
	"strings"
	"sync"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	rediscache "gist.github.com/stefanpejcic/openpanel/internal/core/cache"
)

// Status is backups-status, opencli leaves the destination and its errors out of it
type Status struct {
	Enabled   bool       `json:"enabled"`
	Paused    bool       `json:"paused"`
	Progress  *progress  `json:"progress"`
	LastRun   *time.Time `json:"last_run"`
	LastOK    *time.Time `json:"last_ok"`
	Snapshots int        `json:"snapshots"`
}

type progress struct {
	Action  string    `json:"action"`
	Step    string    `json:"step"`
	Percent int       `json:"percent"`
	Started time.Time `json:"started"`
}

// how long an answer is good: the menu on every page, and a page that watches a running backup
const (
	forMenu = time.Minute
	forPage = 2 * time.Second
)

type cached struct {
	mu    sync.Mutex
	at    time.Time
	tried time.Time
	s     Status
	ok    bool
}

var (
	cacheMu sync.Mutex
	cache   = map[string]*cached{}
	saved   = map[string]string{}
)

// statusOf is the account's state, at most maxAge old. An error keeps the last answer, ok is false when there never was one
func statusOf(ctx context.Context, username string, maxAge time.Duration) (Status, bool) {
	cacheMu.Lock()
	c := cache[username]
	if c == nil {
		c = &cached{}
		cache[username] = c
	}
	cacheMu.Unlock()
	c.mu.Lock()
	defer c.mu.Unlock()
	if (c.ok && time.Since(c.at) < maxAge) || time.Since(c.tried) < min(maxAge, 10*time.Second) {
		return c.s, c.ok
	}
	c.tried = time.Now()
	// one visitor who leaves mustn't spoil the answer for the others
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
	defer cancel()
	var s Status
	if err := ask(ctx, &s, "backups-status", "--account="+username); err != nil {
		// a run that was seen before is most likely over when nobody answers
		c.s.Progress = nil
		return c.s, c.ok
	}
	c.s, c.ok, c.at = s, true, time.Now()
	return s, true
}

// set here and not with the routes, the daily summary runs without them
func init() { appctx.BackupKinds = kindsOf }

const (
	seenKey = "backups_v2_kinds:"
	seenFor = 90 * 24 * time.Hour
)

// kindsOf says which backups an account sees: old ones until the admin moves it, both when it was moved back but still has new ones.
// The last answer is kept in redis too, so the menu stays as it was when opencli can't answer after a restart
func kindsOf(ctx context.Context, a *appctx.App, username string) (old, v2 bool) {
	s, ok := statusOf(ctx, username, forMenu)
	if !ok {
		if a.Cache == nil {
			return true, false
		}
		switch a.Cache.Raw().Get(ctx, rediscache.KeyPrefix+seenKey+username).Val() {
		case "new":
			return false, true
		case "both":
			return true, true
		}
		return true, false
	}
	seen := "old"
	old, v2 = !s.Enabled, s.Enabled || s.Snapshots > 0
	if v2 {
		seen = map[bool]string{true: "both", false: "new"}[old]
	}
	if a.Cache != nil && firstTime(username, seen) {
		a.Cache.Raw().Set(ctx, rediscache.KeyPrefix+seenKey+username, seen, seenFor)
	}
	return old, v2
}

// firstTime is true when the answer wasn't saved by this process yet
func firstTime(username, seen string) bool {
	cacheMu.Lock()
	defer cacheMu.Unlock()
	if saved[username] == seen {
		return false
	}
	saved[username] = seen
	return true
}

// Last is the newest good backup for the health check, on is false when nobody makes backups of the account now
func Last(ctx context.Context, username string) (t time.Time, on bool) {
	s, ok := statusOf(ctx, username, forMenu)
	if !ok || !s.Enabled || s.Paused {
		return time.Time{}, false
	}
	if s.LastOK != nil {
		t = *s.LastOK
	}
	return t, true
}

// running is what the page shows about a backup or restore at work, the folder names in Step stay out of it
type running struct {
	Action  string    `json:"action"` // backup, restore or other
	Percent int       `json:"percent"`
	Started time.Time `json:"started"`
}

func (s Status) running() *running {
	p := s.Progress
	if p == nil {
		return nil
	}
	r := &running{Action: p.Action, Percent: -1, Started: p.Started}
	if r.Action != "backup" && r.Action != "restore" {
		r.Action = "other"
	}
	if p.Step == "upload" || strings.HasPrefix(p.Step, "restore ") {
		r.Percent = min(max(p.Percent, 0), 100)
	}
	return r
}
