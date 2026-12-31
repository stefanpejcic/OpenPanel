package main

import (
	"bytes"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gorilla/csrf"
	"github.com/gorilla/sessions"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/config"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
)

func loginCookie(t *testing.T, store sessions.Store) *http.Cookie {
	t.Helper()
	w := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodGet, "/", nil)
	sess, _ := store.Get(req, session.CookieName)
	sess.Values["user_id"] = 7
	if err := sess.Save(req, w); err != nil {
		t.Fatal(err)
	}
	return w.Result().Cookies()[0]
}

func TestLimitBody(t *testing.T) {
	store := sessions.NewCookieStore([]byte("test-key"))
	cookie := loginCookie(t, store)
	const pageLimit = 3 << 20
	var got int64
	var readErr error
	refused := false
	h := limitBody(store, func(string) int64 { return pageLimit },
		func(http.ResponseWriter, *http.Request, int64) { refused = true },
		http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { got, readErr = io.Copy(io.Discard, r.Body) }))

	size := func(n int) []byte { return bytes.Repeat([]byte("a"), n) }
	for _, c := range []struct {
		name                 string
		size                 int
		chunked, loggedIn    bool
		wantCut, wantRefused bool
	}{
		{"small anonymous", 10, false, false, false, false},
		{"big anonymous", maxAnonymousBody + 10, false, false, true, false},
		{"big anonymous chunked", maxAnonymousBody + 10, true, false, true, false},
		{"at the limit", pageLimit, false, true, false, false},
		{"at the limit chunked", pageLimit, true, true, false, false},
		{"over the limit", pageLimit + 1, false, true, false, true},
		{"over the limit chunked", pageLimit + 1, true, true, true, false},
	} {
		r := httptest.NewRequest(http.MethodPost, "/x", bytes.NewReader(size(c.size)))
		if c.chunked {
			r.ContentLength = -1
		}
		if c.loggedIn {
			r.AddCookie(cookie)
		} else {
			r.AddCookie(&http.Cookie{Name: session.CookieName, Value: "garbage"})
		}
		got, readErr, refused = -1, nil, false
		h.ServeHTTP(httptest.NewRecorder(), r)
		if refused != c.wantRefused || (readErr != nil) != c.wantCut || (refused && got != -1) || (!c.wantCut && !refused && got != int64(c.size)) {
			t.Errorf("%s: refused %v, read %d of %d, err %v", c.name, refused, got, c.size, readErr)
		}
	}
}

// failBody fails the test when anything reads it
type failBody struct{ t *testing.T }

func (b failBody) Read([]byte) (int, error) { b.t.Error("the body was read"); return 0, io.EOF }
func (failBody) Close() error               { return nil }

func TestBigUploadIsRefusedBeforeCSRFReadsIt(t *testing.T) {
	store := sessions.NewCookieStore([]byte("test-key"))
	protect := csrf.Protect(bytes.Repeat([]byte("k"), 32), csrf.FieldName("csrf_token"))
	h := limitBody(store, func(string) int64 { return maxPageBody },
		func(w http.ResponseWriter, _ *http.Request, _ int64) { w.WriteHeader(http.StatusRequestEntityTooLarge) },
		protect(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { t.Error("reached the page") })))
	r := httptest.NewRequest(http.MethodPost, "/server/waf", nil)
	r.Body, r.ContentLength = failBody{t}, maxPageBody+1
	r.Header.Set("Content-Type", "multipart/form-data; boundary=x")
	r.AddCookie(loginCookie(t, store))
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if w.Code != http.StatusRequestEntityTooLarge {
		t.Errorf("status %d", w.Code)
	}
}

func TestBodyLimit(t *testing.T) {
	a := &appctx.App{Config: config.Config{"filemanager_upload_size": "100", "filemanager_edit_size": "20"}}
	for path, want := range map[string]int64{
		"/file-manager/upload":            201 << 20,
		"/file-manager/edit-file/a/b.txt": 61 << 20,
		"/mysql/import/shop":              1<<30 + 1<<20,
		"/postgresql/import":              1<<30 + 1<<20,
		"/mongodb/import/x":               1<<30 + 1<<20,
		"/website-builder/edit":           maxBuilderBody,
		"/server/waf":                     maxPageBody,
		"/mysql/importer":                 maxPageBody,
	} {
		if got := bodyLimit(a, path); got != want {
			t.Errorf("%s: %d, want %d", path, got, want)
		}
	}
}

func TestFormPage(t *testing.T) {
	for _, c := range []struct{ mode, referer, want string }{
		{"cors", "http://example.com/files", ""},
		{"", "", ""},
		{"navigate", "http://example.com/mysql/import?db=x", "/mysql/import?db=x"},
		{"navigate", "http://other.example.net/mysql/import", "/dashboard"},
		{"navigate", "", "/dashboard"},
	} {
		r := httptest.NewRequest(http.MethodPost, "/x", nil)
		r.Header.Set("Sec-Fetch-Mode", c.mode)
		r.Header.Set("Referer", c.referer)
		if got := formPage(r); got != c.want {
			t.Errorf("%+v: got %q", c, got)
		}
	}
}
