package waf

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/apiregistry"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// RegisterAPI registers the WAF API routes onto mux.
func RegisterAPI(mux *http.ServeMux, a *appctx.App) {
	apiregistry.Handle(mux, a, "waf", "GET /api/waf", func(w http.ResponseWriter, r *http.Request) { apiWAFList(a, w, r) })
	apiregistry.Handle(mux, a, "waf", "GET /api/waf/{domain}", func(w http.ResponseWriter, r *http.Request) { apiWAFDomainGet(a, w, r) })
	apiregistry.Handle(mux, a, "waf", "POST /api/waf/{domain}", func(w http.ResponseWriter, r *http.Request) { apiWAFDomainToggle(a, w, r) })
	apiregistry.Handle(mux, a, "waf", "PUT /api/waf/{domain}/rules", func(w http.ResponseWriter, r *http.Request) { apiWAFDomainRules(a, w, r) })
	apiregistry.Handle(mux, a, "waf", "GET /api/waf/log/{domain}", func(w http.ResponseWriter, r *http.Request) { apiWAFLog(a, w, r) })
	apiregistry.Handle(mux, a, "waf", "GET /api/waf/stats/{domain}", func(w http.ResponseWriter, r *http.Request) { apiWAFStats(a, w, r) })
	apiregistry.Handle(mux, a, "waf", "GET /api/waf/ids/{id_type}", func(w http.ResponseWriter, r *http.Request) { apiWAFIDs(a, w, r) })
	// the page's handlers, they answer JSON already and read form fields, so a JSON body is turned into those
	apiregistry.Handle(mux, a, "waf", "POST /api/waf/{domain}/profiles", jsonAsForm(func(w http.ResponseWriter, r *http.Request) {
		// no profiles and no mode only changes the level, the page always sends the full list
		if _, ok := r.Form["profiles"]; !ok && r.Form.Get("mode") == "" {
			r.Form.Set("mode", "level")
		}
		handleWAFProfiles(a, w, r)
	}))
	apiregistry.Handle(mux, a, "waf", "POST /api/waf/{domain}/rules/disable", jsonAsForm(func(w http.ResponseWriter, r *http.Request) { handleWAFDisableRule(a, w, r) }))
	apiregistry.Handle(mux, a, "waf", "POST /api/waf/{domain}/rules/enable", jsonAsForm(func(w http.ResponseWriter, r *http.Request) { handleWAFEnableRule(a, w, r) }))
	apiregistry.Handle(mux, a, "waf", "POST /api/waf/{domain}/purge-log", func(w http.ResponseWriter, r *http.Request) { handleWAFPurgeLog(a, w, r) })
}

func apiOwnOr403(a *appctx.App, w http.ResponseWriter, r *http.Request, userID int, domain string) bool {
	if !a.CheckDomainBelongsToUser(r.Context(), userID, domain) {
		writeJSONError(w, http.StatusForbidden, "You do not own this domain.")
		return false
	}
	return true
}

// apiWAFList returns the WAF on/off status for every domain the current user owns.
func apiWAFList(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r)
	domains, _ := a.AllDomainsForUser(r.Context(), userID)
	result := make(map[string]string, len(domains))
	for _, d := range domains {
		result[d.DomainURL] = StatusForDomain(d.DomainURL)
	}
	web.WriteJSON(w, http.StatusOK, map[string]any{"domains": result})
}

// apiWAFDomainGet returns a single domain's WAF status plus its removed rule IDs/tags.
func apiWAFDomainGet(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r)
	domain := firstPathSegment(r.PathValue("domain"))
	if !apiOwnOr403(a, w, r, userID, domain) {
		return
	}

	status, removedRules, removedTags := readWAFStatus(domain)
	if removedRules == nil {
		removedRules = []string{}
	}
	if removedTags == nil {
		removedTags = []string{}
	}
	web.WriteJSON(w, http.StatusOK, map[string]any{
		"domain": domain, "status": status, "removed_rules": removedRules, "removed_tags": removedTags,
	})
}

// readWAFStatus shares handleWAFDomain's GET-branch logic, factored out for the API's single-domain GET route which needs the values directly rather than a rendered page
func readWAFStatus(domain string) (status string, removedRules, removedTags []string) {
	content, readErr := tenantfs.ReadFile(domainConfigPath(domain))
	if readErr != nil {
		return "Not Found", nil, nil
	}
	contentStr := string(content)
	status = engineStatus(contentStr)

	removedRules, removedTags = parseWAFRemovals(contentStr)
	return status, removedRules, removedTags
}

// apiWAFDomainToggle enables or disables the WAF for a single domain and reloads Caddy.
func apiWAFDomainToggle(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	domain := firstPathSegment(r.PathValue("domain"))
	if !apiOwnOr403(a, w, r, userID, domain) {
		return
	}
	_, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	var body struct {
		Status string `json:"status"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, web.MaxConfigBody)
	if jsonErr := json.NewDecoder(r.Body).Decode(&body); jsonErr != nil {
		_ = r.ParseForm()
		body.Status = r.Form.Get("status")
	}
	newStatus := strings.TrimSpace(body.Status)
	if !validEngine(newStatus) {
		writeJSONError(w, http.StatusBadRequest, "status must be On, Off or DetectionOnly")
		return
	}

	path := domainConfigPath(domain)
	content, readErr := tenantfs.ReadFile(path)
	if readErr != nil {
		writeJSONError(w, http.StatusNotFound, "Config file not found for "+domain)
		return
	}
	contentStr := setEngine(string(content), newStatus)

	if writeErr := writeConfAndReload(ctx, path, content, contentStr); writeErr != nil {
		writeJSONError(w, http.StatusBadRequest, "The web server rejected the new WAF config, nothing was changed.")
		return
	}

	actionWord := "disabled"
	switch newStatus {
	case "On":
		actionWord = "enabled"
	case engineMonitor:
		actionWord = "set monitor only"
	}
	_ = logger.RecordUserAction(a.Config, currentUsername, actionWord+" WAF for "+domain, reqip.ClientIP(r))
	web.WriteJSON(w, http.StatusOK, map[string]string{"domain": domain, "status": newStatus})
}

var apiRuleIDRE = regexp.MustCompile(`^\d+$`)

// apiWAFDomainRules replaces the set of excluded rule IDs/tags for a domain and reloads Caddy.
func apiWAFDomainRules(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	domain := firstPathSegment(r.PathValue("domain"))
	if !apiOwnOr403(a, w, r, userID, domain) {
		return
	}
	_, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	var body struct {
		RemovedRules []string `json:"removed_rules"`
		RemovedTags  []string `json:"removed_tags"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, web.MaxConfigBody)
	_ = json.NewDecoder(r.Body).Decode(&body)

	for _, ruleID := range body.RemovedRules {
		if !apiRuleIDRE.MatchString(ruleID) {
			writeJSONError(w, http.StatusBadRequest, "removed_rules must contain only numeric IDs")
			return
		}
		// mirror disableRuleForDomain: refuse the CRS anomaly-scoring rules, otherwise the WAF
		// still shows enabled while blocking is off for the whole domain.
		if isScoringRule(ruleID) {
			writeJSONError(w, http.StatusBadRequest, errScoringRule.Error())
			return
		}
	}
	if len(body.RemovedTags) > 500 || len(body.RemovedRules) > 500 {
		writeJSONError(w, http.StatusBadRequest, "too many rules or tags")
		return
	}
	for _, tag := range body.RemovedTags {
		if !tagRE.MatchString(tag) {
			writeJSONError(w, http.StatusBadRequest, "removed_tags contains invalid characters")
			return
		}
	}

	removedRules := append([]string{excludedRuleID}, filterOut(body.RemovedRules, excludedRuleID)...)
	removedTags := append([]string{excludedTag}, filterOutFold(body.RemovedTags, excludedTag)...)

	path := domainConfigPath(domain)
	content, readErr := tenantfs.ReadFile(path)
	if readErr != nil {
		writeJSONError(w, http.StatusNotFound, "Config file not found for "+domain)
		return
	}

	newContent := rewriteDirectivesBlock(string(content), removedRules, removedTags)
	if writeErr := writeConfAndReload(ctx, path, content, newContent); writeErr != nil {
		writeJSONError(w, http.StatusBadRequest, "The web server rejected the new WAF config, nothing was changed.")
		return
	}

	_ = logger.RecordUserAction(a.Config, currentUsername, "updated WAF rules for "+domain, reqip.ClientIP(r))
	web.WriteJSON(w, http.StatusOK, map[string]any{
		"domain": domain, "removed_rules": removedRules[1:], "removed_tags": removedTags[1:],
	})
}

func filterOutFold(items []string, exclude string) []string {
	out := make([]string, 0, len(items))
	for _, item := range items {
		if !strings.EqualFold(item, exclude) {
			out = append(out, item)
		}
	}
	return out
}

// apiWAFLog returns a paginated, newest-first page of Coraza log entries for a domain.
func apiWAFLog(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r)
	domain := firstPathSegment(r.PathValue("domain"))
	if !apiOwnOr403(a, w, r, userID, domain) {
		return
	}

	logPath := wafLogPath(domain)
	content, readErr := tenantfs.ReadFile(logPath)
	if readErr != nil {
		web.WriteJSON(w, http.StatusOK, map[string]any{"domain": domain, "entries": []json.RawMessage{}, "total": 0})
		return
	}

	var allLogs []json.RawMessage
	for _, line := range strings.Split(string(content), "\n") {
		if strings.TrimSpace(line) == "" {
			continue
		}
		allLogs = append(allLogs, json.RawMessage(line))
	}
	for i, j := 0, len(allLogs)-1; i < j; i, j = i+1, j-1 {
		allLogs[i], allLogs[j] = allLogs[j], allLogs[i]
	}

	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	if page < 1 {
		page = 1
	}
	perPage, _ := strconv.Atoi(r.URL.Query().Get("per_page"))
	if perPage < 1 {
		perPage = 100
	}

	total := len(allLogs)
	start := (page - 1) * perPage
	end := start + perPage
	if start > total {
		start = total
	}
	if end > total {
		end = total
	}
	entries := allLogs[start:end]
	if entries == nil {
		entries = []json.RawMessage{}
	}

	totalPages := (total + perPage - 1) / perPage
	web.WriteJSON(w, http.StatusOK, map[string]any{
		"domain": domain, "entries": entries, "total": total,
		"page": page, "per_page": perPage, "total_pages": totalPages,
	})
}

// apiWAFStats returns check/block counts for a domain over a recent time window.
func apiWAFStats(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r)
	domain := firstPathSegment(r.PathValue("domain"))
	if !apiOwnOr403(a, w, r, userID, domain) {
		return
	}

	seconds, _ := strconv.Atoi(r.URL.Query().Get("seconds"))
	if seconds <= 0 {
		seconds = 60
	}
	stats := readWAFLogs(wafLogPath(domain), seconds)
	web.WriteJSON(w, http.StatusOK, map[string]any{
		"domain": domain, "seconds": seconds, "checks": stats.Checks, "blocks": stats.Blocks,
	})
}

// apiWAFIDs returns the cached list of valid rule IDs or tags for the given type.
func apiWAFIDs(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	idType := r.PathValue("id_type")
	if idType != "tags" && idType != "ids" {
		writeJSONError(w, http.StatusBadRequest, "type must be 'tags' or 'ids'")
		return
	}

	data, _ := cache.Memoize(r.Context(), a.Cache, "waf_"+idType+"_cache", 300*time.Second, func() ([]string, error) {
		return extractIDs(r.Context(), idType), nil
	})
	if data == nil {
		data = []string{}
	}
	web.WriteJSON(w, http.StatusOK, map[string]any{idType: data})
}

// jsonAsForm fills r.Form from a JSON object body, a list becomes repeated values like checkboxes
func jsonAsForm(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !strings.Contains(r.Header.Get("Content-Type"), "application/json") {
			_ = r.ParseForm()
			next(w, r)
			return
		}
		var body map[string]any
		if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&body); err != nil {
			writeJSONError(w, http.StatusBadRequest, "Invalid JSON body.")
			return
		}
		form := url.Values{}
		for k, v := range body {
			switch t := v.(type) {
			case []any:
				form[k] = []string{}
				for _, item := range t {
					form.Add(k, fmt.Sprint(item))
				}
			case nil:
				form.Set(k, "")
			default:
				form.Set(k, fmt.Sprint(t))
			}
		}
		r.Form, r.PostForm = form, form
		next(w, r)
	}
}
