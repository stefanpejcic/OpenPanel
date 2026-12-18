package emails

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"net/url"
	"os/exec"
	"strconv"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/apiregistry"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// 500 is also the most opencli gives at once
const trackPerPage, trackMaxPerPage = 50, 500

// RegisterTrack wires the Track delivery routes onto mux.
func RegisterTrack(mux *http.ServeMux, a *appctx.App) {
	requireLogin := func(h http.HandlerFunc) http.Handler {
		return auth.RequireLogin(a, "email_track")(h)
	}

	mux.Handle("GET /emails/track", requireLogin(func(w http.ResponseWriter, r *http.Request) { renderTrackPage(a, w, r) }))
	mux.Handle("GET /emails/track/data", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleTrackData(a, w, r) }))

	// API gets the same email_track gate as the page
	apiregistry.Handle(mux, a, "email_track", "GET /api/emails/track", func(w http.ResponseWriter, r *http.Request) { handleTrackData(a, w, r) })
}

// trackEmail is one row of opencli email-track list
type trackEmail struct {
	ID          string `json:"id"`
	Time        int64  `json:"time"`
	Updated     int64  `json:"updated"`
	Direction   string `json:"direction"`
	From        string `json:"from"`
	To          string `json:"to"`
	ForwardedTo string `json:"forwarded_to"`
	Login       string `json:"login"`
	MessageID   string `json:"message_id"`
	Size        int64  `json:"size"`
	Status      string `json:"status"`
	Kind        string `json:"kind"`
	Reason      string `json:"reason"`
	Relay       string `json:"relay"`
	Folder      string `json:"folder"`
	Tries       int    `json:"tries"`
	Events      []struct {
		Time  int64  `json:"t"`
		Code  string `json:"code"`
		Text  string `json:"text,omitempty"`
		Relay string `json:"relay,omitempty"`
	} `json:"events"`
}

type trackList struct {
	Days   int            `json:"days"`
	Total  int            `json:"total"`
	Counts map[string]int `json:"counts"`
	Rows   []trackEmail   `json:"rows"`
}

// a var so tests can skip opencli
var trackRun = func(ctx context.Context, args ...string) ([]byte, error) {
	ctx, cancel := context.WithTimeout(ctx, 20*time.Second)
	defer cancel()
	return exec.CommandContext(ctx, "opencli", append([]string{"email-track", "list", "--json"}, args...)...).Output()
}

var (
	trackDirections = map[string]bool{"in": true, "out": true}
	trackStatuses   = map[string]bool{"delivered": true, "queued": true, "failed": true, "rejected": true, "blocked": true}
)

// trackArgs turns the query string into opencli options, unknown values are left out
func trackArgs(username string, q url.Values) (args []string, page, perPage int) {
	args = []string{"--user=" + username}
	if s := strings.TrimSpace(strings.ReplaceAll(q.Get("search"), "\x00", "")); s != "" {
		if len(s) > 200 {
			s = strings.ToValidUTF8(s[:200], "")
		}
		args = append(args, "--search="+s)
	}
	if d := q.Get("direction"); trackDirections[d] {
		args = append(args, "--direction="+d)
	}
	if s := q.Get("status"); trackStatuses[s] {
		args = append(args, "--status="+s)
	}
	for _, k := range []string{"from", "to"} {
		if n, err := strconv.ParseInt(q.Get(k), 10, 64); err == nil && n > 0 {
			args = append(args, "--"+k+"="+strconv.FormatInt(n, 10))
		}
	}
	perPage = min(max(web.AtoiDefault(q.Get("per_page"), trackPerPage), 1), trackMaxPerPage)
	page = min(max(web.AtoiDefault(q.Get("page"), 1), 1), 1_000_000)
	return append(args, "--limit="+strconv.Itoa(perPage), "--offset="+strconv.Itoa((page-1)*perPage)), page, perPage
}

func handleTrackData(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	_, username, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	args, page, perPage := trackArgs(username, r.URL.Query())
	out, err := trackRun(r.Context(), args...)
	list := trackList{}
	if err == nil {
		err = json.Unmarshal(out, &list)
	}
	if err != nil {
		log.Printf("EMAILS - email-track for %s failed: %v", username, err)
		web.WriteJSON(w, http.StatusInternalServerError, map[string]any{"error": web.Tr(a, r, "Could not read the email history.")})
		return
	}
	if list.Rows == nil {
		list.Rows = []trackEmail{}
	}
	web.WriteJSON(w, http.StatusOK, map[string]any{
		"days": list.Days, "total": list.Total, "counts": list.Counts, "emails": list.Rows,
		"page": page, "per_page": perPage, "pages": max(1, (list.Total+perPage-1)/perPage),
	})
}

// TrackPageData is emails/track.html's template context.
type TrackPageData struct {
	web.LayoutData
}

func renderTrackPage(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	layout, _, err := web.BuildLayoutData(a, w, r, "Track delivery")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	if err := trackPage.Render(w, http.StatusOK, TrackPageData{LayoutData: layout}); err != nil {
		log.Printf("EMAILS - track template render error: %v", err)
	}
}
