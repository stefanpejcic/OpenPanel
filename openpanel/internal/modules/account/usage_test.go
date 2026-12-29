package account

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/apiregistry"
	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
	"gist.github.com/stefanpejcic/openpanel/internal/core/usage"
)

// countUses starts counting into a temp folder, the returned func stops it and reads what was saved
func countUses(t *testing.T) func() usage.Day {
	t.Helper()
	old := usage.Dir
	usage.Dir = filepath.Join(t.TempDir(), "usage")
	stop := usage.Start()
	t.Cleanup(func() { stop(); usage.Dir = old })
	return func() usage.Day {
		stop()
		b, err := os.ReadFile(filepath.Join(usage.Dir, time.Now().Format(time.DateOnly)+".json"))
		if os.IsNotExist(err) {
			return nil
		}
		var d usage.Day
		if err != nil || json.Unmarshal(b, &d) != nil {
			t.Fatalf("usage file: %v %s", err, b)
		}
		return d
	}
}

// loginCookie is a logged in session of user 7, support marks it as opened by an admin
func loginCookie(t *testing.T, a *appctx.App, support bool) *http.Cookie {
	t.Helper()
	a.SessionDuration, a.MaxSessionLifetime = time.Hour, time.Hour
	if err := a.Cache.Raw().HSet(context.Background(), "session:7:tok", map[string]any{
		"ip_address": "192.0.2.1", "created_at": time.Now().UTC().Format(isoLayout), "username": "alice",
	}).Err(); err != nil {
		t.Fatal(err)
	}
	r, w := httptest.NewRequest("GET", "/", nil), httptest.NewRecorder()
	sess, _ := a.Sessions.Get(r, session.CookieName)
	sess.Values["user_id"], sess.Values["session_token"] = 7, "tok"
	if support {
		sess.Values[session.SupportKey] = true
	}
	if err := sess.Save(r, w); err != nil {
		t.Fatal(err)
	}
	return w.Result().Cookies()[0]
}

func browse(h http.Handler, cookie *http.Cookie, method, path, accept string) int {
	r := httptest.NewRequest(method, path, nil)
	r.AddCookie(cookie)
	r.Header.Set("Accept", accept)
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	return w.Code
}

const pageLoad = "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"

// usageMux has a few pages behind the real RequireLogin
func usageMux(a *appctx.App) http.Handler {
	mux := http.NewServeMux()
	page := func(pattern string, status int, features ...string) {
		mux.Handle(pattern, auth.RequireLogin(a, features...)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(status) })))
	}
	page("/websites", 200, "websites")
	page("/dns", 200, "dns")
	page("/shared", 200, "docker", "dns")
	page("/broken", 500, "websites")
	page("/missing", 404, "websites")
	page("/icon", 200)
	mux.Handle("/crash", auth.RequireLogin(a, "websites")(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { panic("boom") })))
	mux.Handle("/stream", auth.RequireLogin(a, "websites")(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, hijack := w.(http.Hijacker)
		if f, ok := w.(http.Flusher); !ok || !hijack {
			w.WriteHeader(http.StatusTeapot)
		} else {
			f.Flush()
		}
	})))
	return auth.LoadUser(a)(mux)
}

func TestPagesAndWritesCountBackgroundLoadsDont(t *testing.T) {
	_, _, a := scopedMuxApp(t)
	h, cookie, saved := usageMux(a), loginCookie(t, a, false), countUses(t)

	browse(h, cookie, "GET", "/websites", pageLoad)
	browse(h, cookie, "GET", "/dns", "*/*")
	browse(h, cookie, "GET", "/dns", "application/json")
	browse(h, cookie, "POST", "/websites", "*/*")
	browse(h, cookie, "GET", "/broken", "*/*")
	browse(h, cookie, "GET", "/missing", pageLoad)
	browse(h, cookie, "GET", "/icon", pageLoad)
	if code := browse(h, cookie, "GET", "/stream", "*/*"); code != 200 {
		t.Errorf("streaming doesn't work through the counter: %d", code)
	}

	d := saved()
	if got := d["websites"]["7"]["session"]; got != (usage.Count{2, 1, 1}) {
		t.Errorf("websites = %v, want 2 uses, 1 write, 1 error", got)
	}
	if len(d) != 1 {
		t.Errorf("only websites was used, got %v", d)
	}
}

func TestSharedRouteCountsForTheFeatureTheAccountHas(t *testing.T) {
	_, _, a := scopedMuxApp(t)
	h, cookie, saved := usageMux(a), loginCookie(t, a, false), countUses(t)
	browse(h, cookie, "GET", "/shared", pageLoad)
	if d := saved(); len(d) != 1 || d["dns"]["7"]["session"][0] != 1 {
		t.Fatalf("got %v, want one use of dns", d)
	}
}

func TestCrashCountsAsError(t *testing.T) {
	_, _, a := scopedMuxApp(t)
	h, cookie, saved := usageMux(a), loginCookie(t, a, false), countUses(t)
	func() {
		defer func() {
			if recover() == nil {
				t.Error("the panic should still reach net/http")
			}
		}()
		browse(h, cookie, "GET", "/crash", "*/*")
	}()
	if d := saved(); d["websites"]["7"]["session"] != (usage.Count{0, 0, 1}) {
		t.Fatalf("got %v, want one error", d)
	}
}

func TestAdminLoggedInAsUserIsNotCounted(t *testing.T) {
	_, _, a := scopedMuxApp(t)
	h, cookie, saved := usageMux(a), loginCookie(t, a, true), countUses(t)
	if code := browse(h, cookie, "GET", "/websites", pageLoad); code != 200 {
		t.Fatalf("got %d", code)
	}
	browse(h, cookie, "POST", "/websites", "*/*")
	if d := saved(); len(d) != 0 {
		t.Fatalf("got %v, want nothing", d)
	}
}

func TestMCPCallCountsForItsOwnFeature(t *testing.T) {
	h, store := scopedMux(t)
	store.addScopedToken(7, fullToken, "agent", "full", "")
	saved := countUses(t)
	if rec := bearer(h, "POST", "/api/testdns", fullToken, `{}`); rec.Code != http.StatusNoContent {
		t.Fatalf("got %d %s", rec.Code, rec.Body)
	}
	bearer(h, "POST", "/mcp", fullToken, `{"jsonrpc":"2.0","id":1,"method":"ping"}`)
	bearer(h, "GET", "/api/sites/shop.example", fullToken, "")
	d := saved()
	for _, f := range []string{"dns", "mcp", "websites"} {
		if d[f]["7"]["mcp_token"][0] != 1 {
			t.Errorf("%s = %v, want one use by token", f, d[f])
		}
	}
}

// a replay carries the outer request's context, neither may change the other's feature
func TestAssistantReplayCountsApartFromTheChat(t *testing.T) {
	_, _, a := scopedMuxApp(t, "ai_assistant")
	mux := http.NewServeMux()
	apiregistry.Handle(mux, a, "dns", "POST /api/testdns", func(w http.ResponseWriter, r *http.Request) {})
	mux.Handle("/ai/chat", auth.RequireLogin(a, "ai_assistant")(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		req := httptest.NewRequestWithContext(r.Context(), "POST", "/api/testdns", strings.NewReader(`{}`))
		mux.ServeHTTP(httptest.NewRecorder(), auth.WithAIAssistant(req, 7))
	})))
	h := auth.LoadUser(a)(mux)

	cookie, saved := loginCookie(t, a, false), countUses(t)
	browse(h, cookie, "POST", "/ai/chat", "*/*")
	d := saved()
	if d["ai_assistant"]["7"]["session"] != (usage.Count{1, 1, 0}) || d["dns"]["7"]["ai_assistant"] != (usage.Count{1, 1, 0}) {
		t.Fatalf("got %v", d)
	}

	cookie, saved = loginCookie(t, a, true), countUses(t)
	browse(h, cookie, "POST", "/ai/chat", "*/*")
	if d := saved(); len(d) != 0 {
		t.Fatalf("an admin's chat was counted: %v", d)
	}
}

func TestPrivacyPage(t *testing.T) {
	page := func(counted bool) string {
		w := httptest.NewRecorder()
		mgr := i18n.NewManager(t.TempDir(), nil)
		if err := privacyPage.Render(w, http.StatusOK, PrivacyPageData{LayoutData: baseLayout(mgr, "/account/privacy"), UsageCounted: counted}); err != nil {
			t.Fatal(err)
		}
		return w.Body.String()
	}
	if s := page(true); !strings.Contains(s, `name="usage_stats" value="on"`) || !strings.Contains(s, " checked>") {
		t.Error("a counted account should see the switch on")
	}
	if strings.Contains(page(false), " checked>") {
		t.Error("an opted out account should see the switch off")
	}
}
