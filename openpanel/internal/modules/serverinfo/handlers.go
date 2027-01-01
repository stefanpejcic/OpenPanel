package serverinfo

import (
	"encoding/json"
	"net/http"
	"slices"
	"strconv"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/flash"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/webserver"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/dashboard"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// handleServerInfo serves a static page shell, entirely filled in client-side via the /json/system/hosting/* fetches below
func handleServerInfo(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	renderServerInfoPage(a, w, r)
}

// handleContainerUsage serves the current resource-usage snapshot page.
func handleContainerUsage(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	data, err := injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	username, _ := data["current_username"].(string)
	userContext, _ := data["context"].(string)

	stats, statsErr := a.GetResourceUsage(r.Context(), username, userContext)

	sess, _ := a.Sessions.Get(r, session.CookieName)
	if statsErr != nil {
		flash.Add(sess, "danger", "An error occurred while fetching resource usage.")
	} else if len(stats) == 0 {
		flash.Add(sess, "warning", "No resource usage data available yet. Please try again later")
	}
	_ = a.Sessions.Save(r, w, sess)

	var history []UsagePoint
	if web.Theme(r) == web.ThemeModern {
		history = usageHistory(readUsageLines(userContext))
	}
	renderStatsPage(a, w, r, stats, history)
}

// handleUsageHistory serves the paginated resource-usage history page.
func handleUsageHistory(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	data, err := injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	userContext, _ := data["context"].(string)
	// a theme without its own copy of the page shows the built-in one, which needs the other data
	if web.PageHas(r, "user/history_usage.html", ".Samples") {
		renderModernUsageHistory(a, w, r, userContext)
		return
	}
	usageFilePath := "/home/" + userContext + "/resource_usage.txt"
	chartsMode := a.Config.Get("resource_usage_charts_mode", "one")

	var usageData []ResourceUsageLine
	if content, readErr := tenantfs.ReadFile(usageFilePath); readErr == nil {
		for _, line := range strings.Split(string(content), "\n") {
			line = strings.TrimSpace(line)
			if line == "" {
				continue
			}
			var entry ResourceUsageLine
			if unmarshalErr := json.Unmarshal([]byte(line), &entry); unmarshalErr == nil {
				usageData = append(usageData, entry)
			}
		}
	}

	totalLines := len(usageData)
	showAll := r.URL.Query().Get("show_all") == "true"

	itemsPerPage, _ := strconv.Atoi(a.Config.Get("resource_usage_items_per_page", "25"))
	if itemsPerPage <= 0 {
		itemsPerPage = 25
	}
	totalPages := 1
	if showAll {
		itemsPerPage = totalLines
		totalPages = 1
	} else if itemsPerPage > 0 {
		totalPages = (totalLines + itemsPerPage - 1) / itemsPerPage
	}
	if totalPages < 1 {
		totalPages = 1
	}

	currentPage, _ := strconv.Atoi(r.URL.Query().Get("page"))
	if currentPage < 1 {
		currentPage = 1
	}
	startIdx := (currentPage - 1) * itemsPerPage
	endIdx := startIdx + itemsPerPage
	if startIdx > totalLines {
		startIdx = totalLines
	}
	if endIdx > totalLines {
		endIdx = totalLines
	}
	var paginated []ResourceUsageLine
	if startIdx < endIdx {
		paginated = usageData[startIdx:endIdx]
	}

	renderUsageHistoryPage(a, w, r, chartsMode, showAll, itemsPerPage, totalPages, totalLines, currentPage, paginated)
}

// buildHostingInfo gathers platform/uname info, uptime, load average, and the server's public IP - the data behind both /json/system/hosting/info and /api/hosting/info
func buildHostingInfo(a *appctx.App, r *http.Request, username string, planID int) map[string]any {
	uptime, loadAvg := getUptimeAndLoad()
	platform := getPlatformInfo()
	plan, _ := a.QueryPlanDetailsByID(r.Context(), planID)

	return map[string]any{
		"system":    platform.System,
		"node":      platform.Node,
		"release":   platform.Release,
		"version":   platform.Version,
		"machine":   platform.Machine,
		"processor": withPlanCores(platform.Processor, plan.CPU),
		"ip":        a.GetCachedIPForUserOrPublicIPv4(r.Context(), username),
		"uptime":    uptime,
		"load_avg":  loadAvg,
	}
}

// handleSystemHostingInfo returns platform/uname info, uptime, load average, and the server's public IP
func handleSystemHostingInfo(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	data, err := injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	username, _ := data["current_username"].(string)
	planID, _ := data["hosting_plan"].(int)

	web.WriteJSON(w, http.StatusOK, buildHostingInfo(a, r, username, planID))
}

// buildHostingPlan gathers the plan limits, webserver/mysql type and nameservers for what the account can use - the data behind both /json/system/hosting/plan and /api/hosting/plan
func buildHostingPlan(a *appctx.App, r *http.Request, userContext string, planID int, show map[string]bool) map[string]any {
	plan := appctx.PlanDetails{
		DomainsLimit: "0", WebsitesLimit: "0", DBLimit: "0", CPU: "0", RAM: "0",
		EmailLimit: "0", FTPLimit: "0", DiskLimit: "0", InodesLimit: "0",
		Bandwidth: "0", MaxEmailQuota: "0",
	}
	if planID > 0 {
		if details, planErr := a.QueryPlanDetailsByID(r.Context(), planID); planErr == nil {
			plan = details
		}
	}

	out := map[string]any{
		"context":           userContext,
		"plan_cpu_limit":    plan.CPU,
		"plan_ram_limit":    plan.RAM,
		"plan_description":  plan.Description,
		"plan_disk_limit":   plan.DiskLimit,
		"plan_inodes_limit": plan.InodesLimit,
		"plan_bandwidth":    plan.Bandwidth,
	}
	if show["webserver"] {
		out["plan_webserver"] = webserver.GetEnvFileValue(userContext, "WEB_SERVER")
	}
	if show["mysql"] {
		out["plan_mysql"] = webserver.GetEnvFileValue(userContext, "MYSQL_TYPE")
	}
	if show["domains"] {
		out["plan_domains_limit"] = plan.DomainsLimit
	}
	if show["websites"] {
		out["plan_websites_limit"] = plan.WebsitesLimit
	}
	if show["databases"] {
		out["plan_db_limit"] = plan.DBLimit
	}
	if show["emails"] {
		out["plan_email_limit"], out["plan_max_email_quota"] = plan.EmailLimit, plan.MaxEmailQuota
	}
	if show["ftp"] {
		out["plan_ftp_limit"] = plan.FTPLimit
	}
	if show["nameservers"] {
		ns := web.Nameservers(a.Config, userContext)
		if ns[0] == "" {
			ns = [4]string{}
		}
		out["ns1"], out["ns2"], out["ns3"], out["ns4"] = ns[0], ns[1], ns[2], ns[3]
	}
	return out
}

// handleSystemHostingPlan returns the user's hosting plan limits plus the webserver/mysql type and nameservers configured for their context
func handleSystemHostingPlan(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	data, err := injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	userContext, _ := data["context"].(string)
	planID, _ := data["hosting_plan"].(int)

	plan := buildHostingPlan(a, r, userContext, planID, shownItems(data))
	// the modern theme's Plan tab shows usage next to each limit
	if web.Theme(r) == web.ThemeModern {
		if userID, ok := auth.UserID(r); ok {
			plan["usage"] = dashboard.PlanUsage(a, r.Context(), userID, data)
		}
	}
	web.WriteJSON(w, http.StatusOK, plan)
}

// getEnvPort reads /home/<context>/.env and, for host:port style values, returns just the port segment
func getEnvPort(context, key string) string {
	content, err := tenantfs.ReadFileSettled("/home/" + context + "/.env")
	if err != nil {
		return ""
	}
	prefix := key + "="
	for _, line := range strings.Split(string(content), "\n") {
		line = strings.TrimRight(line, "\r")
		if !strings.HasPrefix(line, prefix) {
			continue
		}
		raw := strings.Trim(strings.TrimSpace(line[len(prefix):]), `'"`)
		parts := strings.Split(raw, ":")
		switch len(parts) {
		case 3:
			return parts[1]
		case 2:
			return parts[0]
		default:
			return raw
		}
	}
	return ""
}

// buildHostingPorts gathers the host-exposed ports of the databases the account can reach remotely - the data behind both /json/system/hosting/ports and /api/hosting/ports
func buildHostingPorts(username string, show map[string]bool) map[string]any {
	ports := map[string]any{}
	if show["remote_mysql"] {
		ports["remote_mysql_port"] = getEnvPort(username, "MYSQL_PORT")
	}
	if show["remote_postgresql"] {
		ports["remote_postgres_port"] = getEnvPort(username, "POSTGRES_PORT")
	}
	return ports
}

// handleSystemHostingPorts returns the host-exposed ports for the user's MySQL and Postgres containers
func handleSystemHostingPorts(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	data, err := injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	username, _ := data["current_username"].(string)

	web.WriteJSON(w, http.StatusOK, buildHostingPorts(username, shownItems(data)))
}

// readUsageLines parses every JSON line of /home/<context>/resource_usage.txt, skipping bad ones
func readUsageLines(userContext string) []ResourceUsageLine {
	content, err := tenantfs.ReadFile("/home/" + userContext + "/resource_usage.txt")
	if err != nil {
		return nil
	}
	var lines []ResourceUsageLine
	for _, line := range strings.Split(string(content), "\n") {
		line = strings.TrimSpace(line)
		if line == "" {
			continue
		}
		var entry ResourceUsageLine
		if json.Unmarshal([]byte(line), &entry) == nil {
			lines = append(lines, entry)
		}
	}
	return lines
}

// renderModernUsageHistory is the modern theme's history page, every hourly sample with the range picked client-side
func renderModernUsageHistory(a *appctx.App, w http.ResponseWriter, r *http.Request, userContext string) {
	samples, limits := historySamples(readUsageLines(userContext))
	// collect_stats keeps 100 lines when the setting is missing
	retention, convErr := strconv.Atoi(a.Config.Get("resource_usage_retention", "100"))
	if convErr != nil || retention < 0 {
		retention = 100
	}
	rowLimit, _ := strconv.Atoi(a.Config.Get("resource_usage_items_per_page", "25"))
	if rowLimit <= 0 {
		rowLimit = 25
	}
	renderModernUsageHistoryPage(a, w, r, ModernUsageHistoryPageData{
		Samples: samples, Limits: limits, Retention: retention, Ranges: historyRanges(retention), RowLimit: rowLimit,
	})
}

// readFeatures returns the file as-is when it holds a JSON array
func readFeatures(path string) ([]byte, bool) {
	raw, err := tenantfs.ReadFile(path)
	if err != nil {
		return nil, false
	}
	var list []json.RawMessage
	if json.Unmarshal(raw, &list) != nil {
		return nil, false
	}
	return raw, true
}

// handleSystemFeatures serves the account's features from the local list, 404 tells the page to use the GitHub copy
func handleSystemFeatures(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	raw, ok := readFeatures(featuresFile)
	if !ok {
		web.WriteJSON(w, http.StatusNotFound, map[string]string{"error": "features list not found"})
		return
	}
	data, err := injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	allowed, _ := data["user_allowed"].([]string)
	web.WriteJSON(w, http.StatusOK, filterFeatures(raw, allowed))
}

// filterFeatures keeps the entries of the features list the account has, as they are in the file
func filterFeatures(raw []byte, allowed []string) []json.RawMessage {
	var all []json.RawMessage
	_ = json.Unmarshal(raw, &all)
	out := []json.RawMessage{}
	for _, entry := range all {
		var f Feature
		if json.Unmarshal(entry, &f) == nil && slices.Contains(allowed, f.Name) {
			out = append(out, entry)
		}
	}
	return out
}
