package emails

import (
	"context"
	"errors"
	"net"
	"path/filepath"
	"reflect"
	"testing"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
)

func TestMailboxDomains(t *testing.T) {
	got := mailboxDomains([]string{"* info@example.com ( 0 / 2.0G ) [45%]", "* sales@Example.com ( 0 / 1G )", "* a@example.org ( 0 / 1G )", "garbage"})
	if want := []string{"example.com", "example.org"}; !reflect.DeepEqual(got, want) {
		t.Errorf("got %v, want %v", got, want)
	}
}

func TestCheckIncomingMail(t *testing.T) {
	oldMX, oldHost, oldHostIPs := dnsMX, dnsHost, lookupHostIPs
	t.Cleanup(func() { dnsMX, dnsHost, lookupHostIPs = oldMX, oldHost, oldHostIPs })
	lookupHostIPs = func(context.Context, string) []string { return nil }
	a := &appctx.App{Cache: cache.New(filepath.Join(t.TempDir(), "none.sock"))}
	const ip = "198.51.100.7"
	notFound := &net.DNSError{Err: "no such host", IsNotFound: true}
	timeout := &net.DNSError{Err: "i/o timeout", IsTimeout: true}

	cases := []struct {
		name     string
		mx       []*net.MX
		mxErr    error
		hosts    map[string][]string
		hostErr  error
		want     string
		mxList   []string
		mailHere bool
	}{
		{"mx here", []*net.MX{{Host: "mail.example.com.", Pref: 10}}, nil, map[string][]string{"mail.example.com": {ip}}, notFound, "", nil, false},
		{"outside provider", []*net.MX{{Host: "mx2.example.org.", Pref: 20}, {Host: "mx1.example.org.", Pref: 10}}, nil,
			map[string][]string{"mx1.example.org": {"192.0.2.1"}, "mx2.example.org": {"192.0.2.2"}, "mail.example.com": {ip}}, notFound, "remote", []string{"mx1.example.org", "mx2.example.org"}, true},
		{"outside provider, mail. proxied", []*net.MX{{Host: "mx1.example.org.", Pref: 10}}, nil,
			map[string][]string{"mx1.example.org": {"192.0.2.1"}, "mail.example.com": {"192.0.2.50"}}, notFound, "remote", []string{"mx1.example.org"}, false},
		{"no mx, a record here", nil, notFound, map[string][]string{"example.com": {ip}}, notFound, "", nil, false},
		{"no mx, a record elsewhere", nil, notFound, map[string][]string{"example.com": {"192.0.2.9"}}, notFound, "none", nil, false},
		{"mx lookup timed out", nil, timeout, nil, notFound, "", nil, false},
		{"mx host lookup timed out", []*net.MX{{Host: "mx1.example.org.", Pref: 10}}, nil, nil, timeout, "", nil, false},
	}
	for _, c := range cases {
		dnsMX = func(context.Context, string) ([]*net.MX, error) { return c.mx, c.mxErr }
		dnsHost = func(_ context.Context, name string) ([]string, error) {
			if r, ok := c.hosts[name]; ok {
				return r, nil
			}
			return nil, c.hostErr
		}
		got := checkIncomingMail(context.Background(), a, "example.com", ip)
		if got.Status != c.want || !reflect.DeepEqual(got.MX, c.mxList) || (c.want != "" && got.MailHere != c.mailHere) {
			t.Errorf("%s: got %+v", c.name, got)
		}
	}
}

func TestDNSNotFound(t *testing.T) {
	if dnsNotFound(errors.New("boom")) || !dnsNotFound(&net.DNSError{IsNotFound: true}) {
		t.Error("dnsNotFound")
	}
}
