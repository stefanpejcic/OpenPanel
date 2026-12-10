package waf

import (
	"log"
	"net/http"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// ServeEngineBulk is the bulk firewall switch: every selected conf is written first and caddy reloads once, the single-domain route would reload for each item; an empty value takes the one sent with the request
func ServeEngineBulk(a *appctx.App, w http.ResponseWriter, r *http.Request, label, value string) {
	req, ok := web.DecodeBulkRequest(a, w, r)
	if !ok {
		return
	}
	if value == "" {
		value = strings.TrimSpace(req.Value)
	}
	if !validEngine(value) {
		web.BulkError(a, w, r, "A value is required for this action.")
		return
	}
	userID, _ := auth.UserID(r)
	_, username, _, _ := auth.Injected(a, r)

	// item as sent by the page -> why it failed
	failed := map[string]string{}
	items := map[string]string{}
	var names []string
	for _, item := range req.Items {
		name := firstPathSegment(item)
		if !a.CheckDomainBelongsToUser(r.Context(), userID, name) {
			log.Printf("WAF - Domain %s is not owned by the user.", name)
			failed[item] = "You do not own this domain."
			continue
		}
		if _, seen := items[name]; !seen {
			items[name] = item
			names = append(names, name)
		}
	}

	changed, missing, reloadErr := setEngineForDomains(r.Context(), names, value)
	for _, name := range missing {
		failed[items[name]] = web.Tr(a, r, "Config file for %(domain_name)s not found", "domain_name", name)
	}
	statusText := "disabled"
	switch value {
	case "On":
		statusText = "enabled"
	case engineMonitor:
		statusText = "set to monitor only"
	}
	for _, name := range changed {
		if reloadErr != nil {
			failed[items[name]] = "Error changing WAF status."
			continue
		}
		_ = logger.RecordUserAction(a.Config, username, statusText+" WAF for domain "+name, reqip.ClientIP(r))
		notifySentinel(name, statusText)
	}
	if reloadErr != nil {
		log.Printf("WAF - Error changing WAF status for %d domains: %v", len(changed), reloadErr)
	}

	results := web.RunBulk(req.Items, func(item string) web.BulkResult {
		if msg, bad := failed[item]; bad {
			return web.BulkResult{Message: msg}
		}
		return web.BulkResult{OK: true}
	})
	web.FinishBulk(a, w, r, label, results)
}
