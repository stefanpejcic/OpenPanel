package backupsv2

import (
	"encoding/json"
	"errors"
	"html/template"
	"log"
	"net/http"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/apiregistry"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/backups"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

var (
	listPage   = web.LoadPage("files/_backups_v2_jobs.html", "files/backups_v2.html")
	backupPage = web.LoadPage("files/_backups_v2_jobs.html", "files/backups_v2_view.html")
)

// ListPageData is backups_v2.html's template context
type ListPageData struct {
	web.LayoutData
	List  template.JS
	Jobs  template.JS
	Older bool // there is a place to look for old archives
}

// BackupPageData is backups_v2_view.html's template context
type BackupPageData struct {
	web.LayoutData
	Backup template.JS
	Jobs   template.JS
	D      details
}

func toJS(v any) template.JS {
	b, err := json.Marshal(v)
	if err != nil {
		return "null"
	}
	return template.JS(b) //nolint:gosec // json.Marshal escapes <, > and &
}

func handlePage(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	v, ok := withVisitor(a, w, r)
	if !ok {
		return
	}
	layout, _, err := web.BuildLayoutData(a, w, r, "Backups")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	older, _ := backups.ArchivesState(v.Context)
	data := ListPageData{LayoutData: layout, List: toJS(v.listing(a, r)), Jobs: toJS(v.jobs(a, r)), Older: older}
	if err := listPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("BACKUPS V2 - list page: %v", err)
	}
}

func handleBackupPage(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	v, ok := withVisitor(a, w, r)
	if !ok {
		return
	}
	domains := domainsOf(r.Context(), a, v.UserID, v.Context)
	src, err := v.open(r.Context(), r.PathValue("id"), domains)
	var d details
	if err == nil {
		d, err = v.details(r.Context(), src, domains)
	}
	if err != nil {
		var b *badRequest
		msg := msgBroken
		if errors.As(err, &b) {
			msg = b.msg
		} else {
			msg = friendly(err, msg, nil)
		}
		web.FlashRedirect(a, w, r, "error", web.Tr(a, r, msg), "/backups-v2")
		return
	}
	layout, _, err := web.BuildLayoutData(a, w, r, "Backup")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	for _, l := range [][]pick{d.Mailboxes, d.Zones, d.Vhosts} {
		for i := range l {
			if l[i].Blocked != "" {
				l[i].Blocked = web.Tr(a, r, l[i].Blocked)
			}
		}
	}
	data := BackupPageData{LayoutData: layout, Backup: toJS(d), Jobs: toJS(v.jobs(a, r)), D: d}
	if err := backupPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("BACKUPS V2 - backup page: %v", err)
	}
}

func apiHandle(mux *http.ServeMux, a *appctx.App, pattern string, h http.HandlerFunc) {
	apiregistry.Handle(mux, a, "backups_v2", pattern, h)
}

func unix(sec int64) time.Time {
	if sec == 0 {
		return time.Time{}
	}
	return time.Unix(sec, 0).UTC()
}
