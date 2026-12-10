package emails

import (
	"context"
	"net"
	"sort"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
)

// dnsNS is a var so tests don't need DNS
var dnsNS = func(ctx context.Context, name string) ([]*net.NS, error) {
	ctx, cancel := context.WithTimeout(ctx, dnsLookupTimeout)
	defer cancel()
	return net.DefaultResolver.LookupNS(ctx, name)
}

// DNSHosting says who serves the domain's DNS: "panel" when the records on this page are published from this server's zone,
// "external" when they have to be added at another DNS provider by hand, "unknown" when the nameservers can't be looked up
type DNSHosting struct {
	Status      string   `json:"status"`
	Zone        string   `json:"zone,omitempty"`
	Nameservers []string `json:"nameservers,omitempty"`
}

// checkDNSHosting finds the nameservers of the domain, or of the closest parent that has some, since a subdomain is usually
// served by its main domain's zone, and compares them with ns1-ns4 from the panel settings and with the server's IP
func checkDNSHosting(ctx context.Context, a *appctx.App, domain, serverIP string) DNSHosting {
	ours := map[string]bool{}
	for _, k := range []string{"ns1", "ns2", "ns3", "ns4"} {
		if v := normalizeHost(a.Config.Get(k, "")); v != "" {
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
