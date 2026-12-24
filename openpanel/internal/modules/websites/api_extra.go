// API versions of the temporary link, visitors and WordPress info
package websites

import (
	"net/http"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// apiTemporaryLink is a GET since the link is cached for 800s
func apiTemporaryLink(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	domain := r.PathValue("domain")
	domainRoot, _ := splitDomainAndFolder(domain)

	if !a.CheckDomainBelongsToUser(ctx, userID, domainRoot) {
		web.WriteJSON(w, http.StatusForbidden, map[string]string{"error": "You do not own this domain"})
		return
	}

	result, status := temporaryLinkForDomain(ctx, a, currentUsername, domain)
	web.WriteJSON(w, status, result)
}

// apiVisitors also checks the domain's owner, handleVisitors doesn't
func apiVisitors(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	domain := r.PathValue("domain")
	domainRoot, _ := splitDomainAndFolder(domain)

	if !a.CheckDomainBelongsToUser(ctx, userID, domainRoot) {
		web.WriteJSON(w, http.StatusForbidden, map[string]string{"error": "You do not own this domain"})
		return
	}

	web.WriteJSON(w, http.StatusOK, visitorsForDomain(domain, visitorsSeconds(r)))
}

// apiWPInfo returns the database settings and versions, the path can include a subfolder
func apiWPInfo(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	siteName := r.PathValue("domain")
	domainNameUsed, _ := splitDomainAndFolder(siteName)

	if !a.CheckDomainBelongsToUser(ctx, userID, domainNameUsed) {
		web.WriteJSON(w, http.StatusForbidden, map[string]string{"error": "You do not own this domain"})
		return
	}

	info, ok := wpInfoForSite(a, r, userContext, siteName)
	if !ok {
		web.WriteJSON(w, http.StatusNotFound, map[string]string{"error": "Unable to detect docroot for the domain"})
		return
	}

	web.WriteJSON(w, http.StatusOK, info)
}
