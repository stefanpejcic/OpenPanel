package backupsv2

import (
	"bytes"
	"context"
	"errors"
	"net/http"
	"os"
	"path"
	"regexp"
	"slices"
	"strings"
	"syscall"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/backups"
)

var (
	snapshotRE = regexp.MustCompile(`^[0-9a-f]{64}$`)
	domainRE   = regexp.MustCompile(`^[a-z0-9_]([a-z0-9_.-]{0,251}[a-z0-9])?$`)
)

// badRequest is a refusal the user may read
type badRequest struct {
	status int
	msg    string
}

func (e *badRequest) Error() string { return e.msg }

func bad(msg string) error { return &badRequest{http.StatusBadRequest, msg} }

var errNotAllowed = &badRequest{http.StatusForbidden, "Not included in your plan. Contact your administrator to enable it."}

// htmlPath turns a path the user sees into the one in the backup, always inside the website files
func htmlPath(p string) (string, error) {
	if len(p) > 4000 || strings.ContainsFunc(p, func(r rune) bool { return r < 32 || r == 127 }) {
		return "", bad(msgNotIn)
	}
	for _, part := range strings.Split(p, "/") {
		if part == ".." || part == "." {
			return "", bad(msgNotIn)
		}
	}
	return path.Clean("/html/" + p), nil
}

// call is one backups-restore
type call struct {
	kind  string
	items []string
	exact bool
}

const (
	maxItems = 2000
	// the broker takes 64 arguments and 64 KB at once
	perCall      = 40
	perCallBytes = 40 << 10
)

// item checks one picked item against the backup itself and returns it the way opencli wants it
func (s Snapshot) item(allowed map[string]bool, kind, v string) (string, error) {
	if kind == "database" {
		engine, name, _ := strings.Cut(v, ":")
		if !slices.ContainsFunc(s.Databases, func(d database) bool { return d.Name == name && d.Engine == engine }) {
			return "", bad(msgNotIn)
		}
		if !backups.KindAllowed(allowed, kind, engine) {
			return "", errNotAllowed
		}
		return v, nil
	}
	if !backups.KindAllowed(allowed, kind, "") {
		return "", errNotAllowed
	}
	switch kind {
	case "files":
		return htmlPath(v)
	case "mailbox":
		if slices.ContainsFunc(s.Mailboxes, func(m mailbox) bool { return m.Name == v }) {
			return v, nil
		}
	case "dns", "vhost":
		if d := strings.ToLower(v); domainRE.MatchString(d) && slices.Contains(s.Domains, d) {
			return d, nil
		}
	}
	return "", bad(msgNotIn)
}

func (s Snapshot) has(kind string) bool {
	switch kind {
	case "database":
		return len(s.Databases) > 0
	case "mailbox":
		return len(s.Mailboxes) > 0
	case "vhost":
		kind = "vhosts"
	}
	return slices.Contains(s.Types, kind)
}

// kinds is the order everything comes back in, the same as in opencli
var kinds = []string{"files", "vhost", "database", "mailbox", "dns", "crons"}

// calls checks a restore against the backup and the account's features and splits it into opencli calls
func (s Snapshot) calls(allowed map[string]bool, req backups.SnapshotRestore) ([]call, error) {
	if req.Exact && req.Kind != "files" {
		return nil, bad("Only files of a new backup can be made exactly as they were.")
	}
	if len(req.Items) > maxItems {
		return nil, bad("Too many items at once. Pick a folder instead.")
	}
	switch req.Kind {
	case "all":
		return s.everything(allowed)
	case "crons":
		if !backups.KindAllowed(allowed, "crons", "") {
			return nil, errNotAllowed
		}
		if !s.has("crons") {
			return nil, bad(msgNotIn)
		}
		return []call{{kind: "crons"}}, nil
	case "files", "database", "mailbox", "dns", "vhost":
	default:
		return nil, bad(msgNothing)
	}
	// no items would mean all of them to opencli
	if len(req.Items) == 0 {
		return nil, bad(msgNothing)
	}
	var items []string
	for _, v := range req.Items {
		it, err := s.item(allowed, req.Kind, v)
		if err != nil {
			return nil, err
		}
		if !slices.Contains(items, it) {
			items = append(items, it)
		}
	}
	return split(call{req.Kind, items, req.Exact}), nil
}

// everything is one call when the plan has all that's in the backup, else one for each kind it has
func (s Snapshot) everything(allowed map[string]bool) ([]call, error) {
	full := true
	var out []call
	for _, k := range kinds {
		if !s.has(k) {
			continue
		}
		if k != "database" {
			if backups.KindAllowed(allowed, k, "") {
				out = append(out, call{kind: k})
			} else {
				full = false
			}
			continue
		}
		var dbs []string
		for _, d := range s.Databases {
			if backups.KindAllowed(allowed, k, d.Engine) {
				dbs = append(dbs, d.Engine+":"+d.Name)
			} else {
				full = false
			}
		}
		if len(dbs) > 0 {
			out = append(out, split(call{kind: k, items: dbs})...)
		}
	}
	if len(out) == 0 {
		return nil, errNotAllowed
	}
	if full {
		return []call{{kind: "all"}}, nil
	}
	return out, nil
}

func split(c call) []call {
	var out []call
	var items []string
	n := 0
	for _, it := range c.items {
		if len(items) == perCall || (len(items) > 0 && n+len(it) > perCallBytes) {
			out = append(out, call{c.kind, items, c.exact})
			items, n = nil, 0
		}
		items, n = append(items, it), n+len(it)
	}
	return append(out, call{c.kind, items, c.exact})
}

func (c call) args(username, id string) []string {
	args := []string{"backups-restore", "--account=" + username, "--snapshot=" + id, "--type=" + c.kind}
	for _, it := range c.items {
		args = append(args, "--item="+it)
	}
	if c.kind == "files" {
		args = append(args, "--mode="+map[bool]string{true: "exact", false: "overwrite"}[c.exact])
	}
	return append(args, "--json")
}

type reporter = func(step, detail string, percent int)

// runRestore is one job of the restore queue. The saved queue sits in the account's home, so all of it is checked again
func runRestore(ctx context.Context, a *appctx.App, acc backups.Account, req backups.SnapshotRestore, report reporter) (int, string) {
	allowed := allowedOf(ctx, a, acc.Username, acc.Context)
	if !allowed["backups_v2"] {
		return http.StatusForbidden, errNotAllowed.msg
	}
	report("prepare", "", -1)
	list, err := snapshots(ctx, acc.Username)
	if err != nil {
		return http.StatusBadGateway, friendly(err, msgBroken, nil)
	}
	s, ok := find(list, req.Snapshot)
	if !ok {
		return http.StatusNotFound, msgGone
	}
	calls, err := s.calls(allowed, req)
	if err != nil {
		var b *badRequest
		errors.As(err, &b)
		return b.status, b.msg
	}
	var failed []string
	for _, c := range calls {
		if err := waitAndRun(ctx, acc.Username, s.ID, c, report); err != nil {
			if ctx.Err() != nil {
				return http.StatusConflict, msgFailed
			}
			names := c.items
			if c.kind == "all" {
				names = slices.Concat(s.Domains, mailNames(s))
			}
			if m := friendly(err, msgFailed, names); !slices.Contains(failed, m) {
				failed = append(failed, m)
			}
		}
	}
	what := req.Kind
	if len(req.Items) > 0 {
		what += " " + strings.Join(req.Items[:min(len(req.Items), 20)], ", ")
	}
	what += " from the backup of " + s.Time.UTC().Format("2006-01-02 15:04") + " UTC"
	if len(failed) > 0 {
		recordAction(a, acc.Username, "tried to restore "+what, acc.IP)
		return http.StatusInternalServerError, strings.Join(failed, "\n")
	}
	recordAction(a, acc.Username, "restored "+what, acc.IP)
	if req.Exact {
		return http.StatusOK, "Restored. The files from before are in the newest backup."
	}
	return http.StatusOK, "Restored"
}

// both are swapped in tests
var allowedOf = backups.Allowed

var recordAction = func(a *appctx.App, username, action, ip string) {
	_ = logger.RecordUserAction(a.Config, username, action, ip)
}

func mailNames(s Snapshot) []string {
	var out []string
	for _, m := range s.Mailboxes {
		out = append(out, m.Name)
	}
	return out
}

func find(list []Snapshot, id string) (Snapshot, bool) {
	i := slices.IndexFunc(list, func(s Snapshot) bool { return s.ID == id })
	if i < 0 {
		return Snapshot{}, false
	}
	return list[i], true
}

// vars for tests
var (
	busyWait  = 10 * time.Second
	busyLimit = 6 * time.Hour
	pollEvery = 3 * time.Second
)

// waitAndRun starts the restore as soon as a backup that runs now is done
func waitAndRun(ctx context.Context, username, id string, c call, report reporter) error {
	for start := time.Now(); ; {
		err := runCall(ctx, username, id, c, report)
		if !isBusy(err) || time.Since(start) > busyLimit {
			return err
		}
		report("waiting", "", -1)
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-time.After(busyWait):
		}
	}
}

func runCall(ctx context.Context, username, id string, c call, report reporter) error {
	if ctx.Err() != nil {
		return ctx.Err()
	}
	report(c.step(), "", -1)
	var stdout, stderr bytes.Buffer
	// not tied to ctx, a cancelled restore is asked to stop first
	cmd := command(context.WithoutCancel(ctx), c.args(username, id)...)
	cmd.Stdout, cmd.Stderr = &stdout, &stderr
	if err := cmd.Start(); err != nil {
		return err
	}
	done := make(chan error, 1)
	go func() { done <- cmd.Wait() }()
	tick := time.NewTicker(pollEvery)
	defer tick.Stop()
	stop := ctx.Done()
	var asked time.Time
	for {
		select {
		case err := <-done:
			if err != nil {
				return failureOf(stdout.Bytes(), stderr.Bytes(), err)
			}
			return nil
		case <-stop:
			stop, asked = nil, time.Now()
			go c.cancel(username, cmd.Process)
		case <-tick.C:
			if !asked.IsZero() {
				if time.Since(asked) > time.Minute {
					_ = cmd.Process.Signal(syscall.SIGTERM)
				}
				continue
			}
			if s, ok := statusOf(ctx, username, forPage); ok {
				c.report(s.Progress, report)
			}
		}
	}
}

// ours says if what runs for the account now is this call, not somebody else's backup
func (c call) ours(p *progress) bool {
	return p != nil && (p.Action == "restore" || (c.exact && p.Action == "backup"))
}

// cancel asks opencli to stop the restore, or the client when it hasn't got that far
func (c call) cancel(username string, proc *os.Process) {
	ctx, done := context.WithTimeout(context.Background(), askTimeout)
	defer done()
	var s Status
	if ask(ctx, &s, "backups-status", "--account="+username) == nil && c.ours(s.Progress) && ask(ctx, nil, "backups-cancel", "--account="+username) == nil {
		return
	}
	_ = proc.Signal(syscall.SIGTERM)
}

// step is the name the queue page has for the kind
func (c call) step() string {
	return map[string]string{"all": "running", "files": "files", "vhost": "vhosts", "database": "database", "mailbox": "mailboxes", "dns": "dns", "crons": "crons"}[c.kind]
}

func (c call) report(p *progress, report reporter) {
	if !c.ours(p) {
		return
	}
	pct := min(max(p.Percent, 0), 100)
	if p.Action == "backup" {
		if p.Step != "upload" {
			pct = -1
		}
		report("safety", "", pct)
		return
	}
	switch {
	case strings.HasPrefix(p.Step, "restore /emails/"):
		report("mailboxes", "", pct)
	case strings.HasPrefix(p.Step, "restore "):
		report("files", "", pct)
	case strings.HasPrefix(p.Step, "database "):
		report("database", strings.TrimPrefix(p.Step, "database "), -1)
	default:
		report(c.step(), "", -1)
	}
}
