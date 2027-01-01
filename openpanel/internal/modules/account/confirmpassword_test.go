package account

import (
	"context"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/gorilla/sessions"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
	"gist.github.com/stefanpejcic/openpanel/internal/core/werkzeugpw"
)

func confirmApp(t *testing.T) *appctx.App {
	t.Helper()
	hash, err := werkzeugpw.GeneratePasswordHash("right-password")
	if err != nil {
		t.Fatal(err)
	}
	a, _ := newFakeApp(t, nil, map[int]*fakeUser{
		7: {username: "demo", email: "old@example.com", context: "ctx+account", password: hash},
		8: {username: "with2fa", email: "b@example.com", context: "ctx+account", password: hash, twofa: true},
	})
	return a
}

// loggedIn is a session opened the given way some time ago
func loggedIn(a *appctx.App, userID, via string, ago time.Duration) *sessions.Session {
	a.Cache.Raw().HSet(context.Background(), "session:"+userID+":tok", map[string]any{"login": via, "created_at": time.Now().UTC().Add(-ago).Format(isoLayout)})
	return &sessions.Session{Values: map[any]any{"session_token": "tok"}}
}

func confirmRequest(ip, password string) *http.Request {
	r := httptest.NewRequest("POST", "/account", nil)
	r.RemoteAddr = ip + ":1000"
	r.Form = url.Values{"current_password": {password}}
	return r
}

func TestWhoIsAskedForTheCurrentPassword(t *testing.T) {
	a := confirmApp(t)
	for _, c := range []struct {
		via  string
		ago  time.Duration
		want bool
	}{
		{"password", time.Minute, true},
		{"2fa", time.Minute, true},
		{"", time.Minute, true}, // logged in before the update
		{"passkey", time.Minute, false},
		{"passkey", time.Hour, true},
		{loginAutologin, time.Minute, false},
		{loginAutologin, time.Hour, true},
	} {
		if got := needsCurrentPassword(context.Background(), a, loggedIn(a, "7", c.via, c.ago), 7); got != c.want {
			t.Errorf("%q %s ago: asked %v, want %v", c.via, c.ago, got, c.want)
		}
	}
	if !needsCurrentPassword(context.Background(), a, &sessions.Session{Values: map[any]any{}}, 7) {
		t.Error("a session without a record must be asked")
	}
}

func TestCurrentPasswordIsChecked(t *testing.T) {
	a := confirmApp(t)
	sess := loggedIn(a, "7", "password", 0)
	if msg := checkCurrentPassword(a, confirmRequest("203.0.113.1", ""), sess, 7, "demo"); !strings.Contains(msg, "Enter your current password") {
		t.Errorf("empty: %q", msg)
	}
	if msg := checkCurrentPassword(a, confirmRequest("203.0.113.1", "wrong"), sess, 7, "demo"); !strings.Contains(msg, "is wrong") {
		t.Errorf("wrong: %q", msg)
	}
	if msg := checkCurrentPassword(a, confirmRequest("203.0.113.1", "right-password"), sess, 7, "demo"); msg != "" {
		t.Errorf("right: %q", msg)
	}
	// 2FA was passed at login, the password alone is enough here
	if msg := checkCurrentPassword(a, confirmRequest("203.0.113.1", "right-password"), loggedIn(a, "8", "2fa", 0), 8, "with2fa"); msg != "" {
		t.Errorf("2fa account: %q", msg)
	}
}

func TestCurrentPasswordSharesTheLoginLimit(t *testing.T) {
	a := confirmApp(t)
	sess := loggedIn(a, "7", "password", 0)
	for range 3 {
		newLoginRateLimiter(a).Allow("203.0.113.2") // the login page
	}
	for range 2 {
		checkCurrentPassword(a, confirmRequest("203.0.113.2", "wrong"), sess, 7, "demo")
	}
	if msg := checkCurrentPassword(a, confirmRequest("203.0.113.2", "right-password"), sess, 7, "demo"); !strings.Contains(msg, "Too many attempts") {
		t.Errorf("6th attempt: %q", msg)
	}
	if msg := checkCurrentPassword(a, confirmRequest("203.0.113.3", "right-password"), sess, 7, "demo"); msg != "" {
		t.Errorf("another address: %q", msg)
	}
}

func TestRightPasswordsDontUseUpTheLimit(t *testing.T) {
	a := confirmApp(t)
	sess := loggedIn(a, "7", "password", 0)
	for i := range 10 {
		if msg := checkCurrentPassword(a, confirmRequest("203.0.113.5", "right-password"), sess, 7, "demo"); msg != "" {
			t.Fatalf("change %d: %q", i+1, msg)
		}
	}
}

func TestAccountPageRefusesAWrongCurrentPassword(t *testing.T) {
	a := confirmApp(t)
	r := confirmRequest("203.0.113.4", "")
	sess, _ := a.Sessions.Get(r, session.CookieName)
	sess.Values["session_token"] = "tok"
	loggedIn(a, "7", "password", 0)
	r = auth.WithAIAssistant(r, 7)
	r.Body = http.NoBody
	r.Form, r.PostForm = url.Values{"email": {"new@example.com"}, "current_password": {"wrong"}}, url.Values{}
	w := httptest.NewRecorder()
	handleAccountSettings(a, w, r)
	if w.Code != http.StatusFound || w.Header().Get("Location") != "/account" {
		t.Fatalf("got %d to %q", w.Code, w.Header().Get("Location"))
	}
	store := fakeStores[t.Name()]
	for _, q := range store.execs {
		if strings.HasPrefix(q, "UPDATE users") {
			t.Errorf("changed anyway: %s", q)
		}
	}
}

func TestAIAssistantCantChangeEmailOrPassword(t *testing.T) {
	a := confirmApp(t)
	r := httptest.NewRequest("PATCH", "/api/account", strings.NewReader(`{"email":"new@example.com"}`))
	w := httptest.NewRecorder()
	apiAccountUpdate(a, w, auth.WithAIAssistant(r, 7))
	if w.Code != http.StatusForbidden {
		t.Errorf("got %d %s", w.Code, w.Body)
	}
}
