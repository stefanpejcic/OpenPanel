package main

import (
	"net/http"

	"github.com/gorilla/sessions"

	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
)

// maxAnonymousBody is plenty for the login, 2FA and passkey forms
const maxAnonymousBody = 1 << 20

// limitAnonymousBody caps big bodies of visitors who aren't logged in, the csrf check reads the whole form (and spools uploads to disk) before any handler sees it
func limitAnonymousBody(store sessions.Store, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// -1 is a chunked body, its size isn't known
		if r.ContentLength > maxAnonymousBody || r.ContentLength < 0 {
			sess, _ := store.Get(r, session.CookieName)
			if sess == nil || !loggedIn(sess) {
				r.Body = http.MaxBytesReader(w, r.Body, maxAnonymousBody)
			}
		}
		next.ServeHTTP(w, r)
	})
}

func loggedIn(sess *sessions.Session) bool {
	id, _ := sess.Values["user_id"].(int)
	return id != 0
}
