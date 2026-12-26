package web

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/apirisk"
)

// every login and token check runs it, so a new route under these paths is covered too
func init() { auth.WriteGuard = blockSuspendedSites }

// what works on a website, email, FTP, files and databases of a suspended domain stay open
var sitePaths = []string{
	"website", "website-builder", "sites", "wordpress", "wp-cli", "pm2", "waf", "bot-control", "bot_control", "git", "cache", "varnish",
	"nodejs", "python", "java", "ruby", "dotnet", "auto-installer", "dynamic-dns", "snuffleupagus",
	"dokuwiki", "drupal", "flarum", "joomla", "matomo", "mediawiki", "moodle", "nextcloud", "ojs", "opencart", "phpbb", "prestashop", "sofawiki", "tinyfilemanager", "tinyphotogallery",
}

func siteWrite(r *http.Request) bool {
	switch r.Method {
	case http.MethodGet:
		// a few wp-cli actions of the API change the site with a GET
		return strings.Contains(r.URL.Path, "/wp-cli/") && apirisk.ForRequest(r) != apirisk.Read
	case http.MethodHead, http.MethodOptions:
		return false
	}
	p := strings.Split(strings.Trim(r.URL.Path, "/"), "/")
	// bulk requests come back here one by one
	if len(p) == 0 || p[len(p)-1] == "bulk" {
		return false
	}
	if p[0] == "api" || p[0] == "server" || p[0] == "domains" {
		p = p[1:]
	}
	if len(p) == 0 {
		return false
	}
	if p[0] == "php" {
		return len(p) > 1 && (p[1] == "domains" || r.URL.Path != "/"+strings.Join(p, "/"))
	}
	for _, s := range sitePaths {
		if p[0] == s {
			return true
		}
	}
	return false
}

// SuspendedSite is a domain the administrator suspended
type SuspendedSite struct{ Domain, Docroot string }

// AdminSuspendedSites are the user's domains whose website the administrator suspended
func AdminSuspendedSites(ctx context.Context, a *appctx.App, userID int) []SuspendedSite {
	if a.DB == nil {
		return nil
	}
	rows, err := a.DB.QueryContext(ctx, "SELECT domain_url, COALESCE(docroot, '') FROM domains WHERE user_id = ?", userID)
	if err != nil {
		return nil
	}
	defer rows.Close()
	var out []SuspendedSite
	for rows.Next() {
		var s SuspendedSite
		if rows.Scan(&s.Domain, &s.Docroot) == nil && IsAdminSuspended(s.Domain) {
			out = append(out, s)
		}
	}
	return out
}

// siteHost is the domain of "https://example.com/blog" or "example.com/blog"
func siteHost(v string) string {
	v = strings.ToLower(strings.TrimSpace(v))
	if _, rest, ok := strings.Cut(v, "://"); ok {
		v = rest
	}
	v, _, _ = strings.Cut(v, "/")
	v, _, _ = strings.Cut(v, ":")
	return strings.TrimPrefix(v, "www.")
}

const guardBody = 8 << 20

// requestFields are the path parts, query and body fields of a request, the body can still be read afterwards
func requestFields(r *http.Request) url.Values {
	out := url.Values{"": strings.Split(strings.Trim(r.URL.Path, "/"), "/")}
	add := func(v url.Values) {
		for k, vals := range v {
			out[k] = append(out[k], vals...)
		}
	}
	add(r.URL.Query())
	ct := r.Header.Get("Content-Type")
	switch {
	case strings.HasPrefix(ct, "multipart/form-data"):
		if r.ContentLength >= 0 && r.ContentLength <= guardBody && r.ParseMultipartForm(guardBody) == nil {
			add(r.PostForm)
		}
	case r.Body != nil && r.ContentLength != 0:
		b, err := io.ReadAll(io.LimitReader(r.Body, guardBody))
		r.Body = struct {
			io.Reader
			io.Closer
		}{io.MultiReader(bytes.NewReader(b), r.Body), r.Body}
		if err != nil {
			break
		}
		if strings.HasPrefix(ct, "application/x-www-form-urlencoded") {
			v, _ := url.ParseQuery(string(b))
			add(v)
			break
		}
		var body map[string]any
		dec := json.NewDecoder(bytes.NewReader(b))
		dec.UseNumber()
		if dec.Decode(&body) == nil {
			for k, v := range body {
				switch t := v.(type) {
				case string:
					out.Add(k, t)
				case json.Number:
					out.Add(k, t.String())
				}
			}
		}
	}
	return out
}

// suspendedInRequest is the suspended website a request is for
func suspendedInRequest(ctx context.Context, a *appctx.App, userID int, r *http.Request, sites []SuspendedSite) string {
	for key, vals := range requestFields(r) {
		for _, v := range vals {
			if key == "id" || key == "site_id" || key == "domain_id" || key == "target_domain_id" {
				q := "SELECT s.site_name FROM sites s JOIN domains d ON s.domain_id = d.domain_id WHERE s.id = ? AND d.user_id = ?"
				if strings.HasSuffix(key, "domain_id") {
					q = "SELECT domain_url FROM domains WHERE domain_id = ? AND user_id = ?"
				}
				if a.DB.QueryRowContext(ctx, q, v, userID).Scan(&v) != nil {
					continue
				}
			}
			host := siteHost(v)
			for _, s := range sites {
				if host == strings.TrimPrefix(strings.ToLower(s.Domain), "www.") {
					return s.Domain
				}
			}
		}
	}
	return ""
}

// blockSuspendedSites answers a change to a website the administrator suspended, true when it did
func blockSuspendedSites(a *appctx.App, w http.ResponseWriter, r *http.Request, userID int) bool {
	if !siteWrite(r) {
		return false
	}
	sites := AdminSuspendedSites(r.Context(), a, userID)
	if len(sites) == 0 {
		return false
	}
	d := suspendedInRequest(r.Context(), a, userID, r, sites)
	if d == "" {
		return false
	}
	writeAdminSuspended(a, w, r, d)
	return true
}

func writeAdminSuspended(a *appctx.App, w http.ResponseWriter, r *http.Request, domain string) {
	msg := "Domain " + domain + " was suspended by the administrator and can't be changed. Please contact support."
	if strings.HasPrefix(r.URL.Path, "/api/") || strings.Contains(r.Header.Get("Accept"), "application/json") || r.Header.Get("X-Requested-With") != "" ||
		strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") {
		WriteJSON(w, http.StatusForbidden, map[string]string{"error": msg})
		return
	}
	FlashRedirect(a, w, r, "error", msg, "/domains")
}
