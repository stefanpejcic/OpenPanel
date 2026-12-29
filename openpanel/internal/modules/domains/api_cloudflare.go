package domains

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/extdata"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// apiDomainsCloudflare handles POST /api/domains/{domain}/cloudflare, {"enabled": true} lets only Cloudflare reach the site
func apiDomainsCloudflare(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r)
	domain := strings.ToLower(r.PathValue("domain"))
	if !apiOwnDomainOr403Domains(a, w, r, userID, domain) {
		return
	}
	if strings.HasSuffix(domain, ".onion") {
		writeAPIDomainsJSON(w, http.StatusBadRequest, map[string]string{"error": "Not available for .onion domains."})
		return
	}
	var body struct {
		Enabled *bool `json:"enabled"`
	}
	if json.NewDecoder(r.Body).Decode(&body) != nil || body.Enabled == nil {
		writeAPIDomainsJSON(w, http.StatusBadRequest, map[string]string{"error": "enabled (true or false) is required."})
		return
	}
	if *body.Enabled && extdata.Off("cloudflare_ranges") {
		writeAPIDomainsJSON(w, http.StatusForbidden, map[string]string{"error": "Cloudflare-only access is turned off on this server."})
		return
	}
	done, msg := setCloudflareOnly(a, r, userID, domain, *body.Enabled, " via API")
	if msg != "" {
		writeAPIDomainsJSON(w, http.StatusInternalServerError, map[string]string{"error": msg})
		return
	}
	writeAPIDomainsJSON(w, http.StatusOK, map[string]any{"domain": domain, "cloudflare_only": *body.Enabled, "message": done})
}

// apiDomainsSSLCheck handles POST /api/domains/{domain}/ssl/check, the same check the custom certificate form runs before installing
func apiDomainsSSLCheck(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r)
	domain := strings.ToLower(r.PathValue("domain"))
	if !a.CheckDomainBelongsToUser(r.Context(), userID, domain) {
		writeAPIDomainsJSON(w, http.StatusForbidden, map[string]string{"error": "You do not own this domain."})
		return
	}
	var body struct {
		Certificate string `json:"certificate"`
		PrivateKey  string `json:"private_key"`
	}
	if json.NewDecoder(r.Body).Decode(&body) != nil || strings.TrimSpace(body.Certificate) == "" {
		writeAPIDomainsJSON(w, http.StatusBadRequest, map[string]string{"error": "certificate (PEM) is required, private_key too to check that they match."})
		return
	}
	c, p := checkCustomCert(body.Certificate, body.PrivateKey, domain, time.Now())
	c.Problem = p.text(a, r, domain)
	web.WriteJSON(w, http.StatusOK, c)
}
