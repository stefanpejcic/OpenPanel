package botcontrol

import (
	"net/http"
	"strconv"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

func handleBotControlList(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)

	domainsList, err := a.AllDomainsForUser(ctx, userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	rows := make([]DomainPolicyRow, 0, len(domainsList))
	for _, d := range domainsList {
		rows = append(rows, DomainPolicyRow{
			DomainURL: d.DomainURL,
			Policy:    getDomainPolicy(d.DomainURL),
		})
	}
	renderListPage(a, w, r, rows)
}

func handleBotControlDomain(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	_, username, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	domainName := strings.TrimSpace(r.PathValue("domain"))
	if domainName == "" || !a.CheckDomainBelongsToUser(ctx, userID, domainName) {
		http.Error(w, "You do not own this domain.", http.StatusForbidden)
		return
	}

	if r.Method == http.MethodPost {
		_ = r.ParseForm()
		policy := Policy(strings.TrimSpace(r.Form.Get("policy")))
		// the list saves with fetch so the page stays as it is
		if strings.Contains(r.Header.Get("Accept"), "application/json") {
			savePolicyJSON(a, w, r, username, domainName, policy)
			return
		}
		if !validPolicy(policy) {
			web.FlashRedirect(a, w, r, "error", "Invalid bot policy.", "/server/bot-control/"+domainName)
			return
		}
		if err := setDomainPolicy(ctx, domainName, policy); err != nil {
			web.FlashRedirect(a, w, r, "error", "Failed to update bot policy: "+err.Error(), "/server/bot-control/"+domainName)
			return
		}
		_ = logger.RecordUserAction(a.Config, username, "set AI bot policy to "+string(policy)+" for "+domainName, reqip.ClientIP(r))
		redirectTo := "/server/bot-control/" + domainName
		if r.Form.Get("return_to") == "list" {
			redirectTo = "/server/bot-control"
		}
		web.FlashRedirect(a, w, r, "success", "AI & bot policy updated for "+domainName+".", redirectTo)
		return
	}

	window := r.URL.Query().Get("window")
	policy := getDomainPolicy(domainName)
	report, err := analyzeDomainTraffic(domainName, window, time.Now())
	if err != nil {
		web.Flash(a, w, r, "error", "Unable to analyze access log: "+err.Error())
	}
	renderDomainPage(a, w, r, domainName, policy, report)
}

func savePolicyJSON(a *appctx.App, w http.ResponseWriter, r *http.Request, username, domainName string, policy Policy) {
	if !validPolicy(policy) {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "Invalid bot policy.")})
		return
	}
	if err := setDomainPolicy(r.Context(), domainName, policy); err != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Failed to update bot policy: %(error)s", "error", err.Error())})
		return
	}
	_ = logger.RecordUserAction(a.Config, username, "set AI bot policy to "+string(policy)+" for "+domainName, reqip.ClientIP(r))
	web.WriteJSON(w, http.StatusOK, map[string]any{"policy": policy, "message": web.Tr(a, r, "AI & bot policy updated for %(domain)s.", "domain", domainName)})
}

// handleSummary is one row of the list, the page asks for them one by one since each reads a log
func handleSummary(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r)
	domainName := strings.TrimSpace(r.PathValue("domain"))
	if domainName == "" || !a.CheckDomainBelongsToUser(r.Context(), userID, domainName) {
		web.WriteJSON(w, http.StatusForbidden, map[string]string{"error": web.Tr(a, r, "You do not own this domain.")})
		return
	}
	sum, err := cachedSummary(domainName, time.Now())
	if err != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	web.WriteJSON(w, http.StatusOK, sum)
}

func bulkActions(t i18n.Translator) []web.BulkAction {
	return []web.BulkAction{{
		Key: "policy", Label: t.Get("Change policy"), Confirm: t.Get("AI crawler policy for the selected domains:"),
		Input: &web.BulkInput{Type: "select", Placeholder: t.Get("AI crawler policy"), Options: []web.BulkOption{
			{Value: string(PolicyAllow), Label: t.Get("Allow")},
			{Value: string(PolicyRateLimit), Label: t.Get("Rate-limit (%(limit)s/min)", "limit", strconv.Itoa(RateLimit()))},
			{Value: string(PolicyBlock), Label: t.Get("Block (403)")},
		}},
	}}
}

// handleBulk changes all configs first and reloads caddy once, not once per domain
func handleBulk(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	req, ok := web.DecodeBulkRequest(a, w, r)
	if !ok {
		return
	}
	act, found := web.FindBulkAction(bulkActions(web.RequestTranslator(a, r)), req.Action)
	if !found {
		web.BulkError(a, w, r, "Unknown bulk action.")
		return
	}
	policy := Policy(strings.TrimSpace(req.Value))
	if !validPolicy(policy) {
		web.BulkError(a, w, r, "Invalid bot policy.")
		return
	}
	userID, _ := auth.UserID(r)
	_, username, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	owned := map[string]bool{}
	domainsList, err := a.AllDomainsForUser(r.Context(), userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	for _, d := range domainsList {
		owned[d.DomainURL] = true
	}
	var mine []string
	for _, d := range req.Items {
		if owned[d] {
			mine = append(mine, d)
		}
	}
	failed := setDomainPolicies(r.Context(), mine, policy)
	results := web.RunBulk(req.Items, func(domain string) web.BulkResult {
		if !owned[domain] {
			return web.BulkResult{Message: "You do not own this domain."}
		}
		if err := failed[domain]; err != nil {
			return web.BulkResult{Message: err.Error()}
		}
		_ = logger.RecordUserAction(a.Config, username, "set AI bot policy to "+string(policy)+" for "+domain, reqip.ClientIP(r))
		return web.BulkResult{OK: true}
	})
	web.FinishBulk(a, w, r, act.Label, results)
}
