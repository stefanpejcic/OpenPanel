package emails

import (
	"context"
	"errors"
	"net"
	"path/filepath"
	"testing"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
)

func TestCheckMX(t *testing.T) {
	oldMX, oldHost, oldHostIPs := dnsMX, dnsHost, lookupHostIPs
	t.Cleanup(func() { dnsMX, dnsHost, lookupHostIPs = oldMX, oldHost, oldHostIPs })
	lookupHostIPs = func(context.Context, string) []string { return []string{"203.0.113.9"} }
	a := &appctx.App{Cache: cache.New(filepath.Join(t.TempDir(), "none.sock")), ForceDomain: "server.example.net"}
	const ip = "198.51.100.7"

	cases := []struct {
		name    string
		mx      []*net.MX
		hosts   map[string][]string
		want    string
		current string
	}{
		{"no mx", nil, nil, "none", ""},
		{"mx here", []*net.MX{{Host: "mail.example.com.", Pref: 10}}, map[string][]string{"mail.example.com": {ip}}, "local", "10 mail.example.com"},
		{"mx on the panel hostname's ip", []*net.MX{{Host: "server.example.net.", Pref: 0}}, map[string][]string{"server.example.net": {"203.0.113.9"}}, "local", "0 server.example.net"},
		{"outside provider", []*net.MX{{Host: "alt1.aspmx.example.org.", Pref: 5}, {Host: "aspmx.example.org.", Pref: 1}},
			map[string][]string{"aspmx.example.org": {"192.0.2.1"}, "alt1.aspmx.example.org": {"192.0.2.2"}}, "remote", "1 aspmx.example.org, 5 alt1.aspmx.example.org"},
		{"backup mx here", []*net.MX{{Host: "aspmx.example.org.", Pref: 1}, {Host: "mx2.example.com.", Pref: 20}},
			map[string][]string{"aspmx.example.org": {"192.0.2.1"}, "mx2.example.com": {ip}}, "local", "1 aspmx.example.org, 20 mx2.example.com"},
		{"mx host doesn't resolve", []*net.MX{{Host: "mail.example.com.", Pref: 10}}, nil, "remote", "10 mail.example.com"},
	}
	for _, c := range cases {
		dnsMX = func(context.Context, string) ([]*net.MX, error) {
			if c.mx == nil {
				return nil, errors.New("no such host")
			}
			return c.mx, nil
		}
		dnsHost = func(_ context.Context, name string) ([]string, error) {
			if r, ok := c.hosts[name]; ok {
				return r, nil
			}
			return nil, errors.New("no such host")
		}
		rec := checkMX(context.Background(), a, "example.com", ip)
		got := ""
		if rec.Current != nil {
			got = *rec.Current
		}
		if rec.Status != c.want || got != c.current || rec.Expected != nil || rec.Type != "MX" || rec.Name != "example.com" {
			t.Errorf("%s: status=%s current=%q expected=%v", c.name, rec.Status, got, rec.Expected)
		}
	}
}
