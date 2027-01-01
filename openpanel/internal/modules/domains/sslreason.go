package domains

import (
	"context"
	"errors"
	"net"
	"net/http"
	"slices"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// lookupIPv4 is a var so tests don't need DNS
var lookupIPv4 = func(ctx context.Context, name string) ([]string, error) {
	ctx, cancel := context.WithTimeout(ctx, 4*time.Second)
	defer cancel()
	ips, err := net.DefaultResolver.LookupIP(ctx, "ip4", name)
	out := make([]string, 0, len(ips))
	for _, ip := range ips {
		out = append(out, ip.String())
	}
	return out, err
}

// sslReason says why a domain has no certificate yet, here is false when its DNS has to change first
func sslReason(ctx context.Context, t i18n.Translator, domain, serverIP string) (msg string, here bool) {
	ips, err := lookupIPv4(ctx, domain)
	var dnsErr *net.DNSError
	switch {
	case len(ips) == 0 && (err == nil || errors.As(err, &dnsErr) && dnsErr.IsNotFound):
		return t.Get("%(domain)s doesn't point anywhere yet. Add an A record with %(ip)s, the certificate is issued after that.", "domain", domain, "ip", serverIP), false
	case len(ips) == 0 || serverIP == "":
		return t.Get("The DNS of %(domain)s couldn't be checked right now. Try again in a few minutes.", "domain", domain), true
	case slices.Contains(ips, serverIP):
		return t.Get("%(domain)s points to this server. The certificate is usually issued within a few minutes.", "domain", domain), true
	}
	return t.Get("%(domain)s points to %(found)s, but this server is %(ip)s. The certificate is issued once the domain points here.", "domain", domain, "found", strings.Join(ips, ", "), "ip", serverIP), false
}

// handleSSLReason is loaded after the page, a DNS lookup can take seconds
func handleSSLReason(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	domain := r.URL.Query().Get("domain_name")
	if domain == "" || !a.CheckDomainBelongsToUser(ctx, userID, domain) {
		web.WriteJSON(w, http.StatusForbidden, map[string]string{"error": web.Tr(a, r, "You do not own this domain.")})
		return
	}
	username, _, err := injected(a, ctx, userID)
	if err != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": "internal error"})
		return
	}
	msg, here := sslReason(ctx, web.RequestTranslator(a, r), domain, a.GetCachedIPForUserOrPublicIPv4(ctx, username))
	web.WriteJSON(w, http.StatusOK, map[string]any{"message": msg, "points_here": here})
}
