package web

import (
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
)

func TestFormTextNormalizesCRLF(t *testing.T) {
	body := "content=" + url.QueryEscape("Listen 80\r\n<IfModule x>\r\n</IfModule>\r\n")
	r := httptest.NewRequest("POST", "/", strings.NewReader(body))
	r.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	if got := FormText(r, "content"); got != "Listen 80\n<IfModule x>\n</IfModule>\n" {
		t.Fatalf("got %q", got)
	}
	if got := FormText(r, "missing"); got != "" {
		t.Fatalf("missing field got %q", got)
	}
}

func TestIsLocalPath(t *testing.T) {
	for p, want := range map[string]bool{
		"/website?domain=example.com":   true,
		"/php/wizard?v=8.4&tab=domains": true,
		"/sites":                        true,
		"":                              false,
		"website":                       false,
		"https://evil.test":             false,
		"//evil.test":                   false,
		`/\evil.test`:                   false,
		"/\t/evil.test":                 false,
		"/\n/evil.test":                 false,
		"/a\r\nSet-Cookie: x":           false,
	} {
		if got := IsLocalPath(p); got != want {
			t.Errorf("IsLocalPath(%q) = %v, want %v", p, got, want)
		}
	}
}
