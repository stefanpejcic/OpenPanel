package backupsv2

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"log"
	"mime"
	"net/http"
	"net/url"
	"os"
	"path"
	"slices"
	"strings"
	"sync"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/backups"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// Register wires the backups_v2 pages onto mux
func Register(mux *http.ServeMux, a *appctx.App) {
	backups.RunSnapshot = runRestore
	on := func(pattern string, h func(*appctx.App, http.ResponseWriter, *http.Request)) {
		mux.Handle(pattern, auth.RequireLogin(a, "backups_v2")(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { h(a, w, r) })))
	}
	on("GET /backups-v2", handlePage)
	on("GET /backups-v2/list", handleList)
	on("GET /backups-v2/jobs", handleJobs)
	on("POST /backups-v2/jobs/cancel", handleCancel)
	on("POST /backups-v2/older/refresh", handleRefreshOlder)
	on("GET /backups-v2/{id}", handleBackupPage)
	on("GET /backups-v2/{id}/files", handleFiles)
	on("POST /backups-v2/{id}/restore", handleRestore)
	on("POST /backups-v2/{id}/download", handleDownload)
}

func fail(a *appctx.App, w http.ResponseWriter, r *http.Request, status int, msg string) {
	web.WriteJSON(w, status, map[string]string{"error": web.Tr(a, r, msg)})
}

// failWith answers with an error, what opencli said only gets out through friendly
func failWith(a *appctx.App, w http.ResponseWriter, r *http.Request, err error, otherwise string) {
	var b *badRequest
	if errors.As(err, &b) {
		fail(a, w, r, b.status, b.msg)
		return
	}
	msg := friendly(err, otherwise, nil)
	status := http.StatusBadGateway
	if msg != otherwise {
		status = http.StatusNotFound
	}
	fail(a, w, r, status, msg)
}

// known visitor or a 500
func withVisitor(a *appctx.App, w http.ResponseWriter, r *http.Request) (visitor, bool) {
	v, err := visitorOf(a, r)
	if err != nil || v.Username == "" {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return v, false
	}
	return v, true
}

// pageStatus is the part of Status the page needs
type pageStatus struct {
	Enabled bool     `json:"enabled"`
	Paused  bool     `json:"paused"`
	Known   bool     `json:"known"`
	Running *running `json:"running"`
	Looking bool     `json:"looking"` // for old archives
}

func (v visitor) status(ctx context.Context) pageStatus {
	s, ok := statusOf(ctx, v.Username, forPage)
	_, looking := backups.ArchivesState(v.Context)
	return pageStatus{Enabled: s.Enabled, Paused: s.Paused, Known: ok, Running: s.running(), Looking: looking}
}

func (v visitor) listing(a *appctx.App, r *http.Request) map[string]any {
	rows, ok := v.rows(r.Context())
	out := map[string]any{"backups": rows, "status": v.status(r.Context())}
	if !ok {
		out["error"] = web.Tr(a, r, msgBroken)
	}
	return out
}

func handleList(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	if v, ok := withVisitor(a, w, r); ok {
		web.WriteJSON(w, http.StatusOK, v.listing(a, r))
	}
}

// jobs is the restore queue and log in the user's language
func (v visitor) jobs(a *appctx.App, r *http.Request) map[string]any {
	queue, logs := backups.Jobs(a, v.Account)
	for _, l := range [][]backups.JobView{queue, logs} {
		for i := range l {
			if l[i].Raw {
				l[i].Message = backups.FailedPlain
			}
			if l[i].Message != "" {
				l[i].Message = trMessage(a, r, l[i].Message)
			}
		}
	}
	return map[string]any{"queue": queue, "logs": logs}
}

// trMessage translates a saved result, it has a line for each thing that failed
func trMessage(a *appctx.App, r *http.Request, msg string) string {
	lines := strings.Split(msg, "\n")
	for i, l := range lines {
		if items, ok := strings.CutPrefix(l, notRestored); ok {
			lines[i] = web.Tr(a, r, "Not restored: %(items)s", "items", items)
		} else {
			lines[i] = web.Tr(a, r, l)
		}
	}
	return strings.Join(lines, " ")
}

func handleJobs(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	v, ok := withVisitor(a, w, r)
	if !ok {
		return
	}
	out := v.jobs(a, r)
	out["status"] = v.status(r.Context())
	web.WriteJSON(w, http.StatusOK, out)
}

func handleCancel(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	v, ok := withVisitor(a, w, r)
	if !ok {
		return
	}
	id := strings.TrimSpace(r.FormValue("id"))
	if id == "" || !backups.CancelJob(v.Account, id) {
		fail(a, w, r, http.StatusNotFound, "This restore isn't in the queue anymore.")
		return
	}
	web.WriteJSON(w, http.StatusOK, map[string]any{"cancelled": true})
}

// handleRefreshOlder looks for old archives at their destination again
func handleRefreshOlder(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	v, ok := withVisitor(a, w, r)
	if !ok {
		return
	}
	if target, _ := backups.ArchivesState(v.Context); !target {
		fail(a, w, r, http.StatusNotFound, "No backups found.")
		return
	}
	started, err := backups.RefreshArchives(v.Context)
	if err != nil {
		log.Printf("BACKUPS V2 - older backups of %s: %v", v.Context, err)
		fail(a, w, r, http.StatusInternalServerError, msgBroken)
		return
	}
	web.WriteJSON(w, http.StatusAccepted, map[string]any{"started": started})
}

// opened finds the backup named in the address among the account's own, answers itself when it isn't there
func opened(a *appctx.App, w http.ResponseWriter, r *http.Request) (v visitor, src source, domains map[string]bool, ok bool) {
	if v, ok = withVisitor(a, w, r); !ok {
		return
	}
	domains = domainsOf(r.Context(), a, v.UserID, v.Context)
	src, err := v.open(r.Context(), r.PathValue("id"), domains)
	if err != nil {
		failWith(a, w, r, err, msgBroken)
		return v, src, domains, false
	}
	return v, src, domains, true
}

func handleDetails(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	v, src, domains, ok := opened(a, w, r)
	if !ok {
		return
	}
	d, err := v.details(r.Context(), src, domains)
	if err != nil {
		failWith(a, w, r, err, msgBroken)
		return
	}
	web.WriteJSON(w, http.StatusOK, d)
}

func handleFiles(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	v, src, _, ok := opened(a, w, r)
	if !ok {
		return
	}
	if !backups.KindAllowed(v.allowed, "files", "") {
		failWith(a, w, r, errNotAllowed, "")
		return
	}
	dir, err := htmlPath(r.URL.Query().Get("path"))
	if err != nil {
		failWith(a, w, r, err, "")
		return
	}
	l := listing{Dirs: []dirRow{}, Files: []fileRow{}}
	if src.old != nil {
		l, err = oldFolder(v.Context, src.old.File, dir)
	} else {
		l, err = folder(r.Context(), v.Username, src.snap.ID, dir)
	}
	if err != nil {
		if os.IsNotExist(err) {
			fail(a, w, r, http.StatusNotFound, msgNoList)
			return
		}
		failWith(a, w, r, err, msgBroken)
		return
	}
	slices.SortFunc(l.Dirs, func(x, y dirRow) int { return strings.Compare(x.Name, y.Name) })
	slices.SortFunc(l.Files, func(x, y fileRow) int { return strings.Compare(x.Name, y.Name) })
	web.WriteJSON(w, http.StatusOK, map[string]any{"path": relative(dir), "dirs": l.Dirs, "files": l.Files})
}

// relative is an /html path the way the page shows it
func relative(p string) string { return strings.TrimPrefix(strings.TrimPrefix(p, "/html"), "/") }

// restoreForm is what the page posts and the API sends as JSON
func restoreForm(r *http.Request) backups.SnapshotRestore {
	_ = r.ParseMultipartForm(1 << 20)
	return backups.SnapshotRestore{Kind: r.PostForm.Get("kind"), Items: r.PostForm["items"], Exact: r.PostForm.Get("mode") == "exact"}
}

func handleRestore(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	req := restoreForm(r)
	if m := r.PostForm.Get("mode"); m != "" && m != "overwrite" && m != "exact" {
		fail(a, w, r, http.StatusBadRequest, "Invalid selection")
		return
	}
	v, src, _, ok := opened(a, w, r)
	if !ok {
		return
	}
	ids, err := v.queue(a, src, req)
	if err != nil {
		failWith(a, w, r, err, msgFailed)
		return
	}
	web.WriteJSON(w, http.StatusAccepted, map[string]any{"queued": true, "ids": ids})
}

// queue checks a restore and adds it to the account's queue, the same checks run again when its turn comes
func (v visitor) queue(a *appctx.App, src source, req backups.SnapshotRestore) ([]string, error) {
	if src.old != nil {
		forms, err := v.oldForms(*src.old, req)
		if err != nil {
			return nil, err
		}
		ids := []string{}
		for _, f := range forms {
			ids = append(ids, backups.QueueArchive(a, v.Account, f))
		}
		return ids, nil
	}
	if _, err := src.snap.calls(v.allowed, req); err != nil {
		return nil, err
	}
	req.Snapshot, req.Time = src.snap.ID, src.snap.Time
	return []string{backups.QueueSnapshot(a, v.Account, req)}, nil
}

// downloads at once per account, each one is a container on the server
const maxDownloads = 2

var (
	downloadsMu sync.Mutex
	downloads   = map[string]int{}
)

func takeDownload(userContext string) (release func(), ok bool) {
	downloadsMu.Lock()
	defer downloadsMu.Unlock()
	if downloads[userContext] >= maxDownloads {
		return nil, false
	}
	downloads[userContext]++
	return func() {
		downloadsMu.Lock()
		defer downloadsMu.Unlock()
		if downloads[userContext]--; downloads[userContext] <= 0 {
			delete(downloads, userContext)
		}
	}, true
}

const msgNoDownload = "Download failed."

func handleDownload(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	_ = r.ParseMultipartForm(1 << 20)
	kind, item := r.PostForm.Get("kind"), r.PostForm.Get("item")
	v, src, _, ok := opened(a, w, r)
	if !ok {
		return
	}
	release, free := takeDownload(v.Context)
	if !free {
		fail(a, w, r, http.StatusTooManyRequests, "Two downloads are already running. Wait for one to finish.")
		return
	}
	defer release()
	if src.old != nil {
		isDir := false
		if kind == "files" {
			var err error
			if isDir, err = v.isDir(r.Context(), src, item); err != nil {
				failWith(a, w, r, err, msgNoDownload)
				return
			}
		}
		form, err := v.oldDownload(*src.old, kind, item, isDir)
		if err != nil {
			failWith(a, w, r, err, msgNoDownload)
			return
		}
		backups.DownloadArchive(a, w, r, form)
		return
	}
	s := *src.snap
	checked, name, err := v.download(r.Context(), s, kind, item)
	if err != nil {
		failWith(a, w, r, err, msgNoDownload)
		return
	}
	args := []string{"backups-download", "--account=" + v.Username, "--snapshot=" + s.ID, "--type=" + kind}
	if checked != "" {
		args = append(args, "--item="+checked)
	}
	if err := stream(r.Context(), w, name, append(args, "--json")...); err != nil {
		failWith(a, w, r, err, msgNoDownload)
		return
	}
	recordAction(a, v.Username, "downloaded "+kind+" "+item+" from the backup of "+s.Time.UTC().Format("2006-01-02 15:04")+" UTC", v.IP)
}

// download checks one item and picks the name of the file the browser saves
func (v visitor) download(ctx context.Context, s Snapshot, kind, item string) (checked, name string, err error) {
	day := "-" + s.Time.UTC().Format("2006-01-02")
	if kind == "crons" {
		_, err = s.calls(v.allowed, backups.SnapshotRestore{Kind: kind})
		return "", "crons" + day + ".ini", err
	}
	if item == "" || !slices.Contains(kinds, kind) {
		return "", "", bad(msgNothing)
	}
	if checked, err = s.item(v.allowed, kind, item); err != nil {
		return "", "", err
	}
	switch kind {
	case "files":
		if checked == "/html" {
			return checked, "website-files" + day + ".tar.gz", nil
		}
		dir, err := v.isDir(ctx, source{snap: &s}, item)
		if dir {
			return checked, path.Base(checked) + day + ".tar.gz", err
		}
		return checked, path.Base(checked), err
	case "database":
		_, db, _ := strings.Cut(checked, ":")
		return checked, db + day + ".sql", nil
	case "mailbox":
		return checked, checked + day + ".tar.gz", nil
	case "dns":
		return checked, checked + day + ".zone", nil
	}
	return checked, checked + day + ".conf", nil
}

// isDir looks a path up in its folder, a file and a folder are sent differently
func (v visitor) isDir(ctx context.Context, src source, item string) (bool, error) {
	if !backups.KindAllowed(v.allowed, "files", "") {
		return false, errNotAllowed
	}
	p, err := htmlPath(item)
	if err != nil || p == "/html" {
		return true, err
	}
	var l listing
	if src.old != nil {
		l, err = oldFolder(v.Context, src.old.File, path.Dir(p))
	} else {
		l, err = folder(ctx, v.Username, src.snap.ID, path.Dir(p))
	}
	if err != nil {
		return false, err
	}
	base := path.Base(p)
	if slices.ContainsFunc(l.Dirs, func(d dirRow) bool { return d.Name == base }) {
		return true, nil
	}
	if slices.ContainsFunc(l.Files, func(f fileRow) bool { return f.Name == base }) {
		return false, nil
	}
	return false, bad(msgNotIn)
}

// stream sends what opencli prints, an error is only returned while nothing was sent yet
func stream(ctx context.Context, w http.ResponseWriter, name string, args ...string) error {
	var stderr bytes.Buffer
	cmd := command(ctx, args...)
	cmd.Stderr = &stderr
	out, err := cmd.StdoutPipe()
	if err != nil {
		return err
	}
	if err := cmd.Start(); err != nil {
		return err
	}
	body := bufio.NewReaderSize(out, 64<<10)
	if _, err := body.Peek(1); err != nil {
		// nothing came, that's either an error or an empty file
		if err := cmd.Wait(); err != nil {
			return failureOf(nil, stderr.Bytes(), err)
		}
	}
	h := w.Header()
	h.Set("Content-Type", "application/octet-stream")
	h.Set("X-Content-Type-Options", "nosniff")
	h.Set("Content-Disposition", disposition(name))
	_, copyErr := io.Copy(w, body)
	if cmd.ProcessState != nil {
		return nil
	}
	if err := cmd.Wait(); err != nil || copyErr != nil {
		log.Printf("BACKUPS V2 - download cut off: %v %v %s", err, copyErr, bytes.TrimSpace(stderr.Bytes()))
		// the headers are out, so drop the connection or the browser keeps half a file as if it was whole
		panic(http.ErrAbortHandler)
	}
	return nil
}

func disposition(name string) string {
	if d := mime.FormatMediaType("attachment", map[string]string{"filename": name}); d != "" {
		return d
	}
	return `attachment; filename="backup"`
}

// RegisterAPI wires /api/backups-v2, JSON bodies become the forms the page posts
func RegisterAPI(mux *http.ServeMux, a *appctx.App) {
	on := func(pattern string, h func(*appctx.App, http.ResponseWriter, *http.Request)) {
		apiHandle(mux, a, pattern, func(w http.ResponseWriter, r *http.Request) { h(a, w, r) })
	}
	on("GET /api/backups-v2", handleList)
	on("GET /api/backups-v2/jobs", handleJobs)
	on("POST /api/backups-v2/jobs/cancel", fromJSON(handleCancel))
	on("POST /api/backups-v2/older/refresh", handleRefreshOlder)
	on("GET /api/backups-v2/{id}", handleDetails)
	on("GET /api/backups-v2/{id}/files", handleFiles)
	on("POST /api/backups-v2/{id}/restore", fromJSON(handleRestore))
	on("POST /api/backups-v2/{id}/download", fromJSON(handleDownload))
}

func fromJSON(h func(*appctx.App, http.ResponseWriter, *http.Request)) func(*appctx.App, http.ResponseWriter, *http.Request) {
	return func(a *appctx.App, w http.ResponseWriter, r *http.Request) {
		var body struct {
			ID    string   `json:"id"`
			Kind  string   `json:"kind"`
			Item  string   `json:"item"`
			Items []string `json:"items"`
			Mode  string   `json:"mode"`
		}
		if err := json.NewDecoder(io.LimitReader(r.Body, 8<<20)).Decode(&body); err != nil {
			web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON body"})
			return
		}
		h(a, w, web.WithForm(r, url.Values{"id": {body.ID}, "kind": {body.Kind}, "item": {body.Item}, "items": body.Items, "mode": {body.Mode}}))
	}
}

func oldFolder(userContext, file, dir string) (listing, error) {
	l := listing{Dirs: []dirRow{}, Files: []fileRow{}}
	dirs, files, err := backups.ArchiveDir(userContext, file, relative(dir))
	if err != nil {
		return l, err
	}
	for _, d := range dirs {
		l.Dirs = append(l.Dirs, dirRow{d.Name})
	}
	for _, f := range files {
		l.Files = append(l.Files, fileRow{Name: f.Name, Bytes: f.Size, MTime: unix(f.Mtime)})
	}
	return l, nil
}
