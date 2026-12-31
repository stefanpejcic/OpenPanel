package web

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/core/config"
)

func withAccounts(t *testing.T, envs map[string]string) {
	old := readAccountEnv
	resellerCache.Clear()
	t.Cleanup(func() { readAccountEnv = old; resellerCache.Clear() })
	readAccountEnv = func(u string) ([]byte, error) {
		if e, ok := envs[u]; ok {
			return []byte(e), nil
		}
		return nil, errors.New("no such account")
	}
}

var serverConfig = config.Config{
	"brand_name": "Host", "logo": "/brand/logo.png", "logo_dark": "/brand/logo_dark.png", "favicon": "/fav.ico", "found_a_bug_link": "yes",
	"ns1": "ns1.example.net", "ns2": "ns2.example.net", "ns3": "ns3.example.net",
}

func TestResellerBrandingOrder(t *testing.T) {
	withAccounts(t, map[string]string{
		"full": "WEB_SERVER=\"nginx\"\nRESELLER_BRAND_NAME=\"Agency & Co\"\nRESELLER_LOGO_URL=\"https://a.example.com/l.png\"\nRESELLER_FAVICON_URL=\"https://a.example.com/f.ico\"\nRESELLER_SUPPORT_URL=\"https://a.example.com/help\"\n",
		"name": "RESELLER_BRAND_NAME=\"Only name\"\n",
		"root": "WEB_SERVER=\"nginx\"\n",
	})
	for _, c := range []struct {
		user                                         string
		brand, logo, dark, favicon, support, bugLink string
	}{
		{"full", "Agency & Co", "https://a.example.com/l.png", "", "https://a.example.com/f.ico", "https://a.example.com/help", ""},
		{"name", "Only name", "/brand/logo.png", "/brand/logo_dark.png", "/fav.ico", "", "yes"},
		{"root", "Host", "/brand/logo.png", "/brand/logo_dark.png", "/fav.ico", "", "yes"},
		{"missing", "Host", "/brand/logo.png", "/brand/logo_dark.png", "/fav.ico", "", "yes"},
	} {
		var l LayoutData
		applyBranding(&l, serverConfig, ResellerOf(c.user))
		got := []string{l.BrandName, l.Logo, l.LogoDark, l.Favicon, l.SupportURL, l.FoundABugLink}
		if want := []string{c.brand, c.logo, c.dark, c.favicon, c.support, c.bugLink}; strings.Join(got, "|") != strings.Join(want, "|") {
			t.Errorf("%s: got %q want %q", c.user, got, want)
		}
	}
	if BrandName(serverConfig, "full") != "Agency & Co" || BrandName(serverConfig, "root") != "Host" || BrandName(serverConfig, "") != "Host" {
		t.Error("BrandName doesn't follow the owner")
	}
}

func TestNameserversOrder(t *testing.T) {
	withAccounts(t, map[string]string{
		"own":  "RESELLER_NS1=\"ns1.example.com\"\nRESELLER_NS2=\"ns2.example.com\"\n",
		"half": "RESELLER_NS1=\"ns1.example.com\"\n",
		"root": "",
	})
	if got := Nameservers(serverConfig, "own"); got != [4]string{"ns1.example.com", "ns2.example.com"} {
		t.Errorf("own: %v", got)
	}
	for _, u := range []string{"half", "root", ""} {
		if got := Nameservers(serverConfig, u); got != [4]string{"ns1.example.net", "ns2.example.net", "ns3.example.net"} {
			t.Errorf("%q should see the server's: %v", u, got)
		}
	}
}

func TestResellerTheme(t *testing.T) {
	dir := newTheme(t, "server")
	for _, n := range []string{"agency"} {
		os.MkdirAll(filepath.Join(filepath.Dir(dir), n), 0o755)
		os.WriteFile(filepath.Join(filepath.Dir(dir), n, "readme.txt"), []byte("Theme Name: "+n+"\n"), 0o644)
	}
	SetTheme("server")
	t.Cleanup(func() { SetTheme("") })
	withAccounts(t, map[string]string{
		"theirs":  "RESELLER_THEME=\"agency\"\n",
		"builtin": "RESELLER_THEME=\"default\"\n",
		"deleted": "RESELLER_THEME=\"gone\"\n",
		"root":    "",
	})
	for u, want := range map[string]string{"theirs": "agency", "builtin": "default", "deleted": "server", "root": "server", "": "server"} {
		if got := userTheme(u).folder(); got != want {
			t.Errorf("%q is on %s, want %s", u, got, want)
		}
	}
	// static files have to follow the page's theme even with user switching off
	if AllowUserTheme {
		t.Fatal("this test is for switching turned off")
	}
	if u := themeStaticURL(userTheme("theirs"), "css/x.css"); !strings.Contains(u, "t=agency") {
		t.Errorf("static url without the theme: %s", u)
	}
	if got := staticTheme(httptest.NewRequest(http.MethodGet, "/static/css/x.css?t=agency", nil)).folder(); got != "agency" {
		t.Errorf("static files come from %s", got)
	}
}
