package websites

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"regexp"
	"strconv"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// bulkItem is one selected row from the /sites table, as posted by the bulk-actions bottom bar.
type bulkItem struct {
	ID       int    `json:"id"`
	SiteName string `json:"site_name"`
	Type     string `json:"type"`
	Docroot  string `json:"docroot"`
}

type bulkRequest struct {
	Action string     `json:"action"`
	Sites  []bulkItem `json:"sites"`
}

type bulkResult struct {
	SiteName string `json:"site_name"`
	OK       bool   `json:"ok"`
	Message  string `json:"message"`
}

// cmsRemoveTypes are the types with their own POST /<type>/remove, same as $isCMS in sites.html
var cmsRemoveTypes = map[string]bool{
	"wordpress": true, "joomla": true, "opencart": true, "nextcloud": true,
	"prestashop": true, "drupal": true, "matomo": true, "moodle": true,
	"mediawiki": true, "flarum": true, "sofawiki": true, "dokuwiki": true, "phpbb": true,
	"tinyphotogallery": true, "tinyfilemanager": true, "ojs": true,
}

// cmsBackupTypes covers every type with a working POST /<type>/backup/run route - same set as cmsRemoveTypes, all 11 modules have backups.go.
var cmsBackupTypes = cmsRemoveTypes

// types with a real one-click CLI update, Joomla/OpenCart/PrestaShop are link only and PM2 apps need a form, all use POST /<type>/update except wordpress's /wordpress/wp-cli/update_now
var cmsUpdateTypes = map[string]bool{
	"wordpress": true, "drupal": true, "nextcloud": true, "matomo": true, "moodle": true, "mediawiki": true, "flarum": true, "dokuwiki": true, "ojs": true,
}

func isPM2Type(typeLower string) bool {
	return strings.Contains(typeLower, "nodejs") || strings.Contains(typeLower, "python") || strings.Contains(typeLower, "ruby") || strings.Contains(typeLower, "java") || strings.Contains(typeLower, "dotnet")
}

// handleSitesBulk runs an action on many sites through the same routes their own buttons call
func handleSitesBulk(a *appctx.App, mux *http.ServeMux, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	var req bulkRequest
	if decErr := json.NewDecoder(r.Body).Decode(&req); decErr != nil {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid request body"})
		return
	}
	if len(req.Sites) == 0 {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "No sites selected")})
		return
	}

	results := make([]bulkResult, 0, len(req.Sites))
	for _, item := range req.Sites {
		domainRoot, _ := splitDomainAndFolder(item.SiteName)
		if !a.CheckDomainBelongsToUser(ctx, userID, domainRoot) {
			results = append(results, bulkResult{SiteName: item.SiteName, OK: false, Message: "You do not own this domain."})
			continue
		}
		results = append(results, dispatchBulkItem(a, mux, r, req.Action, item))
	}

	_ = logger.RecordUserAction(a.Config, currentUsername, "ran bulk action '"+req.Action+"' on "+strconv.Itoa(len(req.Sites))+" site(s)", reqip.ClientIP(r))
	web.Flash(a, w, r, bulkFlashCategory(results), bulkFlashMessage(a, r, req.Action, results))
	web.WriteJSON(w, http.StatusOK, map[string]any{"results": results})
}

// dispatchBulkItem runs the action on one site through its type's route
func dispatchBulkItem(a *appctx.App, mux *http.ServeMux, r *http.Request, action string, item bulkItem) bulkResult {
	typeLower := strings.ToLower(item.Type)

	switch action {
	case "detach":
		return internalDispatch(mux, r, item.SiteName, "POST", "/sites/detach", url.Values{"id": {strconv.Itoa(item.ID)}}, nil)

	case "delete":
		switch {
		case isPM2Type(typeLower):
			return internalDispatch(mux, r, item.SiteName, "POST", "/pm2/delete/"+item.SiteName, nil, nil)
		case typeLower == "docker":
			c, found := getContainerFromDatabase(a, r, item.SiteName)
			if !found || c.Container == "" {
				return bulkResult{SiteName: item.SiteName, OK: false, Message: "Container for this site was not found."}
			}
			return internalDispatch(mux, r, item.SiteName, "POST", "/containers/delete/"+url.PathEscape(strings.ToLower(c.Container)), nil, nil)
		case typeLower == "websitebuilder":
			return internalDispatch(mux, r, item.SiteName, "POST", "/website-builder/remove", url.Values{"id": {strconv.Itoa(item.ID)}}, nil)
		case cmsRemoveTypes[typeLower]:
			return internalDispatch(mux, r, item.SiteName, "POST", "/"+typeLower+"/remove", url.Values{"id": {strconv.Itoa(item.ID)}}, nil)
		default:
			return bulkResult{SiteName: item.SiteName, OK: false, Message: "Delete is not supported for this site type via bulk actions; use Detach instead."}
		}

	case "update":
		if !cmsUpdateTypes[typeLower] {
			return bulkResult{SiteName: item.SiteName, OK: false, Message: "One-click update is not available for this site type."}
		}
		if typeLower == "wordpress" {
			q := url.Values{"website": {item.SiteName}, "docroot": {item.Docroot}}
			return internalDispatch(mux, r, item.SiteName, "POST", "/wordpress/wp-cli/update_now", nil, q)
		}
		q := url.Values{"domain": {item.SiteName}, "docroot": {item.Docroot}}
		return internalDispatch(mux, r, item.SiteName, "POST", "/"+typeLower+"/update", nil, q)

	case "backup":
		if !cmsBackupTypes[typeLower] {
			return bulkResult{SiteName: item.SiteName, OK: false, Message: "Backups are not available for this site type."}
		}
		q := url.Values{"docroot": {item.Docroot}, "backup_database": {"true"}, "backup_files": {"true"}}
		return internalDispatch(mux, r, item.SiteName, "POST", "/"+typeLower+"/backup/run/"+item.SiteName, nil, q)

	default:
		return bulkResult{SiteName: item.SiteName, OK: false, Message: "Unknown bulk action."}
	}
}

// the results of all sites as one flash message
func bulkFlashCategory(results []bulkResult) string {
	failed := 0
	for _, res := range results {
		if !res.OK {
			failed++
		}
	}
	switch {
	case failed == 0:
		return "success"
	case failed == len(results):
		return "danger"
	default:
		return "warning"
	}
}

func bulkFlashMessage(a *appctx.App, r *http.Request, action string, results []bulkResult) string {
	var failed []bulkResult
	for _, res := range results {
		if !res.OK {
			failed = append(failed, res)
		}
	}
	actionTitle := strings.ToUpper(action[:1]) + action[1:]
	if len(failed) == 0 {
		return web.Tr(a, r, "%(action_title)s: completed successfully for all %(total)s selected site(s).", "action_title", actionTitle, "total", strconv.Itoa(len(results)))
	}

	msg := web.Tr(a, r, "%(action_title)s: %(failed)s of %(total)s selected site(s) failed.", "action_title", actionTitle, "failed", strconv.Itoa(len(failed)), "total", strconv.Itoa(len(results)))
	for _, res := range failed {
		msg += " " + res.SiteName + " (" + web.Tr(a, r, res.Message) + ")."
	}
	return msg
}

// ndjsonErrorRE finds the error in the update handlers' one-line JSON
var ndjsonErrorRE = regexp.MustCompile(`"error"\s*:\s*"((?:[^"\\]|\\.)*)"`)

// summarizeResult returns the error from an NDJSON answer, otherwise its first line
func summarizeResult(body string) string {
	if m := ndjsonErrorRE.FindStringSubmatch(body); m != nil {
		msg := strings.ReplaceAll(m[1], `\"`, `"`)
		msg = strings.ReplaceAll(msg, `\n`, " ")
		if len(msg) > 200 {
			msg = msg[:200]
		}
		return msg
	}
	line := body
	if idx := strings.IndexByte(line, '\n'); idx != -1 {
		line = line[:idx]
	}
	if len(line) > 150 {
		line = line[:150]
	}
	return line
}

// internalDispatch calls another route in-process with r's session, form goes as the body and query to the URL, either may be nil
func internalDispatch(mux *http.ServeMux, r *http.Request, siteName, method, path string, form, query url.Values) bulkResult {
	target := path
	if len(query) > 0 {
		target += "?" + query.Encode()
	}

	var body *strings.Reader
	if len(form) > 0 {
		body = strings.NewReader(form.Encode())
	} else {
		body = strings.NewReader("")
	}

	req := httptest.NewRequest(method, target, body)
	req = req.WithContext(r.Context())
	req.RemoteAddr = r.RemoteAddr
	for _, h := range []string{"Cookie", "X-Forwarded-For", "User-Agent", "Referer"} {
		if v := r.Header.Get(h); v != "" {
			req.Header.Set(h, v)
		}
	}
	if len(form) > 0 {
		req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	}

	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)

	if loc := rec.Header().Get("Location"); strings.Contains(loc, "/login") {
		return bulkResult{SiteName: siteName, OK: false, Message: "Internal dispatch was not authenticated."}
	}

	raw := strings.TrimSpace(rec.Body.String())
	// a redirect keeps its real status in the flash cookie, so anything but a login redirect counts as success unless the stream has an error
	ok := rec.Code < 400 && !strings.Contains(raw, `"error"`)
	msg := summarizeResult(raw)
	if ok && msg == "" {
		msg = "Done."
	}
	return bulkResult{SiteName: siteName, OK: ok, Message: msg}
}

// handleSitesBulkAPI only does Detach, the other actions need a login session and return an error per site
func handleSitesBulkAPI(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)

	var req bulkRequest
	if decErr := json.NewDecoder(r.Body).Decode(&req); decErr != nil {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": "Invalid request body"})
		return
	}
	if len(req.Sites) == 0 {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "No sites selected")})
		return
	}

	if req.Action != "detach" {
		web.WriteJSON(w, http.StatusNotImplemented, map[string]string{
			"error": "Only the 'detach' bulk action is currently available via the API; use the web UI for update/backup/delete.",
		})
		return
	}

	results := make([]bulkResult, 0, len(req.Sites))
	for _, item := range req.Sites {
		// check ownership of the row's own site_name, the client's site_name can't be trusted to match the id
		var siteName string
		if scanErr := a.DB.QueryRowContext(ctx, "SELECT site_name FROM sites WHERE id = ?", item.ID).Scan(&siteName); scanErr != nil {
			results = append(results, bulkResult{SiteName: item.SiteName, OK: false, Message: "No data found for the provided site ID"})
			continue
		}
		item.SiteName = siteName
		domainRoot, _ := splitDomainAndFolder(siteName)
		if !a.CheckDomainBelongsToUser(ctx, userID, domainRoot) {
			results = append(results, bulkResult{SiteName: item.SiteName, OK: false, Message: "You do not own this domain."})
			continue
		}
		if _, delErr := a.DB.ExecContext(ctx, "DELETE FROM sites WHERE id = ?", item.ID); delErr != nil {
			results = append(results, bulkResult{SiteName: item.SiteName, OK: false, Message: "An error occurred during detachment."})
			continue
		}
		_ = a.Cache.Delete(ctx, "get_user_websites:"+strconv.Itoa(userID))
		results = append(results, bulkResult{SiteName: item.SiteName, OK: true, Message: "Detached successfully!"})
	}

	web.WriteJSON(w, http.StatusOK, map[string]any{"results": results})
}
