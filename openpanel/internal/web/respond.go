package web

import (
	"context"
	"encoding/json"
	"net/http"
	"net/url"
	"strconv"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/flash"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
)

func WriteJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

// WriteNDJSON writes one line of a streamed install/progress response and flushes it straight away
func WriteNDJSON(w http.ResponseWriter, flusher http.Flusher, canFlush bool, v map[string]any) {
	b, _ := json.Marshal(v)
	_, _ = w.Write(b)
	_, _ = w.Write([]byte("\n"))
	if canFlush {
		flusher.Flush()
	}
}

func Flash(a *appctx.App, w http.ResponseWriter, r *http.Request, category, message string) {
	sess, _ := a.Sessions.Get(r, session.CookieName)
	flash.Add(sess, category, message)
	_ = a.Sessions.Save(r, w, sess)
}

// QuickForm is true for the short forms on the dashboard, they get JSON back instead of another page
func QuickForm(r *http.Request) bool { return r.Header.Get("X-Dashboard-Form") == "1" }

// QuickContext keeps a request running after the browser leaves, only for requests that ask for it
func QuickContext(r *http.Request) *http.Request {
	if !QuickForm(r) {
		return r
	}
	return r.WithContext(context.WithoutCancel(r.Context()))
}

// keepForm is a form with data-keep, it stays open when the server says no
func keepForm(r *http.Request) bool { return r.Header.Get("X-Keep-Form") == "1" }

func FlashRedirect(a *appctx.App, w http.ResponseWriter, r *http.Request, category, message, path string) {
	if QuickForm(r) {
		key := "error"
		if category == "success" {
			key = "ok"
		}
		WriteJSON(w, http.StatusOK, map[string]any{key: Tr(a, r, message)})
		return
	}
	if keepForm(r) {
		// keep-form.js shows the error in the form, nothing typed is lost
		if category != "success" {
			WriteJSON(w, http.StatusOK, map[string]any{"error": Tr(a, r, message)})
			return
		}
		Flash(a, w, r, category, message)
		WriteJSON(w, http.StatusOK, map[string]any{"go": path})
		return
	}
	Flash(a, w, r, category, message)
	http.Redirect(w, r, path, http.StatusFound)
}

// IsLocalPath only lets through same-site paths like /website?domain=x, browsers read /\host as //host and drop tabs and newlines
func IsLocalPath(p string) bool {
	if !strings.HasPrefix(p, "/") || strings.HasPrefix(p, "//") || strings.HasPrefix(p, "/\\") || strings.ContainsAny(p, "\\\t\r\n") {
		return false
	}
	u, err := url.Parse(p)
	return err == nil && u.Scheme == "" && u.Host == ""
}

func FormOr(r *http.Request, key, def string) string {
	if v := r.FormValue(key); v != "" {
		return v
	}
	return def
}

// FormText reads a textarea field, browsers post those with CRLF and files on disk should keep LF
func FormText(r *http.Request, key string) string {
	return strings.ReplaceAll(r.FormValue(key), "\r\n", "\n")
}

func AtoiDefault(s string, def int) int {
	if v, err := strconv.Atoi(s); err == nil {
		return v
	}
	return def
}

// WithForm clones r as a POST carrying values as both Form and PostForm, so a UI handler reading r.FormValue sees an API's JSON body fields
func WithForm(r *http.Request, values url.Values) *http.Request {
	clone := r.Clone(r.Context())
	clone.Method = http.MethodPost
	clone.Form = values
	clone.PostForm = values
	return clone
}
