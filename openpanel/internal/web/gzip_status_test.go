package web

import (
	"compress/gzip"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

// the login page sends its status before the content type and went out uncompressed
func TestGzipStatusFirst(t *testing.T) {
	page := "<!doctype html><html>" + strings.Repeat("login ", 2000) + "</html>"
	for name, c := range map[string]struct {
		handler http.HandlerFunc
		status  int
		gzip    bool
		body    string
	}{
		"type after status": {func(w http.ResponseWriter, _ *http.Request) {
			w.WriteHeader(http.StatusUnauthorized)
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			_, _ = io.WriteString(w, page)
		}, http.StatusUnauthorized, true, page},
		"no type": {func(w http.ResponseWriter, _ *http.Request) {
			w.WriteHeader(http.StatusOK)
			_, _ = io.WriteString(w, page)
		}, http.StatusOK, true, page},
		"picture": {func(w http.ResponseWriter, _ *http.Request) {
			w.WriteHeader(http.StatusOK)
			_, _ = io.WriteString(w, "\x89PNG\x0D\x0A\x1A\x0A")
		}, http.StatusOK, false, "\x89PNG\x0D\x0A\x1A\x0A"},
		"no body":    {func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusTeapot) }, http.StatusTeapot, false, ""},
		"no content": {func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusNoContent) }, http.StatusNoContent, false, ""},
		"first status wins": {func(w http.ResponseWriter, _ *http.Request) {
			w.WriteHeader(http.StatusNotFound)
			w.WriteHeader(http.StatusOK)
		}, http.StatusNotFound, false, ""},
		"flushed": {func(w http.ResponseWriter, _ *http.Request) {
			w.WriteHeader(http.StatusAccepted)
			w.(http.Flusher).Flush()
			_, _ = io.WriteString(w, "later")
		}, http.StatusAccepted, false, "later"},
	} {
		srv := httptest.NewServer(Gzip(c.handler))
		req, _ := http.NewRequest(http.MethodGet, srv.URL, nil)
		req.Header.Set("Accept-Encoding", "gzip")
		resp, err := http.DefaultTransport.RoundTrip(req)
		if err != nil {
			t.Fatal(name, err)
		}
		var body io.Reader = resp.Body
		zipped := resp.Header.Get("Content-Encoding") == "gzip"
		if zipped {
			if body, err = gzip.NewReader(resp.Body); err != nil {
				t.Fatal(name, err)
			}
		}
		b, _ := io.ReadAll(body)
		_ = resp.Body.Close()
		srv.Close()
		if resp.StatusCode != c.status || zipped != c.gzip || string(b) != c.body {
			t.Errorf("%s: status %d, gzip %v, %d bytes", name, resp.StatusCode, zipped, len(b))
		}
	}
}
