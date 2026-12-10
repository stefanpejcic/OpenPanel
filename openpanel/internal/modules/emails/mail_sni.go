package emails

import (
	"context"
	"errors"
	"net"
	"os"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
)

// mailSNIList is written by opencli email-sni, the domains whose mail.<domain> the mailserver serves with its own certificate (#1432)
var mailSNIList = "/etc/openpanel/caddy/mail_domains/sni.list"

// mailSNIDomains reads the list, a missing file means no domain has one yet
func mailSNIDomains() map[string]bool {
	b, err := os.ReadFile(mailSNIList)
	if err != nil {
		return nil
	}
	out := map[string]bool{}
	for _, l := range strings.Split(string(b), "\n") {
		if l = strings.ToLower(strings.TrimSpace(l)); l != "" {
			out[l] = true
		}
	}
	return out
}

// lookupMXIPs is every address the domain's MX hosts resolve to, a var so tests don't need DNS
var lookupMXIPs = func(ctx context.Context, domain string) ([]string, error) {
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	mxs, err := net.DefaultResolver.LookupMX(ctx, domain)
	// no MX at all means mail goes to the domain's own address (RFC 5321 implicit MX)
	var de *net.DNSError
	if (err == nil && len(mxs) == 0) || (errors.As(err, &de) && de.IsNotFound) {
		return net.DefaultResolver.LookupHost(ctx, domain)
	}
	if err != nil {
		return nil, err
	}
	var ips []string
	for _, mx := range mxs {
		addrs, err := net.DefaultResolver.LookupHost(ctx, mx.Host)
		if err != nil {
			continue
		}
		ips = append(ips, addrs...)
	}
	return ips, nil
}

// lookupHostIPs resolves the panel hostname, the mailserver's own name is on the same server
var lookupHostIPs = func(ctx context.Context, host string) []string {
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	addrs, _ := net.DefaultResolver.LookupHost(ctx, host)
	return addrs
}

// mxPointsHere is true when one of the domain's MX hosts is this server, so mail for it really goes through our mailserver
func mxPointsHere(ctx context.Context, a *appctx.App, domain string, serverIP string) bool {
	v, _ := cache.Memoize(ctx, a.Cache, "emails.mx_here:"+domain+":"+serverIP, 10*time.Minute, func() (bool, error) {
		ours := map[string]bool{serverIP: true}
		if a.ForceDomain != "" {
			for _, ip := range lookupHostIPs(ctx, a.ForceDomain) {
				ours[ip] = true
			}
		}
		ips, err := lookupMXIPs(ctx, domain)
		if err != nil {
			return false, nil
		}
		for _, ip := range ips {
			if ours[ip] {
				return true, nil
			}
		}
		return false, nil
	})
	return v
}

// mailConnectionForAddress is currentMailConnection with mail.<domain> as the server when the mailserver has its certificate and the domain's MX points here
func mailConnectionForAddress(ctx context.Context, a *appctx.App, username, address string) MailConnection {
	conn := currentMailConnection(ctx, a, username)
	_, domain, ok := strings.Cut(strings.ToLower(address), "@")
	// SNI needs TLS, without a hostname certificate the mailserver has none
	if !ok || !conn.SSL || !mailSNIDomains()[domain] {
		return conn
	}
	if mxPointsHere(ctx, a, domain, getDedicatedOrSharedIP(ctx, username)) {
		conn.Host = "mail." + domain
	}
	return conn
}
