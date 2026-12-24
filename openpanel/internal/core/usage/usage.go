// Package usage counts which features accounts use, only when the admin turned usage_stats on
package usage

import (
	"encoding/json"
	"log"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"

	"golang.org/x/sys/unix"

	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

const (
	// OptOutFile sits in the account's home so the choice moves along with it
	OptOutFile = "analytics.optout"

	flushEvery = time.Minute
	optOutTTL  = time.Minute
	keepDays   = 90
)

// vars so tests can move them
var (
	Dir     = "/etc/openpanel/openpanel/usage"
	homeDir = "/home/"
)

// Count is uses, writes and 5xx errors, in that order in the file
type Count [3]int

// Day is feature > user id > session, jwt, mcp_token or ai_assistant
type Day map[string]map[string]map[string]Count

func (d Day) add(feature, user, via string, c Count) {
	if d[feature] == nil {
		d[feature] = map[string]map[string]Count{}
	}
	if d[feature][user] == nil {
		d[feature][user] = map[string]Count{}
	}
	sum := d[feature][user][via]
	for i := range sum {
		sum[i] += c[i]
	}
	d[feature][user][via] = sum
}

type optOut struct {
	out     bool
	expires time.Time
}

type counter struct {
	mu      sync.Mutex
	on      bool
	pending map[string]Day // by date
	outs    map[string]optOut
	stop    chan struct{}
	done    chan struct{}
	now     func() time.Time
}

var c = &counter{now: time.Now}

// Start turns counting on, the returned func writes what's left and has to run before the process ends
func Start() (stop func()) {
	c.mu.Lock()
	c.on, c.pending, c.outs = true, map[string]Day{}, map[string]optOut{}
	c.stop, c.done = make(chan struct{}), make(chan struct{})
	c.mu.Unlock()
	go c.loop()
	var once sync.Once
	return func() {
		once.Do(func() {
			close(c.stop)
			<-c.done
			c.mu.Lock()
			c.on = false
			c.mu.Unlock()
			c.flush()
		})
	}
}

// Enabled says if usage is counted on this server
func Enabled() bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.on
}

func (c *counter) loop() {
	defer close(c.done)
	t := time.NewTicker(flushEvery)
	defer t.Stop()
	for {
		select {
		case <-t.C:
			c.flush()
		case <-c.stop:
			return
		}
	}
}

// Record adds one request of a user, home is the account's folder name under /home
func Record(feature string, userID int, home, via string, n Count) {
	if feature == "" || userID <= 0 || n == (Count{}) || !Enabled() || c.optedOut(home) {
		return
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	date := c.now().Format(time.DateOnly)
	if c.pending[date] == nil {
		c.pending[date] = Day{}
	}
	c.pending[date].add(feature, strconv.Itoa(userID), via, n)
}

func optOutPath(home string) string { return homeDir + home + "/" + OptOutFile }

// OptedOut reads the account's own choice
func OptedOut(home string) bool {
	_, err := tenantfs.Lstat(optOutPath(home))
	return err == nil
}

func (c *counter) optedOut(home string) bool {
	c.mu.Lock()
	o, ok := c.outs[home]
	c.mu.Unlock()
	if ok && c.now().Before(o.expires) {
		return o.out
	}
	out := OptedOut(home)
	c.mu.Lock()
	c.outs[home] = optOut{out, c.now().Add(optOutTTL)}
	c.mu.Unlock()
	return out
}

// SetOptOut saves the account's choice, it counts right away
func SetOptOut(home string, out bool) error {
	var err error
	if out {
		err = tenantfs.WriteFile(optOutPath(home), nil, 0o644)
	} else if err = tenantfs.Remove(optOutPath(home)); os.IsNotExist(err) {
		err = nil
	}
	c.mu.Lock()
	delete(c.outs, home)
	c.mu.Unlock()
	return err
}

func (c *counter) flush() {
	c.mu.Lock()
	pending := c.pending
	c.pending = map[string]Day{}
	c.mu.Unlock()
	for date, day := range pending {
		if err := addToFile(date, day); err != nil {
			log.Printf("USAGE - could not save %s: %v", date, err)
			c.putBack(date, day)
		}
	}
}

// putBack keeps the counts for the next try
func (c *counter) putBack(date string, day Day) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.pending[date] == nil {
		c.pending[date] = Day{}
	}
	c.pending[date].merge(day)
}

func (d Day) merge(from Day) {
	for feature, users := range from {
		for user, vias := range users {
			for via, n := range vias {
				d.add(feature, user, via, n)
			}
		}
	}
}

// addToFile adds to what's there, during an update two panels run side by side and both write
func addToFile(date string, day Day) error {
	if err := os.MkdirAll(Dir, 0o750); err != nil {
		return err
	}
	lock, err := os.OpenFile(filepath.Join(Dir, ".lock"), os.O_CREATE|os.O_RDWR, 0o640)
	if err != nil {
		return err
	}
	defer lock.Close()
	if err := unix.Flock(int(lock.Fd()), unix.LOCK_EX); err != nil {
		return err
	}

	path := filepath.Join(Dir, date+".json")
	total := Day{}
	old, err := os.ReadFile(path)
	switch {
	case os.IsNotExist(err):
		removeOld(date)
	case err != nil:
		return err
	default:
		if err := json.Unmarshal(old, &total); err != nil {
			// a broken file would block the whole day, start it over
			log.Printf("USAGE - %s is not readable, starting it again: %v", path, err)
			total = Day{}
		}
	}
	total.merge(day)
	b, err := json.Marshal(total)
	if err != nil {
		return err
	}
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, b, 0o640); err != nil {
		return err
	}
	return os.Rename(tmp, path)
}

// removeOld runs once a day, when the first count of a new day is saved
func removeOld(date string) {
	day, err := time.Parse(time.DateOnly, date)
	if err != nil {
		return
	}
	oldest := day.AddDate(0, 0, -keepDays).Format(time.DateOnly)
	files, _ := filepath.Glob(filepath.Join(Dir, "*.json"))
	for _, f := range files {
		if strings.TrimSuffix(filepath.Base(f), ".json") < oldest {
			_ = os.Remove(f)
		}
	}
}
