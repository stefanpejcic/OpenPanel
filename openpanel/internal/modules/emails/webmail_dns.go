package emails

import (
	"context"
	"errors"
	"net"
	"net/url"
	"strings"
	"sync"
	"time"
)

// webmailHostMissing is true only on a clean "no such host", a resolver that's down or slow doesn't count
var webmailHostMissing = func(ctx context.Context, host string) bool {
	lctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	_, err := net.DefaultResolver.LookupHost(lctx, strings.TrimSuffix(host, ".")+".")
	var de *net.DNSError
	return errors.As(err, &de) && de.IsNotFound
}

var webmailDNSCache = struct {
	sync.Mutex
	m map[string]webmailDNSEntry
}{m: map[string]webmailDNSEntry{}}

type webmailDNSEntry struct {
	missing bool
	at      time.Time
}

// webmailDomainUnresolved caches a hit for 10 minutes and a miss for one, so a new DNS record is picked up fast
func webmailDomainUnresolved(ctx context.Context, host string) bool {
	webmailDNSCache.Lock()
	e, ok := webmailDNSCache.m[host]
	webmailDNSCache.Unlock()
	if ok && ((e.missing && time.Since(e.at) < time.Minute) || (!e.missing && time.Since(e.at) < 10*time.Minute)) {
		return e.missing
	}
	missing := webmailHostMissing(ctx, host)
	webmailDNSCache.Lock()
	webmailDNSCache.m[host] = webmailDNSEntry{missing, time.Now()}
	webmailDNSCache.Unlock()
	return missing
}

// webmailOrIP swaps a webmail domain that has no DNS record for ip:8080, where webmail answers without a domain
func webmailOrIP(ctx context.Context, webmailURL, ip string) string {
	u, err := url.Parse(webmailURL)
	if err != nil || ip == "" || u.Scheme != "https" || u.Hostname() == "" || isIPv4(u.Hostname()) {
		return webmailURL
	}
	if webmailDomainUnresolved(ctx, u.Hostname()) {
		return "http://" + ip + ":8080/"
	}
	return webmailURL
}
