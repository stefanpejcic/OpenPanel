package docker

import "testing"

func TestVarnishStep(t *testing.T) {
	for _, tc := range []struct {
		service, action string
		proxyOn         bool
		want            string
	}{
		{"varnish", "activate", false, "enable"},
		{"varnish", "restart", false, "enable"},
		{"varnish", "deactivate", true, "disable"},
		{"varnish", "activate", true, ""},
		{"varnish", "restart", true, ""},
		{"varnish", "deactivate", false, ""},
		{"apache", "activate", false, ""},
		{"apache", "deactivate", true, ""},
	} {
		if got := varnishStep(tc.service, tc.action, tc.proxyOn); got != tc.want {
			t.Errorf("varnishStep(%q, %q, %v) = %q, want %q", tc.service, tc.action, tc.proxyOn, got, tc.want)
		}
	}
}
