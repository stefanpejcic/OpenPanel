package siteurl

import "testing"

func TestOf(t *testing.T) {
	for site, want := range map[string]string{
		"example.com":           "https://example.com",
		"example.com/blog":      "https://example.com/blog",
		"example.com/x.onion":   "https://example.com/x.onion",
		"onion.example.com":     "https://onion.example.com",
		"abc.onion":             "http://abc.onion",
		"abc.onion/shop/":       "http://abc.onion/shop/",
		"ABC.ONION":             "http://ABC.ONION",
		"abc.onion:80/x":        "http://abc.onion:80/x",
		"abc.onion.example.com": "https://abc.onion.example.com",
	} {
		if got := Of(site); got != want {
			t.Errorf("%s: %s", site, got)
		}
	}
}
