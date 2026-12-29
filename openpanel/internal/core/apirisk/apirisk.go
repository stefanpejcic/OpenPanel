// Package apirisk sorts /api/ routes into read, change and destructive, shared by the AI assistant and scoped MCP tokens.
package apirisk

import (
	"encoding/json"
	"net/http"
	"regexp"
	"strings"
	"sync"

	"gist.github.com/stefanpejcic/openpanel/internal/core/apidocs"
)

type Risk string

const (
	Read        Risk = "read"
	Change      Risk = "change"
	Destructive Risk = "destructive"
)

var destructivePathRE = regexp.MustCompile(`(?i)kill|stop|suspend|restore|reset|restart|delete|remove|password|/raw|import|/mysql$|/webserver$|/image$|vhost|webserver-conf|/ini$|configuration|detach|edit-file|rename|/move$|permissions|extract|wp-cli|bulk|resources|timezone|/default$|docroot|/dns$|/secure$|/destination$|/settings$|/remote-access$|/cache/[a-z]+$|/services/<|/extensions$|website-builder/<|/containers/<service>$`)

var destructiveDescRE = regexp.MustCompile(`(?i)\b(wipes?|uninstall|deletes?|removes?|drops? (database|user)|overwrites?|restarts?|recreates?|kills?|disable|password)\b`)

// wpCLIWritePath is the one GET route that also changes things, depending on its action
const wpCLIWritePath = "/api/sites/wp-cli/"

// wpCLIWriteActions are the actions of GET /api/sites/wp-cli/<action> that change the site
var wpCLIWriteActions = map[string]bool{
	"update_debug": true, "update_site_information": true, "update_now": true, "update_update_preferences": true,
}

// wpCLIPostPath runs the wp-cli action named at its end, some of them only list things
const wpCLIPostPath = "/api/wp-cli/"

// wpCLIPostReads are the actions of POST /api/wp-cli/<action> that change nothing
var wpCLIPostReads = map[string]bool{
	"core_update_check": true, "list_plugins": true, "list_themes": true,
}

// PerCall is true for the routes whose risk hangs on the action in the path, ForRequest tells those apart for each request
func PerCall(method, path string) bool {
	return (method == http.MethodGet && path == wpCLIWritePath+"<action>") || (method == http.MethodPost && path == wpCLIPostPath+"<action>")
}

// readOnlyPosts take a body but only look things up, so they count as reads
var readOnlyPosts = map[string]bool{
	"/api/deploy/detect":                   true,
	"/api/helpers/check-file-exists":       true,
	"/api/helpers/detect-git-startup-file": true,
}

// Classify takes a documented route path (with <param> placeholders) and its description
func Classify(method, path, desc string) Risk {
	if method == http.MethodPost && readOnlyPosts[path] {
		return Read
	}
	// without the action we can't tell, so the whole route counts as a change
	if method == http.MethodGet && path == wpCLIWritePath+"<action>" {
		return Change
	}
	// a GET, but it adds the sites it finds
	if path == "/api/wordpress/scan" {
		return Change
	}
	switch method {
	case http.MethodGet, http.MethodHead:
		return Read
	case http.MethodDelete:
		return Destructive
	}
	if destructivePathRE.MatchString(path) || destructiveDescRE.MatchString(desc) {
		return Destructive
	}
	return Change
}

var (
	docOnce  sync.Once
	docRisks map[string]Risk
)

var docParamRE = regexp.MustCompile(`<[^<>]+>`)
var muxParamRE = regexp.MustCompile(`\{[^{}]+\}`)

// ExposesSecrets is true for reads that hand back credentials: a site's database password or a phpMyAdmin autologin link
func ExposesSecrets(r *http.Request) bool {
	return SecretRoute(r.Method, r.URL.Path)
}

// SecretRoute is ExposesSecrets for a method and path, works on documented paths with <param> placeholders too
func SecretRoute(method, path string) bool {
	if method != http.MethodGet && method != http.MethodHead {
		return false
	}
	return path == "/api/phpmyadmin" || (strings.HasPrefix(path, "/api/sites/") && strings.HasSuffix(path, "/wp-info"))
}

// docKey makes "GET /api/x/<int:id>" and the mux pattern "GET /api/x/{id}" compare equal
func docKey(method, path string) string {
	return method + " " + muxParamRE.ReplaceAllString(docParamRE.ReplaceAllString(path, "{}"), "{}")
}

func loadDocRisks() map[string]Risk {
	docOnce.Do(func() {
		docRisks = map[string]Risk{}
		var groups []struct {
			Endpoints []struct {
				Method      string `json:"method"`
				Path        string `json:"path"`
				Description string `json:"description"`
			} `json:"endpoints"`
		}
		if err := json.Unmarshal(apidocs.EndpointsJSON, &groups); err != nil {
			return
		}
		for _, g := range groups {
			for _, ep := range g.Endpoints {
				docRisks[docKey(ep.Method, ep.Path)] = Classify(ep.Method, ep.Path, ep.Description)
			}
		}
	})
	return docRisks
}

// ForRequest classifies a live request by the mux pattern it matched, falling back to its URL path for undocumented routes
func ForRequest(r *http.Request) Risk {
	if r.Method == http.MethodGet && strings.HasPrefix(r.URL.Path, wpCLIWritePath) {
		if wpCLIWriteActions[strings.TrimPrefix(r.URL.Path, wpCLIWritePath)] {
			return Change
		}
		return Read
	}
	if r.Method == http.MethodPost && wpCLIPostReads[strings.TrimPrefix(r.URL.Path, wpCLIPostPath)] {
		return Read
	}
	if pattern := r.Pattern; pattern != "" {
		path := pattern
		if i := strings.IndexByte(pattern, ' '); i != -1 {
			path = pattern[i+1:]
		}
		if risk, ok := loadDocRisks()[docKey(r.Method, path)]; ok {
			return risk
		}
		// the pattern keeps {param} names, which the regexes treat like the docs' <param>
		return Classify(r.Method, muxParamRE.ReplaceAllStringFunc(path, func(s string) string { return "<" + strings.Trim(s, "{}.") + ">" }), "")
	}
	return Classify(r.Method, r.URL.Path, "")
}
