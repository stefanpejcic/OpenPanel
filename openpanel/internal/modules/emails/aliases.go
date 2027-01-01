package emails

import (
	"context"
	"encoding/json"
	"net/http"
	"net/url"
	"os/exec"
	"path/filepath"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/validators"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// AliasEntry is one parsed alias source -> targets mapping.
type AliasEntry struct {
	Source  string
	Targets []string
}

// a var so tests can point it at a scratch dir
var aliasesUsersDir = "/etc/openpanel/openpanel/core/users/"

func aliasesCacheFile(username string) string {
	return aliasesUsersDir + username + "/aliases.yml"
}

// readAliasesFile parses the cached aliases.yml, keeping only entries whose source domain belongs to userDomains.
func readAliasesFile(username string, userDomains map[string]bool) []AliasEntry {
	data, err := tenantfs.ReadFile(aliasesCacheFile(username))
	if err != nil {
		return nil
	}
	var aliases []AliasEntry
	for _, rawLine := range strings.Split(string(data), "\n") {
		line := strings.TrimSpace(rawLine)
		if !strings.HasPrefix(line, "*") {
			continue
		}
		parts := strings.Fields(strings.TrimLeft(line, "* "))
		if len(parts) < 2 {
			continue
		}
		source := parts[0]
		targets := strings.Split(parts[1], ",")
		sourceDomain := ""
		if _, d, ok := strings.Cut(source, "@"); ok {
			sourceDomain = d
		}
		if userDomains[sourceDomain] {
			aliases = append(aliases, AliasEntry{Source: source, Targets: targets})
		}
	}
	return aliases
}

// GetAliasList returns the user's alias list, cached 1h; the cache is (re)populated from `opencli` on first access
func GetAliasList(ctx context.Context, a *appctx.App, userID int, username string, userDomains map[string]bool) []AliasEntry {
	mu := listLock("alias:" + username)
	mu.RLock()
	defer mu.RUnlock()
	result, err := cache.Memoize(ctx, a.Cache, "alias_list:"+username, time.Hour, func() ([]AliasEntry, error) {
		_, stale := staleLists.Load("alias:" + username)
		if _, err := tenantfs.Stat(aliasesCacheFile(username)); err != nil || stale {
			if err := refreshAliases(ctx, a, userID, username); err != nil {
				return nil, err
			}
		}
		return readAliasesFile(username, userDomains), nil
	})
	if err != nil {
		// not cached, the next page load tries again
		result = readAliasesFile(username, userDomains)
	}
	// no aliases is [] in the API, not null
	if result == nil {
		result = []AliasEntry{}
	}
	return result
}

// InvalidateAliasCache re-imports the alias list from `opencli` and drops the cached one.
func InvalidateAliasCache(ctx context.Context, a *appctx.App, userID int, username string) {
	ctx = context.WithoutCancel(ctx)
	mu := listLock("alias:" + username)
	mu.Lock()
	defer mu.Unlock()
	_ = refreshAliases(ctx, a, userID, username)
	_ = a.Cache.Delete(ctx, "alias_list:"+username)
}

// refreshAliases imports the list again, one that failed is marked so the next read imports it instead of trusting the old file
func refreshAliases(ctx context.Context, a *appctx.App, userID int, username string) error {
	domains, err := a.AllDomainsForUser(ctx, userID)
	if err == nil {
		err = ImportUserAliases(username, domainSet(domains))
	}
	return markList("alias:"+username, err)
}

// ImportUserAliases rewrites the user's cached aliases.yml from `opencli email-setup alias list`, keeping only aliases whose source domain is in userDomains
func ImportUserAliases(currentUsername string, userDomains map[string]bool) error {
	path := aliasesCacheFile(currentUsername)
	out, err := mailList(context.Background(), "alias")
	if err != nil {
		return err
	}

	var filtered []string
	for _, line := range strings.Split(string(out), "\n") {
		if !strings.HasPrefix(line, "*") {
			continue
		}
		parts := strings.Fields(strings.TrimLeft(line, "* "))
		if len(parts) == 0 {
			continue
		}
		source := parts[0]
		sourceDomain := ""
		if _, d, ok := strings.Cut(source, "@"); ok {
			sourceDomain = d
		}
		if userDomains[sourceDomain] {
			filtered = append(filtered, line)
		}
	}

	_ = tenantfs.MkdirAll(filepath.Dir(path), 0o755)
	return tenantfs.WriteFile(path, []byte(strings.Join(filtered, "\n")+"\n"), 0o644)
}

// routes

// handleAliases lists all aliases for the current user's domains.
func handleAliases(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	_, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	domains, _ := a.AllDomainsForUser(ctx, userID)
	userDomains := domainSet(domains)

	aliasList := GetAliasList(ctx, a, userID, currentUsername, userDomains)

	if r.URL.Query().Get("output") == "json" {
		web.WriteJSON(w, http.StatusOK, map[string]any{"aliases": aliasList})
		return
	}

	renderAliasesPage(a, w, r, aliasList, domains)
}

// handleAliasDetail dispatches GET/POST/DELETE /emails/aliases/{email}.
func handleAliasDetail(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	email := r.PathValue("email")
	if !isValidEmail(email) {
		http.Error(w, "Invalid email format", http.StatusBadRequest)
		return
	}

	userID, _ := auth.UserID(r)
	_, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	domains, _ := a.AllDomainsForUser(ctx, userID)
	userDomains := domainSet(domains)

	_, domain, _ := strings.Cut(email, "@")
	if !userDomains[domain] {
		http.Error(w, "You do not own this domain.", http.StatusForbidden)
		return
	}

	switch r.Method {
	case http.MethodGet:
		getAlias(a, w, r, email, userID, currentUsername, userDomains)
	case http.MethodPost:
		postAlias(a, w, r, email, userID, currentUsername)
	case http.MethodDelete:
		deleteAlias(a, w, r, email, userID, currentUsername, userDomains)
	}
}

func getAlias(a *appctx.App, w http.ResponseWriter, r *http.Request, email string, userID int, currentUsername string, userDomains map[string]bool) {
	ctx := r.Context()
	aliasList := GetAliasList(ctx, a, userID, currentUsername, userDomains)
	var entry *AliasEntry
	for i := range aliasList {
		if aliasList[i].Source == email {
			entry = &aliasList[i]
			break
		}
	}

	if r.URL.Query().Get("output") == "json" {
		targets := []string{}
		if entry != nil {
			targets = entry.Targets
		}
		web.WriteJSON(w, http.StatusOK, map[string]any{"source": email, "targets": targets})
		return
	}

	renderAliasDetailPage(a, w, r, email, entry)
}

func postAlias(a *appctx.App, w http.ResponseWriter, r *http.Request, email string, userID int, currentUsername string) {
	ctx := r.Context()
	_ = r.ParseForm()
	target := strings.TrimSpace(r.Form.Get("target"))

	if target == "" || !isValidEmail(target) {
		web.FlashRedirect(a, w, r, "error", "Error: a valid target email address is required.", "/emails/aliases/"+email)
		return
	}

	out, err := exec.CommandContext(ctx, "opencli", "email-setup", "alias", "add", email, target).CombinedOutput()
	if err != nil {
		web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "Error adding alias: %(output)s", "output", strings.TrimSpace(string(out))), "/emails/aliases/"+email)
		return
	}

	ipAddress := reqip.ClientIP(r)
	_ = logger.RecordUserAction(a.Config, currentUsername, "added alias "+email+" -> "+target, ipAddress)
	InvalidateAliasCache(ctx, a, userID, currentUsername)
	web.FlashRedirect(a, w, r, "success", web.Tr(a, r, "Alias %(email)s → %(target)s added successfully.", "email", email, "target", target), "/emails/aliases/"+email)
}

func deleteAlias(a *appctx.App, w http.ResponseWriter, r *http.Request, email string, userID int, currentUsername string, userDomains map[string]bool) {
	ctx := r.Context()

	var target string
	var deleteAll bool

	if strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") {
		var body struct {
			Target    string `json:"target"`
			DeleteAll bool   `json:"delete_all"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		target = strings.TrimSpace(body.Target)
		deleteAll = body.DeleteAll
	} else {
		_ = r.ParseForm()
		target = strings.TrimSpace(r.Form.Get("target"))
	}

	if deleteAll {
		aliasList := GetAliasList(ctx, a, userID, currentUsername, userDomains)
		var entry *AliasEntry
		for i := range aliasList {
			if aliasList[i].Source == email {
				entry = &aliasList[i]
				break
			}
		}
		if entry != nil {
			for _, t := range entry.Targets {
				if out, err := exec.CommandContext(ctx, "opencli", "email-setup", "alias", "del", email, t).CombinedOutput(); err != nil {
					web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "Error deleting alias %(email)s -> %(target)s: %(output)s", "email", email, "target", t, "output", strings.TrimSpace(string(out))), "/emails/aliases")
					return
				}
			}
		}
		ipAddress := reqip.ClientIP(r)
		_ = logger.RecordUserAction(a.Config, currentUsername, "deleted alias "+email, ipAddress)
		InvalidateAliasCache(ctx, a, userID, currentUsername)
		web.FlashRedirect(a, w, r, "success", web.Tr(a, r, "Alias %(email)s deleted successfully.", "email", email), "/emails/aliases")
		return
	}

	if target == "" || !isValidEmail(target) {
		web.WriteJSON(w, http.StatusBadRequest, map[string]any{"error": web.Tr(a, r, "A valid target email address is required.")})
		return
	}

	_, _ = exec.CommandContext(ctx, "opencli", "email-setup", "alias", "del", email, target).CombinedOutput()

	ipAddress := reqip.ClientIP(r)
	_ = logger.RecordUserAction(a.Config, currentUsername, "deleted alias "+email+" -> "+target, ipAddress)
	InvalidateAliasCache(ctx, a, userID, currentUsername)
	web.WriteJSON(w, http.StatusOK, map[string]any{"success": true})
}

// create alias (new source address)

// handleAliasNew opens the create sheet on GET and adds the alias on POST
func handleAliasNew(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	_, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	if r.Method != http.MethodPost {
		if !hasAliasSheet(r) {
			domains, _ := a.AllDomainsForUser(ctx, userID)
			renderAliasNewPage(a, w, r, domains)
			return
		}
		http.Redirect(w, r, aliasSheetURL(r.URL.Query().Get("domain"), ""), http.StatusFound)
		return
	}

	_ = r.ParseForm()
	username := strings.TrimSpace(r.Form.Get("username"))
	domain := strings.TrimSpace(r.Form.Get("domain"))
	target := strings.TrimSpace(r.Form.Get("target"))
	back := aliasSheetURL(domain, username)
	if !hasAliasSheet(r) {
		back = "/emails/aliases/new"
	}

	var missing []string
	if username == "" {
		missing = append(missing, "username")
	}
	if domain == "" {
		missing = append(missing, "domain")
	}
	if target == "" {
		missing = append(missing, "target")
	}
	if len(missing) > 0 {
		for _, field := range missing {
			web.Flash(a, w, r, "error", web.Tr(a, r, "Error: %(field)s not provided.", "field", field))
		}
		http.Redirect(w, r, back, http.StatusFound)
		return
	}

	if !a.CheckExactDomainBelongsToUser(ctx, userID, domain) {
		http.Error(w, "You do not own this domain.", http.StatusForbidden)
		return
	}

	domains, _ := a.AllDomainsForUser(ctx, userID)
	existing := GetAliasList(ctx, a, userID, currentUsername, domainSet(domains))
	if msg := aliasProblem(username, domain, target, existing); msg != "" {
		web.FlashRedirect(a, w, r, "error", web.Tr(a, r, msg, "source", username+"@"+domain), back)
		return
	}

	source := username + "@" + domain

	out, cmdErr := exec.CommandContext(ctx, "opencli", "email-setup", "alias", "add", source, target).CombinedOutput()
	if cmdErr != nil {
		web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "Error creating alias: %(output)s", "output", strings.TrimSpace(string(out))), back)
		return
	}

	ipAddress := reqip.ClientIP(r)
	_ = logger.RecordUserAction(a.Config, currentUsername, "created alias "+source+" -> "+target, ipAddress)
	InvalidateAliasCache(ctx, a, userID, currentUsername)
	web.FlashRedirect(a, w, r, "success", web.Tr(a, r, "Alias %(source)s → %(target)s created successfully.", "source", source, "target", target), "/emails/aliases")
}

// aliasProblem is the create sheet's checks, "" when the alias can be added; msg may use %(source)s
func aliasProblem(username, domain, target string, existing []AliasEntry) string {
	if len(username) > 60 || !validators.IsValidEmailUsername(username) {
		return "Username can only contain letters, numbers, and . _ % + - (no @), up to 60 characters."
	}
	if len(target) > 254 || !isValidEmail(target) {
		return "Error: target must be a valid email address."
	}
	source := strings.ToLower(username + "@" + domain)
	if strings.ToLower(target) == source {
		return "An alias can't forward to itself."
	}
	for _, e := range existing {
		if strings.ToLower(e.Source) == source {
			return "Alias %(source)s already exists. Add the destination from its Manage page instead."
		}
	}
	return ""
}

// hasAliasSheet says if the theme's aliases page creates aliases in a sheet, the built-in page links to a form of its own
func hasAliasSheet(r *http.Request) bool { return web.PageHas(r, "emails/aliases.html", "alias-new") }

// aliasSheetURL is the aliases list with the create sheet open, prefilled after a rejected submit
func aliasSheetURL(domain, username string) string {
	q := url.Values{"new": {"1"}}
	if domain != "" {
		q.Set("domain", domain)
	}
	if username != "" {
		q.Set("username", username)
	}
	return "/emails/aliases?" + q.Encode()
}

// delete alias page (confirmation view)

// handleAliasDeletePage renders the alias deletion confirmation view, either for a single alias or the full list
func handleAliasDeletePage(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	_, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	email := r.PathValue("email")
	var aliasList []AliasEntry
	if email == "" {
		domains, _ := a.AllDomainsForUser(ctx, userID)
		aliasList = GetAliasList(ctx, a, userID, currentUsername, domainSet(domains))
	} else if !isValidEmail(email) {
		http.Error(w, "Invalid email format", http.StatusBadRequest)
		return
	}

	renderAliasDeletePage(a, w, r, email, aliasList)
}
