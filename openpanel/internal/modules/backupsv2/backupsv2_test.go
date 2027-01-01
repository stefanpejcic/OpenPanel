package backupsv2

import (
	"bufio"
	"context"
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	rediscache "gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/backups"
)

const secret = "sftp:bkp@storage.example.net:/vault"

var (
	idA = strings.Repeat("a", 64)
	idB = strings.Repeat("b", 64)
	all = []string{"backups_v2", "filemanager", "mysql", "postgresql", "emails", "dns", "domains", "crons"}
)

// fakeCLI is an opencli that answers from files named after the command and writes down what it was asked
type fakeCLI struct {
	t   *testing.T
	dir string
}

func newFakeCLI(t *testing.T) *fakeCLI {
	t.Helper()
	f := &fakeCLI{t, t.TempDir()}
	old := command
	command = func(ctx context.Context, args ...string) *exec.Cmd {
		script := `d=$1; shift; c=$1; for a in "$@"; do printf '%s\037' "$a"; done >> "$d/calls"; echo >> "$d/calls"
[ -f "$d/$c.sh" ] && { . "$d/$c.sh"; exit $?; }
[ -f "$d/$c.err" ] && { cat "$d/$c.err"; exit 1; }
cat "$d/$c" 2>/dev/null || { echo "unknown command" >&2; exit 126; }`
		return exec.CommandContext(ctx, "sh", append([]string{"-c", script, "sh", f.dir}, args...)...)
	}
	cacheMu.Lock()
	cache, saved = map[string]*cached{}, map[string]string{}
	cacheMu.Unlock()
	t.Cleanup(func() { command = old })
	f.list(Snapshot{ID: idA, Time: time.Date(2027, 1, 1, 2, 0, 0, 0, time.UTC), Bytes: 5000, Types: []string{"files", "vhosts", "emails", "dns", "crons"},
		Databases: []database{{"example_wp", "mysql", 10}, {"example_pg", "postgres", 10}},
		Mailboxes: []mailbox{{"info@example.com", 10, 2}}, Domains: []string{"example.com"}})
	f.say("backups-status", `{"enabled":true,"snapshots":1}`)
	f.say("backups-restore", `{"success":true,"message":"ok"}`)
	f.say("backups-files", `{"dirs":[{"name":"example.com"}],"files":[{"name":"a.txt","bytes":3,"mtime":"2027-01-01T00:00:00Z"}]}`)
	return f
}

func (f *fakeCLI) say(cmd, out string) {
	f.t.Helper()
	if err := os.WriteFile(filepath.Join(f.dir, cmd), []byte(out), 0o600); err != nil {
		f.t.Fatal(err)
	}
}

func (f *fakeCLI) list(s ...Snapshot) {
	b, _ := json.Marshal(s)
	f.say("backups-list", string(b))
}

func (f *fakeCLI) calls(cmd string) (out [][]string) {
	b, _ := os.ReadFile(filepath.Join(f.dir, "calls"))
	for _, l := range strings.Split(strings.TrimSpace(string(b)), "\n") {
		if args := strings.Split(strings.TrimSuffix(l, "\x1f"), "\x1f"); args[0] == cmd {
			out = append(out, args)
		}
	}
	return out
}

func set(features []string) map[string]bool {
	m := map[string]bool{}
	for _, f := range features {
		m[f] = true
	}
	return m
}

// as makes every request come from this account
func as(t *testing.T, name string, features ...string) *appctx.App {
	t.Helper()
	oldV, oldA, oldD, oldS, oldR := visitorOf, archivesOf, domainsOf, suspended, recordAction
	t.Cleanup(func() { visitorOf, archivesOf, domainsOf, suspended, recordAction = oldV, oldA, oldD, oldS, oldR })
	visitorOf = func(*appctx.App, *http.Request) (visitor, error) {
		return visitor{backups.Account{UserID: 7, Username: name, Context: "test-" + name}, set(features)}, nil
	}
	archivesOf = func(string, map[string]bool) []backups.Archive { return nil }
	domainsOf = func(context.Context, *appctx.App, int, string) map[string]bool {
		return map[string]bool{"example.com": true}
	}
	suspended = func(string) bool { return false }
	recordAction = func(*appctx.App, string, string, string) {}
	c := rediscache.New("/nonexistent/redis.sock")
	return &appctx.App{I18n: i18n.NewManager(t.TempDir(), c), Cache: c, Sessions: session.NewStore([]byte("0123456789abcdef0123456789abcdef"))}
}

func do(a *appctx.App, h func(*appctx.App, http.ResponseWriter, *http.Request), id, query string, form url.Values) *httptest.ResponseRecorder {
	method, body := http.MethodGet, ""
	if form != nil {
		method, body = http.MethodPost, form.Encode()
	}
	r := httptest.NewRequest(method, "/backups-v2/x"+query, strings.NewReader(body))
	if form != nil {
		r.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	}
	r.SetPathValue("id", id)
	w := httptest.NewRecorder()
	h(a, w, r)
	return w
}

func snap() Snapshot {
	return Snapshot{ID: idA, Types: []string{"files", "vhosts", "emails", "dns", "crons"}, Databases: []database{{"example_wp", "mysql", 1}, {"example_pg", "postgres", 1}},
		Mailboxes: []mailbox{{"info@example.com", 1, 1}}, Domains: []string{"example.com"}}
}

func TestCallsRefusesWhatIsNotInTheBackup(t *testing.T) {
	for _, c := range []backups.SnapshotRestore{
		{},
		{Kind: "nope", Items: []string{"x"}},
		{Kind: "--account=other", Items: []string{"x"}},
		// without items opencli would restore all of them
		{Kind: "files"}, {Kind: "database"}, {Kind: "mailbox"}, {Kind: "dns"}, {Kind: "vhost"},
		{Kind: "files", Items: []string{"../../etc"}},
		{Kind: "files", Items: []string{"a/../../emails"}},
		{Kind: "files", Items: []string{"a\nb"}},
		{Kind: "files", Items: []string{"a\x00b"}},
		{Kind: "files", Items: []string{strings.Repeat("a", 5000)}},
		{Kind: "database", Items: []string{"mysql:other"}},
		{Kind: "database", Items: []string{"postgres:example_wp"}},
		{Kind: "database", Items: []string{"example_wp"}},
		{Kind: "mailbox", Items: []string{"ceo@example.net"}},
		{Kind: "dns", Items: []string{"example.net"}},
		{Kind: "dns", Items: []string{"example.com/../x"}},
		{Kind: "vhost", Items: []string{"--type=all"}},
		// only files have an exact mode
		{Kind: "all", Exact: true}, {Kind: "database", Items: []string{"mysql:example_wp"}, Exact: true},
	} {
		if got, err := snap().calls(set(all), c); err == nil {
			t.Errorf("%+v was allowed: %+v", c, got)
		}
	}
}

func TestItemsNeverBecomeFlags(t *testing.T) {
	calls, err := snap().calls(set(all), backups.SnapshotRestore{Kind: "files", Items: []string{"--mode=exact", "-rf", "/", "a b"}})
	if err != nil {
		t.Fatal(err)
	}
	got := calls[0].args("example", idA)
	want := []string{"backups-restore", "--account=example", "--snapshot=" + idA, "--type=files", "--item=/html/--mode=exact", "--item=/html/-rf", "--item=/html", "--item=/html/a b", "--mode=overwrite", "--json"}
	if !slices.Equal(got, want) {
		t.Errorf("got %q", got)
	}
}

func TestManyItemsAreSplitForTheBroker(t *testing.T) {
	var items []string
	for i := range 95 {
		items = append(items, fmt.Sprintf("file%d", i))
	}
	calls, err := snap().calls(set(all), backups.SnapshotRestore{Kind: "files", Items: items, Exact: true})
	if err != nil || len(calls) != 3 {
		t.Fatalf("%d calls, %v", len(calls), err)
	}
	n := 0
	for _, c := range calls {
		n += len(c.items)
		if len(c.args("example", idA)) > 64 || !c.exact {
			t.Errorf("bad call %+v", c)
		}
	}
	if n != 95 {
		t.Errorf("%d items", n)
	}
}

func TestEverythingFollowsTheFeatures(t *testing.T) {
	kindsOf := func(features ...string) (out []string) {
		calls, err := snap().calls(set(features), backups.SnapshotRestore{Kind: "all"})
		if err != nil {
			return []string{"refused"}
		}
		for _, c := range calls {
			out = append(out, strings.TrimSpace(c.kind+" "+strings.Join(c.items, ",")))
		}
		return out
	}
	if got := kindsOf(all...); !slices.Equal(got, []string{"all"}) {
		t.Errorf("full plan: %q", got)
	}
	if got := kindsOf("backups_v2", "filemanager", "mysql"); !slices.Equal(got, []string{"files", "database mysql:example_wp"}) {
		t.Errorf("no email, dns or postgresql: %q", got)
	}
	if got := kindsOf("backups_v2"); !slices.Equal(got, []string{"refused"}) {
		t.Errorf("nothing allowed: %q", got)
	}
}

func TestKindsWithoutTheFeatureAreRefused(t *testing.T) {
	for kind, c := range map[string]struct{ item, feature string }{
		"database": {"mysql:example_wp", "mysql"}, "mailbox": {"info@example.com", "emails"}, "crons": {"", "crons"}, "files": {"a.txt", "filemanager"}, "vhost": {"example.com", "domains"},
	} {
		features := slices.DeleteFunc(slices.Clone(all), func(f string) bool { return f == c.feature })
		f := newFakeCLI(t)
		a := as(t, "example", features...)
		form := url.Values{"kind": {kind}, "items": {c.item}, "item": {c.item}}
		if w := do(a, handleRestore, idA, "", form); w.Code != http.StatusForbidden {
			t.Errorf("restore %s: %d %s", kind, w.Code, w.Body)
		}
		if w := do(a, handleDownload, idA, "", form); w.Code != http.StatusForbidden {
			t.Errorf("download %s: %d %s", kind, w.Code, w.Body)
		}
		if len(f.calls("backups-download"))+len(f.calls("backups-restore")) > 0 {
			t.Errorf("%s reached opencli", kind)
		}
	}
}

func TestListAndDetailsHideWhatThePlanLacks(t *testing.T) {
	newFakeCLI(t)
	a := as(t, "example", "backups_v2", "filemanager")
	for _, w := range []*httptest.ResponseRecorder{do(a, handleList, "", "", nil), do(a, handleDetails, idA, "", nil)} {
		if b := w.Body.String(); w.Code != 200 || strings.Contains(b, "example_wp") || strings.Contains(b, "info@") || strings.Contains(b, `"database"`) {
			t.Errorf("%d %s", w.Code, b)
		}
	}
}

func TestOnlyTheAccountsOwnName(t *testing.T) {
	f := newFakeCLI(t)
	a := as(t, "example", all...)
	q := "?account=other&username=other&user=other"
	do(a, handleList, "", q, nil)
	do(a, handleDetails, idA, q, nil)
	do(a, handleFiles, idA, q+"&path=example.com", nil)
	f.say("backups-download", "x")
	do(a, handleDownload, idA, q, url.Values{"kind": {"database"}, "item": {"mysql:example_wp"}, "account": {"other"}})
	b, _ := os.ReadFile(filepath.Join(f.dir, "calls"))
	if strings.Contains(string(b), "other") || !strings.Contains(string(b), "--account=example") {
		t.Errorf("%q", b)
	}
}

func TestUnknownBackupsNeverReachOpencli(t *testing.T) {
	f := newFakeCLI(t)
	a := as(t, "example", all...)
	for _, id := range []string{idB, "latest", "--account=other", "../x", "", idA + "0", strings.ToUpper(idA)} {
		if w := do(a, handleFiles, id, "", nil); w.Code != http.StatusNotFound {
			t.Errorf("%q: %d", id, w.Code)
		}
		if w := do(a, handleRestore, id, "", url.Values{"kind": {"all"}}); w.Code != http.StatusNotFound {
			t.Errorf("%q: %d", id, w.Code)
		}
	}
	if n := len(f.calls("backups-files")) + len(f.calls("backups-restore")); n > 0 {
		t.Errorf("%d calls", n)
	}
}

func TestErrorsNeverNameTheDestination(t *testing.T) {
	for _, cmd := range []string{"backups-list", "backups-files", "backups-status"} {
		f := newFakeCLI(t)
		a := as(t, "example", all...)
		b, _ := json.Marshal(map[string]string{"error": "Fatal: unable to open repository at " + secret + ": password is hunter2"})
		if err := os.WriteFile(filepath.Join(f.dir, cmd+".err"), b, 0o600); err != nil {
			t.Fatal(err)
		}
		for _, w := range []*httptest.ResponseRecorder{do(a, handleList, "", "", nil), do(a, handleDetails, idA, "", nil), do(a, handleFiles, idA, "", nil), do(a, handleJobs, "", "", nil)} {
			if s := w.Body.String(); strings.Contains(s, "storage") || strings.Contains(s, "hunter2") || strings.Contains(s, "sftp") {
				t.Errorf("%s leaks: %s", cmd, s)
			}
		}
	}
}

func TestFriendly(t *testing.T) {
	for raw, want := range map[string]string{
		"there is no such backup": msgGone,
		"database: example_wp was not restored, nothing was changed: dial " + secret:                      msgSameDB,
		"2 not restored: info@example.com (the domain has no mail folder), storage.example.net (refused)": "Not restored: info@example.com",
		"not restored: " + secret + " (x)": msgFailed,
		"ssh: " + secret:                   msgFailed,
	} {
		if got := friendly(&failure{raw}, msgFailed, []string{"info@example.com"}); got != want {
			t.Errorf("%q gave %q", raw, got)
		}
	}
}

func TestDownload(t *testing.T) {
	f := newFakeCLI(t)
	a := as(t, "example", all...)
	f.say("backups-download", "-- dump")
	w := do(a, handleDownload, idA, "", url.Values{"kind": {"database"}, "item": {"mysql:example_wp"}})
	if w.Code != 200 || w.Body.String() != "-- dump" || !strings.Contains(w.Header().Get("Content-Disposition"), "example_wp-2027-01-01.sql") {
		t.Errorf("%d %q %v", w.Code, w.Body, w.Header())
	}
	do(a, handleDownload, idA, "", url.Values{"kind": {"files"}, "item": {"example.com"}})
	if c := f.calls("backups-download"); !slices.Contains(c[len(c)-1], "--item=/html/example.com") {
		t.Errorf("%q", c)
	}
	if w := do(a, handleDownload, idA, "", url.Values{"kind": {"files"}, "item": {"missing.txt"}}); w.Code != 400 {
		t.Errorf("missing file: %d", w.Code)
	}
	if w := do(a, handleDownload, idA, "", url.Values{"kind": {"all"}}); w.Code != 400 {
		t.Errorf("all: %d", w.Code)
	}
	// an error before the first byte is an answer, not a broken file
	f.say("backups-download.sh", `echo '{"error":"open `+secret+`"}' >&2; exit 1`)
	w = do(a, handleDownload, idA, "", url.Values{"kind": {"crons"}})
	if w.Code != http.StatusBadGateway || strings.Contains(w.Body.String(), "storage") {
		t.Errorf("%d %s", w.Code, w.Body)
	}
}

func TestDownloadCutOffDropsTheConnection(t *testing.T) {
	f := newFakeCLI(t)
	a := as(t, "example", all...)
	f.say("backups-download.sh", "echo half; exit 1")
	defer func() {
		if recover() != http.ErrAbortHandler {
			t.Error("half a file went out as a whole one")
		}
		if len(downloads) > 0 {
			t.Error("the slot wasn't given back")
		}
	}()
	do(a, handleDownload, idA, "", url.Values{"kind": {"crons"}})
}

func TestDownloadLimit(t *testing.T) {
	newFakeCLI(t)
	a := as(t, "example", all...)
	for range maxDownloads {
		release, ok := takeDownload("test-example")
		if !ok {
			t.Fatal("no slot")
		}
		defer release()
	}
	if w := do(a, handleDownload, idA, "", url.Values{"kind": {"crons"}}); w.Code != http.StatusTooManyRequests {
		t.Errorf("%d", w.Code)
	}
}

func noReport(string, string, int) {}

func TestRestoreWaitsForARunningBackup(t *testing.T) {
	f := newFakeCLI(t)
	busyWait = time.Millisecond
	defer func() { busyWait = 10 * time.Second }()
	f.say("backups-restore.sh", `[ -f "$d/once" ] && { echo '{"success":true}'; return 0; }; touch "$d/once"; echo '{"error":"another backup or restore of this account is running"}'; return 1`)
	var steps []string
	err := waitAndRun(context.Background(), "example", idA, call{kind: "crons"}, func(s, _ string, _ int) { steps = append(steps, s) })
	if err != nil || len(f.calls("backups-restore")) != 2 || !slices.Contains(steps, "waiting") {
		t.Errorf("%v %q", err, steps)
	}
}

func TestCancelStopsTheRestore(t *testing.T) {
	f := newFakeCLI(t)
	f.say("backups-status", `{"enabled":true,"progress":{"action":"restore","step":"restore /html","percent":5}}`)
	f.say("backups-restore.sh", `while [ ! -f "$d/stop" ]; do sleep 0.02; done; echo '{"error":"cancelled"}'; return 1`)
	f.say("backups-cancel.sh", `touch "$d/stop"`)
	ctx, cancel := context.WithCancel(context.Background())
	go func() { time.Sleep(100 * time.Millisecond); cancel() }()
	if err := runCall(ctx, "example", idA, call{kind: "files", items: []string{"/html"}}, noReport); err == nil {
		t.Error("a stopped restore looks done")
	}
	if c := f.calls("backups-cancel"); len(c) != 1 || c[0][1] != "--account=example" {
		t.Errorf("%q", c)
	}
}

// a cancel mustn't stop the nightly backup when the restore only waits for its turn
func TestCancelLeavesSomebodyElsesBackupAlone(t *testing.T) {
	f := newFakeCLI(t)
	f.say("backups-status", `{"enabled":true,"progress":{"action":"backup","step":"upload","percent":5}}`)
	f.say("backups-restore.sh", `exec sleep 5`)
	ctx, cancel := context.WithCancel(context.Background())
	go func() { time.Sleep(50 * time.Millisecond); cancel() }()
	start := time.Now()
	_ = runCall(ctx, "example", idA, call{kind: "crons"}, noReport)
	if len(f.calls("backups-cancel")) > 0 || time.Since(start) > 4*time.Second {
		t.Errorf("cancelled the backup or didn't stop: %s", time.Since(start))
	}
}

func TestKindsOfBackups(t *testing.T) {
	a := &appctx.App{}
	for out, want := range map[string][2]bool{
		`{"enabled":true,"snapshots":0}`:  {false, true},
		`{"enabled":false,"snapshots":0}`: {true, false},
		`{"enabled":false,"snapshots":3}`: {true, true},
		``:                                {true, false},
	} {
		f := newFakeCLI(t)
		f.say("backups-status", out)
		if old, v2 := kindsOf(context.Background(), a, "example"); old != want[0] || v2 != want[1] {
			t.Errorf("%s gave %v %v", out, old, v2)
		}
	}
}

// the menu item stays when opencli stops answering
func TestKindsKeepTheLastAnswer(t *testing.T) {
	f := newFakeCLI(t)
	a := &appctx.App{}
	if _, v2 := kindsOf(context.Background(), a, "example"); !v2 {
		t.Fatal("not on")
	}
	f.say("backups-status", "")
	cache["example"].at, cache["example"].tried = time.Time{}, time.Time{}
	if old, v2 := kindsOf(context.Background(), a, "example"); old || !v2 || len(f.calls("backups-status")) != 2 {
		t.Errorf("%v %v", old, v2)
	}
}

func TestHealthCheckClaimsNothingWhenOff(t *testing.T) {
	for out, want := range map[string]bool{
		`{"enabled":true,"last_ok":"2027-01-01T02:00:00Z"}`:                true,
		`{"enabled":true,"paused":true,"last_ok":"2027-01-01T02:00:00Z"}`:  false,
		`{"enabled":false,"snapshots":3,"last_ok":"2027-01-01T02:00:00Z"}`: false,
		``: false,
	} {
		f := newFakeCLI(t)
		f.say("backups-status", out)
		if _, on := Last(context.Background(), "example"); on != want {
			t.Errorf("%s gave %v", out, on)
		}
	}
}

func oldArchive() backups.Archive {
	b := backups.Archive{}
	_ = json.Unmarshal([]byte(`{}`), &b)
	b.File, b.Types, b.Lists = "backup-2026-12-01.tar.gz", []string{"html", "mail", "vhosts", "dns", "crons"}, []string{"files"}
	return b
}

func TestOldArchives(t *testing.T) {
	newFakeCLI(t)
	a := as(t, "example", all...)
	archivesOf = func(ctx string, _ map[string]bool) []backups.Archive {
		if ctx != "test-example" {
			t.Errorf("read archives of %q", ctx)
		}
		return []backups.Archive{oldArchive()}
	}
	w := do(a, handleList, "", "", nil)
	if s := w.Body.String(); !strings.Contains(s, "backup-2026-12-01.tar.gz") || !strings.Contains(s, idA) {
		t.Errorf("%s", s)
	}
	full, some := visitor{allowed: set(all)}, visitor{allowed: set([]string{"backups_v2", "filemanager"})}
	if f, err := full.oldForms(oldArchive(), backups.SnapshotRestore{Kind: "all"}); err != nil || len(f) != 1 || f[0].Get("restore_target") != "all" {
		t.Errorf("%v %v", f, err)
	}
	if f, err := some.oldForms(oldArchive(), backups.SnapshotRestore{Kind: "all"}); err != nil || len(f) != 1 || f[0].Get("restore_target") != "html" {
		t.Errorf("%v %v", f, err)
	}
	if _, err := some.oldDownload(oldArchive(), "all", "", false); err == nil {
		t.Error("the whole archive has things the plan lacks")
	}
	if _, err := full.oldForms(oldArchive(), backups.SnapshotRestore{Kind: "files", Items: []string{"x"}, Exact: true}); err == nil {
		t.Error("old archives have no exact mode")
	}
	if f, err := full.oldForms(oldArchive(), backups.SnapshotRestore{Kind: "files", Items: []string{"/"}}); err != nil || f[0].Get("restore_target") != "html" {
		t.Errorf("%v %v", f, err)
	}
	if got := oldMailboxes([]string{"info@example.com"}); got[0] != "example.com/info" {
		t.Errorf("%q", got)
	}
}

func TestPagesRender(t *testing.T) {
	d := BackupPageData{D: details{row: row{ID: idA, Has: []string{"files"}, Incomplete: true}}}
	d.Backup, d.Jobs = toJS(d.D), toJS(map[string]any{"queue": []int{}, "logs": []int{}})
	d.T = i18n.NewManager(t.TempDir(), nil).Translator("en")
	w := httptest.NewRecorder()
	if err := backupPage.Render(w, 200, d); err != nil || !strings.Contains(w.Body.String(), `couldn&#39;t be read when this backup was made`) {
		t.Error(err)
	}
	l := ListPageData{List: toJS(map[string]any{"backups": []row{{ID: `</script><b>`}}}), Jobs: d.Jobs}
	l.T = d.T
	w = httptest.NewRecorder()
	if err := listPage.Render(w, 200, l); err != nil || strings.Contains(w.Body.String(), "</script><b>") {
		t.Error(err)
	}
}

func TestRunChecksTheSavedQueueAgain(t *testing.T) {
	f := newFakeCLI(t)
	as(t, "example", all...)
	acc := backups.Account{Username: "example", Context: "test-example"}
	old := allowedOf
	defer func() { allowedOf = old }()
	run := func(features []string, req backups.SnapshotRestore) (int, string) {
		allowedOf = func(context.Context, *appctx.App, string, string) map[string]bool { return set(features) }
		return runRestore(context.Background(), nil, acc, req, noReport)
	}
	for name, c := range map[string]struct {
		features []string
		req      backups.SnapshotRestore
	}{
		"backup of somebody else": {all, backups.SnapshotRestore{Snapshot: idB, Kind: "all"}},
		"flag as a backup":        {all, backups.SnapshotRestore{Snapshot: "--account=other", Kind: "all"}},
		"other database":          {all, backups.SnapshotRestore{Snapshot: idA, Kind: "database", Items: []string{"mysql:other"}}},
		"path outside":            {all, backups.SnapshotRestore{Snapshot: idA, Kind: "files", Items: []string{"../dns"}}},
		"no backups feature":      {[]string{"filemanager"}, backups.SnapshotRestore{Snapshot: idA, Kind: "all"}},
		"no database feature":     {[]string{"backups_v2"}, backups.SnapshotRestore{Snapshot: idA, Kind: "database", Items: []string{"mysql:example_wp"}}},
	} {
		if code, msg := run(c.features, c.req); code == http.StatusOK {
			t.Errorf("%s: %d %s", name, code, msg)
		}
	}
	if n := len(f.calls("backups-restore")); n > 0 {
		t.Fatalf("%d restores ran", n)
	}
	if code, msg := run(all, backups.SnapshotRestore{Snapshot: idA, Kind: "all"}); code != http.StatusOK || msg != "Restored" {
		t.Errorf("%d %s", code, msg)
	}
}

// tinyRedis knows GET and SET, enough to outlive a restart of the panel
func tinyRedis(t *testing.T) *rediscache.Cache {
	t.Helper()
	dir, err := os.MkdirTemp("", "r")
	if err != nil {
		t.Fatal(err)
	}
	l, err := net.Listen("unix", dir+"/s")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { l.Close(); os.RemoveAll(dir) })
	var mu sync.Mutex
	kv := map[string]string{}
	serve := func(c net.Conn) {
		defer c.Close()
		in := bufio.NewScanner(c)
		for in.Scan() {
			n, _ := strconv.Atoi(strings.TrimPrefix(in.Text(), "*"))
			var args []string
			for range n {
				in.Scan()
				in.Scan()
				args = append(args, in.Text())
			}
			mu.Lock()
			reply := "+OK\r\n"
			switch strings.ToUpper(args[0]) {
			case "HELLO":
				reply = "-ERR unknown command\r\n"
			case "SET":
				kv[args[1]] = args[2]
			case "GET":
				reply = "$-1\r\n"
				if v, ok := kv[args[1]]; ok {
					reply = fmt.Sprintf("$%d\r\n%s\r\n", len(v), v)
				}
			}
			mu.Unlock()
			_, _ = c.Write([]byte(reply))
		}
	}
	go func() {
		for {
			c, err := l.Accept()
			if err != nil {
				return
			}
			go serve(c)
		}
	}()
	return rediscache.New(dir + "/s")
}

func TestKindsSurviveARestartWithoutOpencli(t *testing.T) {
	a := &appctx.App{Cache: tinyRedis(t)}
	for _, c := range []struct {
		out     string
		old, v2 bool
	}{{`{"enabled":true}`, false, true}, {`{"snapshots":2}`, true, true}, {`{"enabled":false}`, true, false}} {
		f := newFakeCLI(t)
		f.say("backups-status", c.out)
		kindsOf(context.Background(), a, "example")
		// newFakeCLI empties what this process remembers
		f = newFakeCLI(t)
		f.say("backups-status", "")
		if old, v2 := kindsOf(context.Background(), a, "example"); old != c.old || v2 != c.v2 {
			t.Errorf("after %s: %v %v", c.out, old, v2)
		}
	}
}
