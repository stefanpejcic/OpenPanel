package emails

import (
	"context"
	"net"
	"sort"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// dnsNS is a var so tests don't need DNS
var dnsNS = func(ctx context.Context, name string) ([]*net.NS, error) {
	ctx, cancel := context.WithTimeout(ctx, dnsLookupTimeout)
	defer cancel()
	return net.DefaultResolver.LookupNS(ctx, name)
}

// DNSHosting is panel when we publish the records, external when they go in at another provider, unknown when nameservers can't be looked up
type DNSHosting struct {
	Status      string   `json:"status"`
	Zone        string   `json:"zone,omitempty"`
	Nameservers []string `json:"nameservers,omitempty"`
}

// checkDNSHosting finds the nameservers of the domain or its closest parent and compares them with ns1-ns4 and the server IP
func checkDNSHosting(ctx context.Context, a *appctx.App, domain, serverIP string) DNSHosting {
	ours := map[string]bool{}
	for _, k := range []string{"ns1", "ns2", "ns3", "ns4"} {
		if v := normalizeHost(a.Config.Get(k, "")); v != "" {
			ours[v] = true
		}
	}
	// the account's reseller can have their own, the domain may still be on the server's
	for _, v := range web.Nameservers(a.Config, auth.ContextOf(ctx)) {
		if v = normalizeHost(v); v != "" {
			ours[v] = true
		}
	}

	var zone string
	var names []string
	labels := strings.Split(strings.Trim(strings.ToLower(domain), "."), ".")
	for i := 0; i+2 <= len(labels); i++ {
		name := strings.Join(labels[i:], ".")
		nss, err := dnsNS(ctx, name)
		if err != nil || len(nss) == 0 {
			continue
		}
		zone = name
		for _, ns := range nss {
			if h := normalizeHost(ns.Host); h != "" {
				names = append(names, h)
			}
		}
		break
	}
	if len(names) == 0 {
		return DNSHosting{Status: "unknown"}
	}
	sort.Strings(names)

	hosting := DNSHosting{Status: "external", Zone: zone, Nameservers: names}
	for _, n := range names {
		if ours[n] {
			hosting.Status = "panel"
			return hosting
		}
	}
	// ns1-ns4 may be unset or named differently, a nameserver on this server's IP still means the panel serves the zone
	if serverIP != "" {
		for _, n := range names {
			ips, _ := dnsHost(ctx, n)
			for _, ip := range ips {
				if ip == serverIP {
					hosting.Status = "panel"
					return hosting
				}
			}
		}
	}
	return hosting
}

func normalizeHost(h string) string {
	return strings.TrimSuffix(strings.ToLower(strings.TrimSpace(h)), ".")
}
