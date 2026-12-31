package main

import (
	"net/http"
	"net/url"
	"strings"

	"github.com/gorilla/sessions"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/filemanager"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/mysql"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

const (
	// maxAnonymousBody is plenty for the login, 2FA and passkey forms
	maxAnonymousBody = 1 << 20
	// maxPageBody is for every page without its own limit, a bulk action on thousands of files still fits
	maxPageBody = 10 << 20
	// maxBuilderBody leaves room for pictures the website builder keeps inside the page
	maxBuilderBody = 100 << 20
	// maxDumpBody is what the PostgreSQL and MongoDB import pages take
	maxDumpBody = 1<<30 + 1<<20
)

// bodyLimit is the biggest request a page takes, a new page with uploads over 10 MB has to be added here
func bodyLimit(a *appctx.App, path string) int64 {
	under := func(p string) bool { return path == p || strings.HasPrefix(path, p+"/") }
	switch {
	case under("/file-manager/upload"):
		return filemanager.UploadBodyLimit(a)
	case under("/file-manager/edit-file"):
		return max(filemanager.EditBodyLimit(a), maxPageBody)
	case under("/mysql/import"):
		return mysql.ImportBodyLimit()
	case under("/postgresql/import"), under("/mongodb/import"):
		return maxDumpBody
	case under("/website-builder/edit"):
		return maxBuilderBody
	}
	return maxPageBody
}

// limitBody turns away bodies that are too big, the csrf check reads the whole form (and spools uploads to disk) before any handler sees it
func limitBody(store sessions.Store, limitFor func(path string) int64, refuse func(http.ResponseWriter, *http.Request, int64), next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		limit := limitFor(r.URL.Path)
		// -1 is a chunked body, its size isn't known
		if r.ContentLength > maxAnonymousBody || r.ContentLength < 0 {
			sess, _ := store.Get(r, session.CookieName)
			if sess == nil || !loggedIn(sess) {
				limit = maxAnonymousBody
			} else if r.ContentLength > limit {
				refuse(w, r, limit)
				return
			}
			r.Body = http.MaxBytesReader(w, r.Body, limit)
		}
		next.ServeHTTP(w, r)
	})
}

// refuseBody answers a request that's over the page's limit without reading it, fetch gets JSON and a form goes back to its page
func refuseBody(a *appctx.App, w http.ResponseWriter, r *http.Request, limit int64) {
	msg := web.Tr(a, r, "The request is too big, this page takes up to %(limit)s MB.", "limit", limit>>20)
	// the browser may still be sending, the connection can't be used again
	w.Header().Set("Connection", "close")
	if back := formPage(r); back != "" {
		web.FlashRedirect(a, w, r, "error", msg, back)
		return
	}
	web.WriteJSON(w, http.StatusRequestEntityTooLarge, map[string]any{"success": false, "error": msg, "message": msg, "errors": []string{msg}})
}

// formPage is the page a plain form was sent from, empty for fetch and XHR
func formPage(r *http.Request) string {
	if r.Header.Get("Sec-Fetch-Mode") != "navigate" {
		return ""
	}
	ref, err := url.Parse(r.Referer())
	if err != nil || ref.Host != r.Host || !web.IsLocalPath(ref.RequestURI()) {
		return "/dashboard"
	}
	return ref.RequestURI()
}

func loggedIn(sess *sessions.Session) bool {
	id, _ := sess.Values["user_id"].(int)
	return id != 0
}
