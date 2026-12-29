package web

import (
	"path/filepath"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/core/usage"
)

func TestPrivacyLinkOnlyWhileUsageIsCounted(t *testing.T) {
	links := func(allowed map[string]bool) (n int) {
		for _, g := range BuildClassicSidebarNav(WithPrivacy(allowed), nil, "/account/privacy") {
			for _, l := range g.Links {
				if l.Href == "/account/privacy" && l.Active {
					n++
				}
			}
		}
		for _, l := range BuildPageTabs(WithPrivacy(allowed), nil, "/account/privacy", TabContext{}) {
			if l.Href == "/account/privacy" && l.Active {
				n++
			}
		}
		return n
	}
	account := map[string]bool{"account": true, "locale": true}
	if links(account) != 0 {
		t.Error("linked while usage stats are off")
	}
	old := usage.Dir
	usage.Dir = filepath.Join(t.TempDir(), "usage")
	stop := usage.Start()
	defer func() { stop(); usage.Dir = old }()
	if n := links(account); n != 2 {
		t.Errorf("got %d links, want one in each menu", n)
	}
	if account["privacy"] {
		t.Error("the account's own features must not change")
	}
	// a plan without the account page can still opt out
	if !WithPrivacy(map[string]bool{"dashboard": true})["privacy"] || WithPrivacy(map[string]bool{"dns": true})["privacy"] {
		t.Error("needs account or dashboard")
	}
}
