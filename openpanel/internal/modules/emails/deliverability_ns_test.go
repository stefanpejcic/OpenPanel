package emails

import (
	"context"
	"errors"
	"net"
	"reflect"
	"testing"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/config"
)

func TestCheckDNSHosting(t *testing.T) {
	oldNS, oldHost := dnsNS, dnsHost
	t.Cleanup(func() { dnsNS, dnsHost = oldNS, oldHost })
	const ip = "198.51.100.7"

	cases := []struct {
		name   string
		cfg    config.Config
		domain string
		ns     map[string][]string
		hosts  map[string][]string
		want   DNSHosting
	}{
		{"panel nameservers", config.Config{"ns1": "NS1.Example.net.", "ns2": "ns2.example.net"}, "example.com",
			map[string][]string{"example.com": {"ns2.example.net.", "ns1.example.net."}}, nil,
			DNSHosting{Status: "panel", Zone: "example.com", Nameservers: []string{"ns1.example.net", "ns2.example.net"}}},
		{"outside provider", config.Config{"ns1": "ns1.example.net"}, "example.com",
			map[string][]string{"example.com": {"kate.ns.cloudflare.com.", "bob.ns.cloudflare.com."}},
			map[string][]string{"kate.ns.cloudflare.com": {"192.0.2.1"}},
			DNSHosting{Status: "external", Zone: "example.com", Nameservers: []string{"bob.ns.cloudflare.com", "kate.ns.cloudflare.com"}}},
		{"own nameserver names on this server's ip", config.Config{}, "example.com",
			map[string][]string{"example.com": {"ns1.example.com."}}, map[string][]string{"ns1.example.com": {ip}},
			DNSHosting{Status: "panel", Zone: "example.com", Nameservers: []string{"ns1.example.com"}}},
		{"subdomain uses the parent zone", config.Config{"ns1": "ns1.example.net"}, "shop.example.com",
			map[string][]string{"example.com": {"ns1.example.net."}}, nil,
			DNSHosting{Status: "panel", Zone: "example.com", Nameservers: []string{"ns1.example.net"}}},
		{"no nameservers found", config.Config{"ns1": "ns1.example.net"}, "example.invalid", nil, nil, DNSHosting{Status: "unknown"}},
	}
	for _, c := range cases {
		dnsNS = func(_ context.Context, name string) ([]*net.NS, error) {
			var out []*net.NS
			for _, h := range c.ns[name] {
				out = append(out, &net.NS{Host: h})
			}
			if len(out) == 0 {
				return nil, errors.New("no such host")
			}
			return out, nil
		}
		dnsHost = func(_ context.Context, name string) ([]string, error) {
			if r, ok := c.hosts[name]; ok {
				return r, nil
			}
			return nil, errors.New("no such host")
		}
		got := checkDNSHosting(context.Background(), &appctx.App{Config: c.cfg}, c.domain, ip)
		if !reflect.DeepEqual(got, c.want) {
			t.Errorf("%s: got %+v, want %+v", c.name, got, c.want)
		}
	}
}
