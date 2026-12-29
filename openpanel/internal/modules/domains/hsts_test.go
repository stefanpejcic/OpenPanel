package domains

import "testing"

func TestHSTSBlocker(t *testing.T) {
	ok := SSLCertInfo{Expires: "2027-03-01", Days: 70}
	cases := []struct {
		name, https, domain string
		cert                SSLCertInfo
		blocked             bool
	}{
		{"valid auto", "Automatic", "example.com", ok, false},
		{"expiring still ok", "Custom", "example.com", SSLCertInfo{Problem: "expiring", Expires: "2027-01-01", Days: 5}, false},
		{"onion", "Automatic", "abc.onion", ok, true},
		{"no ssl", "Unknown", "example.com", ok, true},
		{"not issued", "Automatic", "example.com", SSLCertInfo{Problem: "missing"}, true},
		{"expired", "Custom", "example.com", SSLCertInfo{Problem: "expired", Expires: "2026-01-01"}, true},
		{"unreadable", "Custom", "example.com", SSLCertInfo{Problem: "unreadable"}, true},
	}
	for _, c := range cases {
		if got := hstsBlocker(c.https, c.cert, c.domain); (got != "") != c.blocked {
			t.Errorf("%s: got %q, blocked want %v", c.name, got, c.blocked)
		}
	}
}
