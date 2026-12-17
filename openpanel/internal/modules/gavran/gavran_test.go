package gavran

import (
	"encoding/base64"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"testing"
)

func TestServePassesTheAccountLogin(t *testing.T) {
	var got *http.Request
	gv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got = r
		if r.URL.Path == "/go" {
			http.Redirect(w, r, "/db/shop", http.StatusSeeOther)
			return
		}
		w.Header().Set("X-Frame-Options", "DENY")
		w.Write([]byte("ok"))
	}))
	defer gv.Close()
	dir := t.TempDir()
	envPath = filepath.Join(dir, "gavran.env")
	os.WriteFile(envPath, []byte("GAVRAN_SECRET_KEY=x\nGAVRAN_EMBED_SECRET=\"0123456789abcdef0123456789abcdef\"\n"), 0o600)
	envValue = func(userContext, key string) (string, bool) {
		v := map[string]string{"MYSQL_ROOT_PASSWORD": "my'pass", "POSTGRES_PASSWORD": "pg-pass"}[key]
		return v, v != ""
	}
	target, _ := url.Parse(gv.URL)
	rt := route{target: target, base: "/gavran/postgresql", exit: "/postgresql", name: "PostgreSQL", login: postgresLogin}

	r := httptest.NewRequest("POST", "/gavran/postgresql/api/query?x=1", nil)
	r.Header.Set("Cookie", "openpanel_session=s; OPENPANEL_CSRF=c; gavran_theme=dark")
	r.Header.Set("X-Gavran-Embed-User", "someone-else")
	rec := httptest.NewRecorder()
	rec.Header().Set("X-Frame-Options", "SAMEORIGIN")
	rt.serve(rec, r, "alice")

	if rec.Code != 200 || got == nil {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	if got.URL.Path != "/api/query" || got.URL.RawQuery != "x=1" {
		t.Errorf("path %q %q", got.URL.Path, got.URL.RawQuery)
	}
	pass, _ := base64.StdEncoding.DecodeString(got.Header.Get("X-Gavran-Embed-Password"))
	want := map[string]string{
		"X-Gavran-Embed-Secret": "0123456789abcdef0123456789abcdef",
		"X-Gavran-Embed-Server": "PostgreSQL:alice",
		"X-Gavran-Embed-User":   "postgres",
		"X-Gavran-Embed-Base":   "/gavran/postgresql",
		"X-Gavran-Embed-Exit":   "/postgresql",
		"Cookie":                "gavran_theme=dark",
	}
	for k, v := range want {
		if got.Header.Get(k) != v {
			t.Errorf("%s = %q, want %q", k, got.Header.Get(k), v)
		}
	}
	if got.Host != "example.com" {
		t.Errorf("host %q, Gavran's cross-origin check needs the browser's", got.Host)
	}
	if string(pass) != "pg-pass" {
		t.Errorf("password %q", pass)
	}
	if xfo := rec.Header().Values("X-Frame-Options"); len(xfo) != 1 || xfo[0] != "DENY" {
		t.Errorf("framing %v", xfo)
	}

	rec = httptest.NewRecorder()
	rt.serve(rec, httptest.NewRequest("GET", "/gavran/postgresql/go", nil), "alice")
	if loc := rec.Header().Get("Location"); loc != "/gavran/postgresql/db/shop" {
		t.Errorf("redirect %q", loc)
	}
}

func TestServeWithoutLogin(t *testing.T) {
	envPath = filepath.Join(t.TempDir(), "missing.env")
	envValue = func(string, string) (string, bool) { return "", false }
	rt := route{target: &url.URL{Scheme: "http", Host: "127.0.0.1:1"}, base: "/gavran/mysql", exit: "/mysql", name: "MySQL", login: mysqlLogin}
	rec := httptest.NewRecorder()
	rt.serve(rec, httptest.NewRequest("GET", "/gavran/mysql/", nil), "alice")
	if rec.Code != http.StatusServiceUnavailable {
		t.Errorf("%d", rec.Code)
	}
}

func TestBackendURL(t *testing.T) {
	envPath = filepath.Join(t.TempDir(), "gavran.env")
	for content, want := range map[string]string{
		"GAVRAN_EMBED_SECRET=x\n":                             "http://172.20.0.10:8080",
		"GAVRAN_EMBED_SECRET=x\nGAVRAN_ADDRESS=172.20.0.12\n": "http://172.20.0.12:8080",
		"GAVRAN_ADDRESS=evil.example\n":                       "http://172.20.0.10:8080",
	} {
		os.WriteFile(envPath, []byte(content), 0o600)
		if got := backendURL().String(); got != want {
			t.Errorf("%q: %s, want %s", content, got, want)
		}
	}
}
