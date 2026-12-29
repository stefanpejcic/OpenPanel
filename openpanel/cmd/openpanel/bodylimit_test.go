package main

import (
	"bytes"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gorilla/sessions"

	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
)

func TestLimitAnonymousBody(t *testing.T) {
	store := sessions.NewCookieStore([]byte("test-key"))
	var got int64
	var readErr error
	h := limitAnonymousBody(store, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got, readErr = io.Copy(io.Discard, r.Body)
	}))

	login := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodGet, "/", nil)
	sess, _ := store.Get(req, session.CookieName)
	sess.Values["user_id"] = 7
	if err := sess.Save(req, login); err != nil {
		t.Fatal(err)
	}
	cookie := login.Result().Cookies()[0]

	big := bytes.Repeat([]byte("a"), maxAnonymousBody+10)
	for _, c := range []struct {
		name     string
		body     []byte
		chunked  bool
		loggedIn bool
		cut      bool
	}{
		{"small anonymous", []byte("username=a"), false, false, false},
		{"big anonymous", big, false, false, true},
		{"big anonymous chunked", big, true, false, true},
		{"big logged in", big, false, true, false},
		{"big logged in chunked", big, true, true, false},
	} {
		r := httptest.NewRequest(http.MethodPost, "/login", bytes.NewReader(c.body))
		if c.chunked {
			r.ContentLength = -1
		}
		if c.loggedIn {
			r.AddCookie(cookie)
		} else {
			r.AddCookie(&http.Cookie{Name: session.CookieName, Value: "garbage"})
		}
		h.ServeHTTP(httptest.NewRecorder(), r)
		if (readErr != nil) != c.cut || (!c.cut && got != int64(len(c.body))) {
			t.Errorf("%s: read %d of %d, err %v", c.name, got, len(c.body), readErr)
		}
	}
}
