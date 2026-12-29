package auth

import (
	"context"
	"net/http"
	"strings"

	"gist.github.com/stefanpejcic/openpanel/internal/core/accesslog"
	"gist.github.com/stefanpejcic/openpanel/internal/core/usage"
)

type (
	usedFeatureKey struct{}
	noUsageKey     struct{}
)

type usedFeature struct{ name string }

// withoutUsage also covers what the ai assistant or a bulk action replays from this request
func withoutUsage(r *http.Request) *http.Request {
	return r.WithContext(context.WithValue(r.Context(), noUsageKey{}, true))
}

// setUsedFeature corrects the feature for routes that only learn it from the request body
func setUsedFeature(r *http.Request, feature string) {
	if f, ok := r.Context().Value(usedFeatureKey{}).(*usedFeature); ok {
		f.name = feature
	}
}

// countUsage runs the handler and counts the request for feature, it sits in the gates because only they know which feature a route belongs to
func countUsage(next http.Handler, w http.ResponseWriter, r *http.Request, feature string, userID int, home string) {
	if skip, _ := r.Context().Value(noUsageKey{}).(bool); skip || feature == "" || !usage.Enabled() {
		next.ServeHTTP(w, r)
		return
	}
	f := &usedFeature{feature}
	r = r.WithContext(context.WithValue(r.Context(), usedFeatureKey{}, f))
	rec := accesslog.NewRecorder(w)
	finished := false
	defer func() {
		status := rec.Status()
		if !finished && !rec.Started() {
			status = http.StatusInternalServerError
		}
		usage.Record(f.name, userID, home, string(Via(r)), usageOf(r, status))
	}()
	next.ServeHTTP(rec, r)
	finished = true
}

// usageOf decides what a request counts as, pages load other modules' data in the background and that isn't somebody using them
func usageOf(r *http.Request, status int) usage.Count {
	var n usage.Count
	write := r.Method != http.MethodGet && r.Method != http.MethodHead && r.Method != http.MethodOptions
	page := r.Method == http.MethodGet && strings.HasPrefix(r.Header.Get("Accept"), "text/html")
	refused := status >= 400 && status < 500
	if !refused && (write || page || Via(r) != ViaSession) {
		n[0] = 1
		if write {
			n[1] = 1
		}
	}
	if status >= 500 {
		n[2] = 1
	}
	return n
}
