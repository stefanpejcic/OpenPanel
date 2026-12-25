package web

import (
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestSiteWrite(t *testing.T) {
	for line, want := range map[string]bool{
		"POST /server/waf/a.com": true, "GET /server/waf/a.com": false, "POST /server/waf/bulk": false,
		"POST /server/bot-control/a.com": true, "POST /php/domains": true, "POST /php/8.3/options": false, "PATCH /api/php/domains/a.com": true,
		"POST /wordpress/tools/update": true, "POST /pm2/start/a.com": true, "POST /api/pm2/a.com/start": true,
		"POST /cronjobs/save": false, "PUT /api/crons/raw": false, "POST /git": true, "POST /domains/dynamic-dns": true,
		"POST /emails/new": false, "POST /ftp/new": false, "POST /filemanager/save": false, "POST /domains/new": false, "POST /": false,
	} {
		m, p, _ := strings.Cut(line, " ")
		if got := siteWrite(httptest.NewRequest(m, p, nil)); got != want {
			t.Errorf("%s: got %v", line, got)
		}
	}
}

func TestSuspendedInRequest(t *testing.T) {
	sites := []SuspendedSite{{"a.com", "/var/www/html/a.com"}}
	const form, js = "application/x-www-form-urlencoded", "application/json"
	for _, c := range []struct {
		path, ct, body string
		want           bool
	}{
		{"/server/waf/a.com", form, "x=1", true},
		{"/server/waf/b.com", form, "x=1", false},
		{"/api/pm2/A.com/start", "", "", true},
		{"/website/cache/on?site_name=https://a.com/blog", "", "", true},
		{"/wordpress/install", form, "domain=www.a.com&title=a.com.au", true},
		{"/wordpress/install", form, "domain=a.com.au", false},
		{"/api/wordpress", js, `{"site_name":"a.com/blog","n":1}`, true},
		{"/api/wordpress", js, `{"site_name":"b.com/a.com"}`, false},
		{"/wordpress/tools/update", form, "note=see+https://b.com/a.com", false},
	} {
		r := httptest.NewRequest("POST", c.path, strings.NewReader(c.body))
		r.Header.Set("Content-Type", c.ct)
		if got := suspendedInRequest(r.Context(), testBulkApp(), 1, r, sites) != ""; got != c.want {
			t.Errorf("%s %s: got %v", c.path, c.body, got)
		}
		if b, _ := io.ReadAll(r.Body); string(b) != c.body {
			t.Errorf("the handler has to get the whole body, got %q", b)
		}
	}
	// handlers that parse the form themselves still can
	r := httptest.NewRequest(http.MethodPost, "/git", strings.NewReader("--b\r\nContent-Disposition: form-data; name=\"domain\"\r\n\r\na.com\r\n--b--\r\n"))
	r.Header.Set("Content-Type", "multipart/form-data; boundary=b")
	if suspendedInRequest(r.Context(), testBulkApp(), 1, r, sites) == "" || r.FormValue("domain") != "a.com" {
		t.Error("multipart form")
	}
}
