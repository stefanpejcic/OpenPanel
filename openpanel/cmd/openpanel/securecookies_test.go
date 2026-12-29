package main

import (
	"crypto/tls"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func setTwoCookies(w http.ResponseWriter, r *http.Request) {
	http.SetCookie(w, &http.Cookie{Name: "OPENPANEL", Value: "x", Path: "/", HttpOnly: true})
	http.SetCookie(w, &http.Cookie{Name: "already", Value: "y", Secure: true})
	w.WriteHeader(http.StatusOK)
}

func TestSecureCookiesOverHTTPS(t *testing.T) {
	h := secureCookies(http.HandlerFunc(setTwoCookies))
	viaProxy := httptest.NewRequest(http.MethodGet, "/login", nil)
	viaProxy.Header.Set("X-Forwarded-Proto", "https")
	direct := httptest.NewRequest(http.MethodGet, "/login", nil)
	direct.TLS = &tls.ConnectionState{}
	for name, req := range map[string]*http.Request{"proxy": viaProxy, "tls": direct} {
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		for _, c := range rec.Result().Cookies() {
			if !c.Secure {
				t.Errorf("%s: cookie %s not Secure", name, c.Name)
			}
		}
		for _, raw := range rec.Header()["Set-Cookie"] {
			if strings.Count(strings.ToLower(raw), "secure") != 1 {
				t.Errorf("%s: want exactly one Secure in %q", name, raw)
			}
		}
	}
}

func TestSecureCookiesLeavesPlainHTTP(t *testing.T) {
	rec := httptest.NewRecorder()
	secureCookies(http.HandlerFunc(setTwoCookies)).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/login", nil))
	for _, c := range rec.Result().Cookies() {
		if c.Name == "OPENPANEL" && c.Secure {
			t.Error("plain http session cookie got Secure, browser would drop it")
		}
	}
}
