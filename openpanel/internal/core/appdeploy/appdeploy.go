// Package appdeploy is what the panel remembers about an app's restarts: the last commit that worked, a commit that didn't, and how the last restart went. It lives in the .git of the app's folder, so it goes away with the app.
//
// The folder is the account's, and git runs whatever a repo's config tells it to, so nothing here runs git. It only reads and writes a few small files.
package appdeploy

import (
	"encoding/json"
	"io"
	"os"
	"regexp"
	"strings"
	"syscall"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

// State.Status values
const (
	Checking       = "checking"
	OK             = "ok"
	Failed         = "failed"
	RollingBack    = "rolling_back"
	RolledBack     = "rolled_back"
	RollbackFailed = "rollback_failed"
)

// State.Reason values
const (
	Crashed     = "crashed"
	ServerError = "server_error"
	NoAnswer    = "no_answer"
	StartFailed = "start_failed"
)

// StartCheck picks what an app starts from, it's the git part of the start command: the newest commit, the last working one when the newest is marked bad, and what's already there when the fetch fails. No $ or double quotes, it goes into sh -c "..." in the compose file.
const StartCheck = "((git fetch --depth 1 origin HEAD && " +
	"((git rev-parse FETCH_HEAD > .git/op-next && cmp -s .git/op-next .git/op-bad && git reset --hard refs/op/good) || git reset --hard FETCH_HEAD)) || " +
	"(echo Could not fetch the newest commit, starting the one already here && git reset --hard HEAD))"

const (
	badFile   = "/.git/op-bad"
	stateFile = "/.git/op-redeploy.json"
	goodRef   = "/.git/refs/op/good"
	// builtFile is where the start command of a deployed app keeps the commit it last built
	builtFile = "/.git/op-built"

	maxFile = 1 << 20
	// a check that never finished, because the panel was restarted, isn't shown forever
	staleAfter = time.Hour
)

// State is one restart and what came of it
type State struct {
	ID         string     `json:"id"`
	Status     string     `json:"status"`
	Commit     string     `json:"commit,omitempty"`
	LastGood   string     `json:"last_good_commit,omitempty"`
	Reason     string     `json:"reason,omitempty"`
	HTTPStatus int        `json:"http_status,omitempty"`
	Logs       []string   `json:"logs,omitempty"`
	Cause      *Cause     `json:"cause,omitempty"`
	StartedAt  time.Time  `json:"started_at"`
	FinishedAt *time.Time `json:"finished_at,omitempty"`
}

// Cause is why the restart failed, as explain found it. The account can write it too, explain.Restore checks it.
type Cause struct {
	Code  string            `json:"code"`
	Facts map[string]string `json:"facts,omitempty"`
}

// Running is true while the panel is still watching
func (s State) Running() bool { return s.Status == Checking || s.Status == RollingBack }

// Bad is true when the restart didn't end with the newest commit running
func (s State) Bad() bool {
	return s.Status == Failed || s.Status == RolledBack || s.Status == RollbackFailed
}

// Short and ShortGood are the commits as people read them
func (s State) Short() string     { return short(s.Commit) }
func (s State) ShortGood() string { return short(s.LastGood) }

func short(hash string) string {
	if len(hash) > 7 {
		return hash[:7]
	}
	return hash
}

// Dir is an app's folder on the host
type Dir struct {
	path, userContext string
}

const htmlRoot = "/var/www/html/"

// Folder turns an app's working dir, as its container sees it, into the folder on the host
func Folder(userContext, workdir string) (Dir, bool) {
	rel, ok := strings.CutPrefix(workdir, htmlRoot)
	rel = strings.Trim(rel, "/")
	if !ok || rel == "" || userContext == "" {
		return Dir{}, false
	}
	return At(userContext, "/home/"+userContext+"/docker-data/volumes/"+userContext+"_html_data/_data/"+rel), true
}

// At is Folder for a host path
func At(userContext, hostPath string) Dir {
	return Dir{path: strings.TrimRight(hostPath, "/"), userContext: userContext}
}

var hashRE = regexp.MustCompile(`^[0-9a-f]{40}([0-9a-f]{24})?$`)

func (d Dir) read(name string) string {
	f, err := tenantfs.OpenFile(d.path+name, os.O_RDONLY|syscall.O_NONBLOCK, 0)
	if err != nil {
		return ""
	}
	defer f.Close()
	if fi, err := f.Stat(); err != nil || !fi.Mode().IsRegular() {
		return ""
	}
	b, err := io.ReadAll(io.LimitReader(f, maxFile))
	if err != nil {
		return ""
	}
	return string(b)
}

func (d Dir) readHash(name string) string {
	if h := strings.TrimSpace(d.read(name)); hashRE.MatchString(h) {
		return h
	}
	return ""
}

func (d Dir) write(name string, data []byte) error {
	if err := tenantfs.WriteFile(d.path+name, data, 0o600); err != nil {
		return err
	}
	d.own(name)
	return nil
}

// own hands a file to the account, git in the container has to be able to replace it
func (d Dir) own(name string) {
	if uid, err := podmanmanager.GetUID(d.userContext); err == nil {
		_ = tenantfs.Lchown(d.path+name, uid, uid)
	}
}

// Head is the commit checked out in the folder, "" when there is none
func (d Dir) Head() string {
	head := strings.TrimSpace(d.read("/.git/HEAD"))
	ref, isRef := strings.CutPrefix(head, "ref: ")
	if !isRef {
		if hashRE.MatchString(head) {
			return head
		}
		return ""
	}
	if !strings.HasPrefix(ref, "refs/heads/") || strings.Contains(ref, "..") {
		return ""
	}
	if h := d.readHash("/.git/" + ref); h != "" {
		return h
	}
	return d.packed(ref)
}

// packed looks ref up in packed-refs, git gc moves refs there
func (d Dir) packed(ref string) string {
	for _, line := range strings.Split(d.read("/.git/packed-refs"), "\n") {
		if hash, name, ok := strings.Cut(strings.TrimSpace(line), " "); ok && name == ref && hashRE.MatchString(hash) {
			return hash
		}
	}
	return ""
}

// LastGood is the last commit the app was seen working on
func (d Dir) LastGood() string {
	if h := d.readHash(goodRef); h != "" {
		return h
	}
	return d.packed("refs/op/good")
}

// SetLastGood records it as a ref, so git keeps the commit when it cleans up
func (d Dir) SetLastGood(hash string) error {
	if !hashRE.MatchString(hash) {
		return nil
	}
	if err := tenantfs.MkdirAll(d.path+"/.git/refs/op", 0o755); err != nil {
		return err
	}
	d.own("/.git/refs/op")
	return d.write(goodRef, []byte(hash+"\n"))
}

// MarkBad makes the next start use the last working commit for as long as hash is the newest one, and has it built again since the failed build may have left half of its output behind
func (d Dir) MarkBad(hash string) error {
	if !hashRE.MatchString(hash) {
		return nil
	}
	_ = tenantfs.Remove(d.path + builtFile)
	return d.write(badFile, []byte(hash+"\n"))
}

func (d Dir) ClearBad() { _ = tenantfs.Remove(d.path + badFile) }

// Forget drops the outcome of the last restart and lets every commit start again
func (d Dir) Forget() {
	d.ClearBad()
	_ = tenantfs.Remove(d.path + stateFile)
}

// ForgetAll also drops the last working commit, for a new app in a folder that had another one
func (d Dir) ForgetAll() {
	d.Forget()
	_ = tenantfs.Remove(d.path + goodRef)
	if d.LastGood() == "" {
		return
	}
	// git gc moved it to packed-refs
	var keep []string
	for _, line := range strings.Split(d.read("/.git/packed-refs"), "\n") {
		if !strings.HasSuffix(strings.TrimSpace(line), " refs/op/good") {
			keep = append(keep, line)
		}
	}
	_ = d.write("/.git/packed-refs", []byte(strings.Join(keep, "\n")))
}

// Load is the last restart, ok is false when there is none worth showing
func (d Dir) Load() (State, bool) {
	var s State
	if json.Unmarshal([]byte(d.read(stateFile)), &s) != nil || s.ID == "" {
		return State{}, false
	}
	if s.Running() && time.Since(s.StartedAt) > staleAfter {
		return State{}, false
	}
	// the account can write this file too, so only what the panel would have put there goes any further
	if !hashRE.MatchString(s.Commit) {
		s.Commit = ""
	}
	if !hashRE.MatchString(s.LastGood) {
		s.LastGood = ""
	}
	return s, true
}

func (d Dir) Save(s State) error {
	b, err := json.Marshal(s)
	if err != nil {
		return err
	}
	return d.write(stateFile, b)
}
