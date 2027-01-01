// Package backupsv2 shows and restores the backups the server makes itself, next to the account's old archives
package backupsv2

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"log"
	"os/exec"
	"regexp"
	"strings"
	"syscall"
	"time"
)

// command is swapped in tests, a cancelled one gets time to let go of the repository
var command = func(ctx context.Context, args ...string) *exec.Cmd {
	cmd := exec.CommandContext(ctx, "opencli", args...)
	cmd.Cancel = func() error { return cmd.Process.Signal(syscall.SIGTERM) }
	cmd.WaitDelay = 15 * time.Second
	return cmd
}

// Snapshot is one backup as backups-list prints it
type Snapshot struct {
	ID         string     `json:"id"`
	Time       time.Time  `json:"time"`
	Bytes      int64      `json:"bytes"`
	Files      int64      `json:"files"`
	Types      []string   `json:"types"`
	Databases  []database `json:"databases"`
	Mailboxes  []mailbox  `json:"mailboxes"`
	Domains    []string   `json:"domains"`
	Incomplete bool       `json:"incomplete"`
}

type database struct {
	Name   string `json:"name"`
	Engine string `json:"engine"`
	Bytes  int64  `json:"bytes"`
}

type mailbox struct {
	Name     string `json:"name"`
	Bytes    int64  `json:"bytes"`
	Messages int    `json:"messages"`
}

type fileRow struct {
	Name  string    `json:"name"`
	Bytes int64     `json:"bytes"`
	MTime time.Time `json:"mtime"`
}

type dirRow struct {
	Name string `json:"name"`
}

type listing struct {
	Dirs  []dirRow  `json:"dirs"`
	Files []fileRow `json:"files"`
}

// failure is what opencli said, only friendly() turns it into something a user may read
type failure struct{ raw string }

func (f *failure) Error() string { return f.raw }

// ask runs a command that answers with JSON, out can be nil
func ask(ctx context.Context, out any, args ...string) error {
	var stdout, stderr bytes.Buffer
	cmd := command(ctx, append(args, "--json")...)
	cmd.Stdout, cmd.Stderr = &stdout, &stderr
	err := cmd.Run()
	if err != nil {
		return failureOf(stdout.Bytes(), stderr.Bytes(), err)
	}
	if out == nil {
		return nil
	}
	return json.Unmarshal(stdout.Bytes(), out)
}

func failureOf(stdout, stderr []byte, err error) error {
	var e struct {
		Error string `json:"error"`
	}
	for _, b := range [][]byte{stdout, stderr} {
		if json.Unmarshal(bytes.TrimSpace(b), &e) == nil && e.Error != "" {
			return &failure{e.Error}
		}
	}
	return &failure{strings.TrimSpace(string(stderr) + " " + err.Error())}
}

const askTimeout = 30 * time.Second

func snapshots(ctx context.Context, username string) ([]Snapshot, error) {
	ctx, cancel := context.WithTimeout(ctx, askTimeout)
	defer cancel()
	var all []Snapshot
	if err := ask(ctx, &all, "backups-list", "--account="+username); err != nil {
		return nil, err
	}
	out := all[:0]
	for _, s := range all {
		if snapshotRE.MatchString(s.ID) {
			out = append(out, s)
		}
	}
	return out, nil
}

// folder lists one folder of a backup, dir comes from htmlPath or is /dns or /vhosts
func folder(ctx context.Context, username, id, dir string) (listing, error) {
	ctx, cancel := context.WithTimeout(ctx, askTimeout)
	defer cancel()
	l := listing{Dirs: []dirRow{}, Files: []fileRow{}}
	err := ask(ctx, &l, "backups-files", "--account="+username, "--snapshot="+id, "--path="+dir)
	return l, err
}

var (
	errBusyRE     = regexp.MustCompile(`^(nothing was restored, a backup of the current state is needed first: )?(another backup or restore of this account is running|the old backup of this account is running)$`)
	notRestoredRE = regexp.MustCompile(`([^\s,()]+) \(`)
)

func isBusy(err error) bool {
	var f *failure
	return errors.As(err, &f) && errBusyRE.MatchString(f.raw)
}

const (
	msgFailed   = "Restore failed"
	msgGone     = "Backup not found."
	msgNotIn    = "The selected items were not found in this backup."
	msgNoList   = "No file list for this backup, it was made before file browsing was available."
	msgBroken   = "Couldn't load the backups."
	msgSameDB   = "The database couldn't be restored. It is the same as before."
	msgNothing  = "Nothing selected."
	notRestored = "Not restored: "
)

// known are the answers of opencli with nothing of the destination in them, the first match wins
var known = []struct{ has, say string }{
	{"there is no such backup", msgGone},
	{"was just removed because of its age", msgGone},
	{"a backup of the current state is needed first", "Nothing was restored, because the current files couldn't be backed up first."},
	{"the database was put back as it was", msgSameDB},
	{"putting it back also failed", "The database couldn't be restored and is damaged. Contact your hosting provider, they have a copy of it."},
	{"its current state could not be saved", msgSameDB},
	{"nothing was changed", msgSameDB},
	{"cron jobs in the backup use options", "The cron jobs in this backup use options that aren't allowed."},
	{"run a reindex", msgBroken},
	{"too many files in the folder were left out", "This folder can't be made exactly as it was. Pick a smaller folder, or keep the newer files."},
	{"is not a domain of this account", notYours},
	{"is not in this backup", msgNotIn},
	{"no such folder in this backup", msgNotIn},
	{"there are no ", msgNotIn},
	{"the account is suspended", "Your account is suspended. Please contact support."},
}

// friendly is the one way an opencli error reaches a user, anything it doesn't know stays in the log. names are the items a message may repeat
func friendly(err error, otherwise string, names []string) string {
	var f *failure
	if !errors.As(err, &f) {
		log.Printf("BACKUPS V2 - %v", err)
		return otherwise
	}
	log.Printf("BACKUPS V2 - opencli: %s", f.raw)
	if i := strings.Index(f.raw, "not restored: "); i >= 0 {
		var left []string
		for _, m := range notRestoredRE.FindAllStringSubmatch(f.raw[i:], -1) {
			for _, n := range names {
				if m[1] == n {
					left = append(left, n)
					break
				}
			}
		}
		if len(left) > 0 {
			return notRestored + strings.Join(left, ", ")
		}
		return otherwise
	}
	for _, k := range known {
		if strings.Contains(f.raw, k.has) {
			return k.say
		}
	}
	return otherwise
}
