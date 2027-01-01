package backups

import (
	"context"
	"log"
	"net/http"
	"net/url"
	"path/filepath"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/handover"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// what the backups_v2 module uses: the restore queue and the old archives, which stay restorable after an account moves

// SnapshotRestore is one restore from the server's own backups
type SnapshotRestore struct {
	Snapshot string    `json:"snapshot"`
	Time     time.Time `json:"time"`
	Kind     string    `json:"kind"`
	Items    []string  `json:"items,omitempty"`
	Exact    bool      `json:"exact,omitempty"`
}

// Account is who a restore is for, always from the session
type Account struct {
	UserID            int
	Username, Context string
	IP                string
}

func (acc Account) request() restoreRequest {
	return restoreRequest{UserID: acc.UserID, Username: acc.Username, UserContext: acc.Context, IP: acc.IP}
}

// RunSnapshot is set by the backups_v2 module, report gets the step it's at and the percent
var RunSnapshot = func(ctx context.Context, a *appctx.App, acc Account, req SnapshotRestore, report func(step, detail string, percent int)) (int, string) {
	return http.StatusNotFound, FailedPlain
}

// FailedPlain is all a user gets to know about a store that failed
const FailedPlain = "Restore failed"

// snapshotTargets are the names the restore queue already has for the same things
var snapshotTargets = map[string]string{
	"all": "all", "files": "paths", "database": "database", "mailbox": "mailboxes", "dns": "dns_zones", "vhost": "domains", "crons": "crons",
}

func runAnyRestore(ctx context.Context, a *appctx.App, req restoreRequest) (int, map[string]any) {
	if req.Snapshot != nil {
		status, msg := RunSnapshot(ctx, a, Account{UserID: req.UserID, Username: req.Username, Context: req.UserContext, IP: req.IP}, *req.Snapshot, progressFrom(ctx).report)
		if status != http.StatusOK {
			return status, map[string]any{"error": msg}
		}
		return status, map[string]any{"success": true, "message": msg}
	}
	status, body := performRestore(ctx, a, req)
	if req.Plain && status >= http.StatusInternalServerError {
		log.Printf("BACKUPS - restore for %s failed: %v", req.UserContext, body["error"])
		body = map[string]any{"error": FailedPlain}
	}
	return status, body
}

// QueueSnapshot adds a restore from the server's own backups to the account's queue
func QueueSnapshot(a *appctx.App, acc Account, s SnapshotRestore) string {
	req := acc.request()
	req.Snapshot = &s
	return queueFor(acc.Context).enqueue(a, req).ID
}

// QueueArchive adds a restore from an old archive, form has the same fields as /backups/restore
func QueueArchive(a *appctx.App, acc Account, form url.Values) string {
	req := acc.request()
	req.Form, req.Plain = form, true
	return queueFor(acc.Context).enqueue(a, req).ID
}

// JobView is one restore in the queue or the log
type JobView = jobView

func Jobs(a *appctx.App, acc Account) (queue, logs []JobView) {
	return queueFor(acc.Context).snapshot(a, acc.request())
}

func CancelJob(acc Account, id string) bool {
	return queueFor(acc.Context).cancelJob(acc.request(), id)
}

// Archive is one old .tar.gz as the restore page knows it
type Archive = restoreItem

// Archives are the account's old backups from the saved list, newest first
func Archives(userContext string, domains map[string]bool) []Archive {
	config, userHome := readBackupEnv(userContext)
	list, _ := loadOwnBackups(userContext, config)
	return restoreItems(list, userHome, domains)
}

// ArchivesState says if there is a place to look for old archives and if that is running now
func ArchivesState(userContext string) (target, looking bool) {
	return ActiveBackupTarget(userContext) != "", reindexRunning(filepath.Join(homeRoot, userContext, "reindex.lock"))
}

// ArchiveDir lists one folder of the website files in an old archive
func ArchiveDir(userContext, backup, dir string) ([]backupDirEntry, []backupFileEntry, error) {
	return listBackupDir(listPath(filepath.Join(homeRoot, userContext), backup, "files"), dir)
}

// startReindex looks for archives at the destination in the background, false when that runs already
func startReindex(userContext string) (bool, error) {
	config, userHome := readBackupEnv(userContext)
	lockFile := filepath.Join(userHome, "reindex.lock")
	took, err := takeReindexLock(lockFile)
	if err != nil || !took {
		return false, err
	}
	handover.Go(func() {
		doReindex(userHome, config, backupNamePrefix(config, userContext), filepath.Join(userHome, "available_backups.json"), lockFile)
	})
	return true, nil
}

func RefreshArchives(userContext string) (bool, error) { return startReindex(userContext) }

// DownloadArchive sends a whole old archive, or the picked items of one kind
func DownloadArchive(a *appctx.App, w http.ResponseWriter, r *http.Request, form url.Values) {
	pw := &plainErrors{ResponseWriter: w}
	r = web.WithForm(r, form)
	switch {
	case form.Get("path") != "":
		handleDownloadBackupFile(a, pw, r)
	case form.Get("kind") != "":
		handleDownloadItems(a, pw, r)
	default:
		handleDownloadBackup(a, pw, r)
	}
}

// plainErrors swaps the text of a server error, a store's own words can name the destination
type plainErrors struct {
	http.ResponseWriter
	swapped bool
}

func (p *plainErrors) WriteHeader(code int) {
	if code < http.StatusInternalServerError {
		p.ResponseWriter.WriteHeader(code)
		return
	}
	p.swapped = true
	web.WriteJSON(p.ResponseWriter, code, map[string]string{"error": "Download failed."})
}

func (p *plainErrors) Write(b []byte) (int, error) {
	if p.swapped {
		log.Printf("BACKUPS - download failed: %s", b)
		return len(b), nil
	}
	return p.ResponseWriter.Write(b)
}

// AccountDomains are the domains the account has now
func AccountDomains(ctx context.Context, a *appctx.App, userID int, userContext string) map[string]bool {
	plan, err := newRestorePlan(ctx, a, userID, userContext)
	if err != nil {
		return map[string]bool{}
	}
	return plan.domains
}

func DomainSuspended(domain string) bool { return domainSuspended(domain) }

// Allowed is the account's feature set
func Allowed(ctx context.Context, a *appctx.App, username, userContext string) map[string]bool {
	return loadAllowed(ctx, a, username, userContext)
}

// KindAllowed says if the account may see and restore a kind of SnapshotRestore, engine is for databases
func KindAllowed(allowed map[string]bool, kind, engine string) bool {
	return targetAllowed(allowed, snapshotTargets[kind], engine)
}
