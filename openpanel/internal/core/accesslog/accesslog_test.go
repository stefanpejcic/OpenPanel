package accesslog

import (
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestSanitizeURI(t *testing.T) {
	cases := []struct{ path, query, want string }{
		{"/files", "path=/var/www&page=2", "/files?path=/var/www&page=2"},
		{"/login_autologin", "admin_token=abc123&impersonate=1", "/login_autologin?admin_token=REDACTED&impersonate=REDACTED"},
		{"/dynamic-dns/update", "token=s3cr3t&domain=a.example.com", "/dynamic-dns/update?token=REDACTED&domain=a.example.com"},
		{"/x", "Password=hunter2&API_KEY=k&otp_code=1&flag", "/x?Password=REDACTED&API_KEY=REDACTED&otp_code=REDACTED&flag"},
		{"/reset_password/deadbeef", "", "/reset_password/REDACTED"},
		{"/git-webhook/bob/tok123", "", "/git-webhook/bob/REDACTED"},
		{"/account/sessions/terminate/abc", "", "/account/sessions/terminate/REDACTED"},
		{"/api/account/sessions/abc", "", "/api/account/sessions/REDACTED"},
		{"/reset_password/", "", "/reset_password/"},
	}
	for _, c := range cases {
		if got := SanitizeURI(c.path, c.query); got != c.want {
			t.Errorf("SanitizeURI(%q, %q) = %q, want %q", c.path, c.query, got, c.want)
		}
	}
}

func TestMiddlewareWritesSanitizedLine(t *testing.T) {
	path := filepath.Join(t.TempDir(), "access.log")
	l, err := Open(path, func(_ context.Context, id int) string {
		if id == 7 {
			return "alice"
		}
		return ""
	})
	if err != nil {
		t.Fatal(err)
	}
	h := l.Middleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		SetUser(r.Context(), 7, "session")
		w.WriteHeader(http.StatusTeapot)
		w.Write([]byte("hello"))
	}))
	req := httptest.NewRequest("GET", "/login_autologin?admin_token=topsecret&next=/files", nil)
	req.Header.Set("User-Agent", "test-agent")
	h.ServeHTTP(httptest.NewRecorder(), req)
	if err := l.Close(); err != nil {
		t.Fatal(err)
	}

	b, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	line := string(b)
	if strings.Contains(line, "topsecret") {
		t.Fatalf("token leaked into the log: %s", line)
	}
	for _, want := range []string{" alice session ", `"GET /login_autologin?admin_token=REDACTED&next=/files HTTP/1.1"`, " 418 5 ", `"test-agent"`} {
		if !strings.Contains(line, want) {
			t.Errorf("line %q is missing %q", line, want)
		}
	}
}

func TestAnonymousRequestAndUnknownUser(t *testing.T) {
	path := filepath.Join(t.TempDir(), "access.log")
	l, err := Open(path, nil)
	if err != nil {
		t.Fatal(err)
	}
	h := l.Middleware(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/known" {
			SetUser(r.Context(), 3, "jwt")
		} else {
			SetUser(r.Context(), 0, "session")
		}
	}))
	h.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest("GET", "/login", nil))
	h.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest("GET", "/known", nil))
	l.Close()

	b, _ := os.ReadFile(path)
	lines := strings.Split(strings.TrimSpace(string(b)), "\n")
	if len(lines) != 2 {
		t.Fatalf("want 2 lines, got %d: %q", len(lines), b)
	}
	if !strings.Contains(lines[0], " - - ") {
		t.Errorf("anonymous line should have - for user and via: %q", lines[0])
	}
	if !strings.Contains(lines[1], " uid:3 jwt ") {
		t.Errorf("unknown user should fall back to the id: %q", lines[1])
	}
}

func TestSetUserOutsideMiddlewareIsNoop(t *testing.T) {
	SetUser(context.Background(), 1, "session")
}
