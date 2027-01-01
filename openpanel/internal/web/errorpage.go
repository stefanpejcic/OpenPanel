package web

import (
	"bytes"
	"net/http"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
)

var errorPage = LoadPage("system/error.html")

type errorPageData struct {
	LayoutData
	Heading, Message string
}

// errorWriter holds back a plain text 403 or 404, everything else goes straight through
type errorWriter struct {
	http.ResponseWriter
	status int // 403 or 404 when held back
	sent   bool
	body   bytes.Buffer
}

func (w *errorWriter) WriteHeader(code int) {
	if w.status != 0 {
		return
	}
	if !w.sent && (code == http.StatusForbidden || code == http.StatusNotFound) && strings.HasPrefix(w.Header().Get("Content-Type"), "text/plain") {
		w.status = code
		return
	}
	w.sent = true
	w.ResponseWriter.WriteHeader(code)
}

func (w *errorWriter) Write(b []byte) (int, error) {
	if w.status != 0 {
		return w.body.Write(b)
	}
	w.sent = true
	return w.ResponseWriter.Write(b)
}

func (w *errorWriter) Flush() {
	if w.status != 0 {
		return
	}
	if f, ok := w.ResponseWriter.(http.Flusher); ok {
		w.sent = true
		f.Flush()
	}
}

func (w *errorWriter) Unwrap() http.ResponseWriter { return w.ResponseWriter }

// ErrorPages shows a plain 403 or 404 inside the panel when it's opened in the browser, fetch and the API still get the text
func ErrorPages(a *appctx.App) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.Method != http.MethodGet || r.Header.Get("Sec-Fetch-Dest") != "document" || strings.HasPrefix(r.URL.Path, "/api/") {
				next.ServeHTTP(w, r)
				return
			}
			ew := &errorWriter{ResponseWriter: w}
			next.ServeHTTP(ew, r)
			if ew.status == 0 {
				return
			}
			// without a session in use there is no page, menu or text, only the login
			auth.RequireLogin(a)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { renderErrorPage(a, w, r, ew) })).ServeHTTP(w, r)
		})
	}
}

func renderErrorPage(a *appctx.App, w http.ResponseWriter, r *http.Request, ew *errorWriter) {
	plain := func() {
		w.WriteHeader(ew.status)
		_, _ = w.Write(ew.body.Bytes())
	}
	layout, _, err := BuildLayoutData(a, w, r, "Page not found")
	if err != nil {
		plain()
		return
	}
	data := errorPageData{LayoutData: layout, Heading: "Page not found", Message: "This page doesn't exist, or the feature is turned off on this server."}
	if ew.status == http.StatusForbidden {
		data.Title, data.Heading, data.Message = "No access", "No access", "Your account can't open this page."
	}
	// what the handler said, unless it's only the name of the status
	if s := strings.TrimSpace(ew.body.String()); s != "" && len(s) < 300 && s != "404 page not found" && s != "Forbidden" {
		data.Message = s
	}
	if err := errorPage.Render(w, ew.status, data); err != nil {
		plain()
	}
}
