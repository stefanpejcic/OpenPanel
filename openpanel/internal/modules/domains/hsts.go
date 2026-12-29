package domains

import (
	"context"
	"encoding/json"
	"net/http"
	"os/exec"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// msg marks a string the sync script should pick up, it gets translated later with web.Tr
func msg(s string) string { return s }

// hstsBlocker says why HSTS can't be turned on yet, browsers refuse to load the site at all once HSTS is cached and the cert breaks
func hstsBlocker(https string, cert SSLCertInfo, domain string) string {
	switch {
	case strings.HasSuffix(domain, ".onion"):
		return msg("Not available for .onion domains.")
	case https != "Automatic" && https != "Custom":
		return msg("HSTS needs SSL on the domain first.")
	case cert.Problem == "missing":
		return msg("HSTS needs a valid SSL certificate, the certificate is not issued yet.")
	case cert.Problem == "expired":
		return msg("HSTS needs a valid SSL certificate, the certificate has expired.")
	case cert.Problem == "unreadable" || cert.Expires == "":
		return msg("HSTS needs a valid SSL certificate, the certificate could not be read.")
	}
	return ""
}

// hstsBlockerFor is hstsBlocker for a domain by name, empty when HSTS can be enabled
func hstsBlockerFor(ctx context.Context, a *appctx.App, domain string) string {
	st := isRewriteCondEnabled(ctx, a, domain)
	return hstsBlocker(st.HTTPS, readSSLCertInfo(domain, st.HTTPS), domain)
}

// handleDomainHSTS turns the Strict-Transport-Security header on or off via opencli domains-hsts
func handleDomainHSTS(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r)
	_ = r.ParseForm()
	domainName := strings.ToLower(r.Form.Get("domain_name"))

	if domainName == "" {
		web.FlashRedirect(a, w, r, "error", "Invalid request. Domain name must be provided.", "/domains")
		return
	}
	if !a.CheckExactDomainBelongsToUser(r.Context(), userID, domainName) {
		http.Error(w, "You do not own this domain.", http.StatusForbidden)
		return
	}

	done, msg := setHSTS(a, r, userID, domainName, r.Form.Get("hsts_action") == "enable", "")
	if msg != "" {
		web.FlashRedirect(a, w, r, "error", msg, "/domains")
		return
	}
	web.FlashRedirect(a, w, r, "success", done, "/domains")
}

// setHSTS returns the success text or the error, enabling is refused until the domain has a working cert
func setHSTS(a *appctx.App, r *http.Request, userID int, domainName string, enable bool, logSuffix string) (string, string) {
	ctx := r.Context()
	action, done, logMsg := "disable", msg("HSTS disabled for %(domain)s."), "disabled HSTS for "
	if enable {
		if why := hstsBlockerFor(ctx, a, domainName); why != "" {
			return "", web.Tr(a, r, why)
		}
		action, done, logMsg = "enable", msg("HSTS enabled for %(domain)s."), "enabled HSTS for "
	}

	out, cmdErr := exec.CommandContext(ctx, "opencli", "domains-hsts", domainName, action).CombinedOutput()
	invalidateRewriteCondCache(ctx, a, domainName)
	if cmdErr != nil {
		msg := strings.TrimSpace(string(out))
		if msg == "" {
			msg = cmdErr.Error()
		}
		return "", msg
	}
	// opencli says enabled even when the conf had no tls block to hang the header under
	if isRewriteCondEnabled(ctx, a, domainName).HSTS != enable {
		return "", web.Tr(a, r, "Could not change HSTS for %(domain)s, the domain's Caddy file has an unexpected layout.", "domain", domainName)
	}

	currentUsername, _, _ := injected(a, ctx, userID)
	_ = logger.RecordUserAction(a.Config, currentUsername, logMsg+domainName+logSuffix, reqip.ClientIP(r))
	return web.Tr(a, r, done, "domain", domainName), ""
}

// apiDomainsHSTS handles POST /api/domains/{domain}/hsts, {"enabled": true} sends Strict-Transport-Security
func apiDomainsHSTS(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r)
	domain := strings.ToLower(r.PathValue("domain"))
	if !apiOwnDomainOr403Domains(a, w, r, userID, domain) {
		return
	}
	var body struct {
		Enabled *bool `json:"enabled"`
	}
	if json.NewDecoder(r.Body).Decode(&body) != nil || body.Enabled == nil {
		writeAPIDomainsJSON(w, http.StatusBadRequest, map[string]string{"error": "enabled (true or false) is required."})
		return
	}
	if *body.Enabled {
		if why := hstsBlockerFor(r.Context(), a, domain); why != "" {
			writeAPIDomainsJSON(w, http.StatusConflict, map[string]string{"error": why})
			return
		}
	}
	done, msg := setHSTS(a, r, userID, domain, *body.Enabled, " via API")
	if msg != "" {
		writeAPIDomainsJSON(w, http.StatusInternalServerError, map[string]string{"error": msg})
		return
	}
	writeAPIDomainsJSON(w, http.StatusOK, map[string]any{"domain": domain, "hsts": *body.Enabled, "message": done})
}
