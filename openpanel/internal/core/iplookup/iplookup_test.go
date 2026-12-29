package iplookup

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func server(t *testing.T, status int, body string, delay time.Duration) (string, *string) {
	t.Helper()
	asked := new(string)
	s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		*asked = r.URL.RequestURI()
		select {
		case <-time.After(delay):
		case <-r.Context().Done():
			return
		}
		w.WriteHeader(status)
		fmt.Fprint(w, body)
	}))
	t.Cleanup(s.Close)
	return s.URL, asked
}

func pointAt(t *testing.T, ipOurs, ipPublic, countryOurs, countryPublic string) {
	t.Helper()
	a, b, c, d, m := defaultIPURL, fallbackIPURL, defaultCountryURL, fallbackCountryURL, mainTimeout
	t.Cleanup(func() {
		defaultIPURL, fallbackIPURL, defaultCountryURL, fallbackCountryURL, mainTimeout = a, b, c, d, m
	})
	defaultIPURL, fallbackIPURL, defaultCountryURL, fallbackCountryURL = ipOurs, ipPublic, countryOurs, countryPublic
	mainTimeout = 200 * time.Millisecond
}

func TestPublicIP(t *testing.T) {
	set, _ := server(t, 200, "203.0.113.1\n", 0)
	ours, _ := server(t, 200, "203.0.113.2", 0)
	public, _ := server(t, 200, "203.0.113.3", 0)
	down, _ := server(t, 502, "bad gateway", 0)
	html, _ := server(t, 200, "<html>", 0)
	slow, _ := server(t, 200, "203.0.113.9", time.Second)
	for _, c := range []struct{ name, set, ours, public, want string }{
		{"the setting wins", set, ours, public, "203.0.113.1"},
		{"quoted setting", `"` + set + `"`, ours, public, "203.0.113.1"},
		{"no setting", "", ours, public, "203.0.113.2"},
		{"setting isn't a url", "not a url", ours, public, "203.0.113.2"},
		{"setting with another scheme", "file:///etc/hostname", ours, public, "203.0.113.2"},
		{"setting returns an error", down, ours, public, "203.0.113.2"},
		{"setting returns a page", html, ours, public, "203.0.113.2"},
		{"setting is slow", slow, ours, public, "203.0.113.2"},
		{"ours is down too", down, down, public, "203.0.113.3"},
		{"ours is slow", "", slow, public, "203.0.113.3"},
		{"nothing answers", down, down, down, ""},
	} {
		t.Run(c.name, func(t *testing.T) {
			pointAt(t, c.ours, c.public, "", "")
			if got := publicIP(context.Background(), c.set, "tcp4"); got != c.want {
				t.Fatalf("got %q, want %q", got, c.want)
			}
		})
	}
}

func TestCountry(t *testing.T) {
	set, asked := server(t, 200, `{"ip":"8.8.8.8","country":"RS"}`, 0)
	ours, _ := server(t, 200, `{"country":"DE"}`, 0)
	public, _ := server(t, 200, `{"country":"FR"}`, 0)
	down, _ := server(t, 404, `{"error":{"code":404}}`, 0)
	html, _ := server(t, 200, "<html>", 0)
	for _, c := range []struct{ name, set, ours, want string }{
		{"the setting wins", set, ours, "RS"},
		{"no setting", "", ours, "DE"},
		{"setting isn't a url", "country", ours, "DE"},
		{"setting returns an error", down, ours, "DE"},
		{"setting returns a page", html, ours, "DE"},
		{"ours is down too", down, down, "FR"},
	} {
		t.Run(c.name, func(t *testing.T) {
			pointAt(t, "", "", c.ours, public)
			if got := Country(context.Background(), c.set, "8.8.8.8"); got != c.want {
				t.Fatalf("got %q, want %q", got, c.want)
			}
		})
	}
	pointAt(t, "", "", ours, public)
	*asked = ""
	for _, ip := range []string{"10.0.0.1", "127.0.0.1", "192.168.1.1", "fe80::1", "fd00::1", "", "abc"} {
		if got := Country(context.Background(), set, ip); got != "" || *asked != "" {
			t.Fatalf("%q was looked up: %q, asked %q", ip, got, *asked)
		}
	}
	Country(context.Background(), set+"/json?q={ip}&token=x", "8.8.8.8")
	if *asked != "/json?q=8.8.8.8&token=x" {
		t.Fatalf("asked %q", *asked)
	}
}

func TestCountryURL(t *testing.T) {
	for base, want := range map[string]string{
		"https://a.b/c":            "https://a.b/c/2001:db8::1",
		"https://a.b/c/":           "https://a.b/c/2001:db8::1",
		"https://a.b/?ip=":         "https://a.b/?ip=2001:db8::1",
		"https://a.b/{ip}/country": "https://a.b/2001:db8::1/country",
	} {
		if got := countryURL(base, "2001:db8::1"); got != want {
			t.Errorf("%s: got %s, want %s", base, got, want)
		}
	}
}

func TestParseCountry(t *testing.T) {
	for body, want := range map[string]string{
		`{"country":"RS"}`: "RS",
		`{"country":"United States","countryCode":"US"}`: "US",
		`{"country":"Serbia","country_code":"rs"}`:       "RS",
		"US\n":             "US",
		`{"country":"XX"}`: "",
		`{"country":null}`: "",
		"":                 "",
		"Serbia":           "",
	} {
		if got := parseCountry([]byte(body)); got != want {
			t.Errorf("%s: got %q, want %q", body, got, want)
		}
	}
}
