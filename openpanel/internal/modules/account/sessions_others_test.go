package account

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
)

func TestTerminateOtherSessionsKeepsThisOne(t *testing.T) {
	a := confirmApp(t)
	ctx := context.Background()
	for _, k := range []string{"session:7:here", "session:7:phone", "session:7:work", "session:8:other"} {
		a.Cache.Raw().HSet(ctx, k, "username", "x")
	}
	r := httptest.NewRequest("POST", "/account/sessions/terminate-others", nil)
	sess, _ := a.Sessions.Get(r, session.CookieName)
	sess.Values["user_id"], sess.Values["session_token"] = 7, "here"
	rec := httptest.NewRecorder()
	if err := a.Sessions.Save(r, rec, sess); err != nil {
		t.Fatal(err)
	}
	r = httptest.NewRequest("POST", "/account/sessions/terminate-others", nil)
	for _, c := range rec.Result().Cookies() {
		r.AddCookie(c)
	}
	w := httptest.NewRecorder()
	auth.LoadUser(a)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { handleTerminateOtherSessions(a, w, r) })).ServeHTTP(w, r)
	for k, want := range map[string]int64{"session:7:here": 1, "session:7:phone": 0, "session:7:work": 0, "session:8:other": 1} {
		if n, _ := a.Cache.Raw().Exists(ctx, k).Result(); n != want {
			t.Errorf("%s: %d, want %d", k, n, want)
		}
	}
}

func TestUnknownBrowserIsNotShown(t *testing.T) {
	for in, want := range map[string]string{"Unknown": "", "Unknown browser on Linux": "", "Chrome on Windows": "Chrome on Windows", "": ""} {
		if got := knownBrowser(in); got != want {
			t.Errorf("%q: %q", in, got)
		}
	}
}
