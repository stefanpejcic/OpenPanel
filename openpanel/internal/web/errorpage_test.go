package web

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
)

func TestErrorWriterHoldsOnlyPlainErrors(t *testing.T) {
	for _, c := range []struct {
		name string
		h    http.HandlerFunc
		held int
		body string
	}{
		{"not found", http.NotFound, 404, ""},
		{"forbidden", func(w http.ResponseWriter, r *http.Request) { http.Error(w, "You do not own this domain.", 403) }, 403, ""},
		{"own page", func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "text/html")
			w.WriteHeader(404)
			w.Write([]byte("page"))
		}, 0, "page"},
		{"text file", func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "text/plain")
			w.Write([]byte("log"))
		}, 0, "log"},
		{"server error", func(w http.ResponseWriter, r *http.Request) { http.Error(w, "internal error", 500) }, 0, "internal error\n"},
	} {
		rec := httptest.NewRecorder()
		ew := &errorWriter{ResponseWriter: rec}
		c.h(ew, httptest.NewRequest("GET", "/x", nil))
		if ew.status != c.held || rec.Body.String() != c.body {
			t.Errorf("%s: held %d, sent %q", c.name, ew.status, rec.Body.String())
		}
	}
}

func TestErrorPageRenders(t *testing.T) {
	mgr := i18n.NewManager(t.TempDir(), nil)
	data := errorPageData{LayoutData: LayoutData{Title: "Page not found", PanelDir: "ltr", T: mgr.Translator("en")}, Heading: "Page not found", Message: "Nothing here."}
	rec := httptest.NewRecorder()
	if err := errorPage.Render(rec, http.StatusNotFound, data); err != nil {
		t.Fatal(err)
	}
	if b := rec.Body.String(); rec.Code != 404 || !strings.Contains(b, "Nothing here.") || !strings.Contains(b, `id="sidebar"`) {
		t.Errorf("status %d, page without the message or the panel around it", rec.Code)
	}
}

func TestErrorPagesSendVisitorsToLogin(t *testing.T) {
	for _, h := range []http.HandlerFunc{http.NotFound, func(w http.ResponseWriter, r *http.Request) { http.Error(w, "Forbidden", 403) }} {
		r := httptest.NewRequest("GET", "/nothing-here", nil)
		r.Header.Set("Sec-Fetch-Dest", "document")
		rec := httptest.NewRecorder()
		ErrorPages(nil)(h).ServeHTTP(rec, r)
		if rec.Code != 302 || rec.Header().Get("Location") != "/login" || strings.Contains(rec.Body.String(), "sidebar") {
			t.Errorf("status %d, location %q", rec.Code, rec.Header().Get("Location"))
		}
	}
}
