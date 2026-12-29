package emails

import (
	"context"
	"fmt"
	"net"
	"sort"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
)

// dnsLookupTimeout caps each lookup so one slow resolver can't hang the page
const dnsLookupTimeout = 3 * time.Second

// dnsMX and dnsHost are vars so tests don't need DNS
var dnsMX = func(ctx context.Context, name string) ([]*net.MX, error) {
	ctx, cancel := context.WithTimeout(ctx, dnsLookupTimeout)
	defer cancel()
	return net.DefaultResolver.LookupMX(ctx, name)
}

var dnsHost = func(ctx context.Context, name string) ([]string, error) {
	ctx, cancel := context.WithTimeout(ctx, dnsLookupTimeout)
	defer cancel()
	return net.DefaultResolver.LookupHost(ctx, name)
}

// checkMX says where incoming mail for the domain goes: local, remote or none, never a failure since mail hosted elsewhere is a normal setup
func checkMX(ctx context.Context, a *appctx.App, domain, serverIP string) DeliverabilityRec {
	ours := ourMailIPs(ctx, a, serverIP)

	mxs, _ := dnsMX(ctx, domain)
	sort.SliceStable(mxs, func(i, j int) bool { return mxs[i].Pref < mxs[j].Pref })
	var records []string
	status := "none"
	for _, m := range mxs {
		name := strings.TrimSuffix(m.Host, ".")
		records = append(records, fmt.Sprintf("%d %s", m.Pref, name))
		if status == "local" {
			continue
		}
		status = "remote"
		ips, _ := dnsHost(ctx, name)
		for _, ip := range ips {
			if ours[ip] {
				status = "local"
			}
		}
	}
	return DeliverabilityRec{Type: "MX", Name: domain, Status: status, Current: strPtr(strings.Join(records, ", "), len(records) > 0)}
}

// ourMailIPs is the user's IP plus whatever the panel hostname resolves to, mail reaching any of them lands on our mailserver
func ourMailIPs(ctx context.Context, a *appctx.App, serverIP string) map[string]bool {
	ours := map[string]bool{}
	if serverIP != "" {
		ours[serverIP] = true
	}
	if a.ForceDomain != "" {
		for _, ip := range lookupHostIPs(ctx, a.ForceDomain) {
			ours[ip] = true
		}
	}
	return ours
}
