package phpsnuffleupagus

import (
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/php"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

var page = web.LoadPage("php/_shared.html", "php/snuffleupagus.html")

// hitsWindow is how far back the pages look, podman logs rarely go further anyway
const hitsWindow = 7 * 24 * time.Hour

// Rule is one of our rules as the page lists it
type Rule struct {
	Name   string `json:"name"`
	Raw    string `json:"raw"`
	Server bool   `json:"server,omitempty"` // added by the admin in rules.d, applies in Block mode only
}

var aliasRE = regexp.MustCompile(`\.alias\("([^"]+)"\)`)

// OurRules is what the user's PHP is checked against: the admin's drops from rules.d, then enforce.rules, one row per alias
func OurRules() []Rule {
	var rules []Rule
	files, _ := filepath.Glob(sharedDir + "/rules.d/*.rules")
	for _, f := range files {
		rules = addRules(rules, f, true)
	}
	return addRules(rules, sharedDir+"/"+ModeBlock+".rules", false)
}

func addRules(rules []Rule, file string, server bool) []Rule {
	b, err := os.ReadFile(file)
	if err != nil {
		return rules
	}
	for _, line := range strings.Split(string(b), "\n") {
		line = strings.TrimSpace(line)
		if !strings.HasPrefix(line, "sp.") || strings.HasPrefix(line, "sp.log_media") {
			continue
		}
		// the admin's .allow() lines only switch ours off, they aren't checks
		if server && !strings.Contains(line, ".drop()") {
			continue
		}
		name := line
		if m := aliasRE.FindStringSubmatch(line); m != nil {
			name = m[1]
		} else if strings.HasPrefix(line, "sp.eval_blacklist") {
			name = EvalRule
		}
		// rules sharing an alias are one row, with every line of them
		if i := slices.IndexFunc(rules, func(r Rule) bool { return r.Name == name && r.Server == server }); i >= 0 {
			rules[i].Raw += "\n" + line
			continue
		}
		rules = append(rules, Rule{Name: name, Raw: line, Server: server})
	}
	return rules
}

// VersionRow is one line of the overview table
type VersionRow struct {
	State
	Hits int
}

// PageData is php/snuffleupagus.html's template context
type PageData struct {
	web.LayoutData
	Version   string
	Litespeed bool
	Rows      []VersionRow
	State     State
	Rules     []Rule
	UserRules string
	Hits      []Hit
}

func versionFromSegment(seg string) string { return strings.TrimPrefix(seg, "php") }

func handleOverview(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	layout, _, err := web.BuildLayoutData(a, w, r, "PHP Snuffleupagus")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	data := PageData{LayoutData: layout, Litespeed: Litespeed(userContext)}
	if !data.Litespeed {
		versions := php.FetchPHPVersions(ctx, a, userContext)
		data.Hits = Hits(ctx, a, userID, userContext, versions, time.Now().Add(-hitsWindow))
		counts := map[string]int{}
		for _, h := range data.Hits {
			counts[h.Version]++
		}
		for _, v := range versions {
			st := State{Version: v, Supported: Supported(v)}
			st.Enabled, st.Mode = ComposeState(userContext, v)
			data.Rows = append(data.Rows, VersionRow{State: st, Hits: counts[v]})
		}
		if len(data.Hits) > 50 {
			data.Hits = data.Hits[:50]
		}
	}
	if err := page.Render(w, http.StatusOK, data); err != nil {
		log.Printf("PHP SNUFFLEUPAGUS - overview render error: %v", err)
	}
}

func handleVersion(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, username, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	version := versionFromSegment(r.PathValue("phpversion"))
	back := "/php/php" + version + "/snuffleupagus"
	if !versionRE.MatchString(version) || !php.UsableVersion(ctx, a, userContext, version) || Litespeed(userContext) {
		web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "Invalid or unavailable PHP version."), "/php/snuffleupagus")
		return
	}

	if r.Method == http.MethodPost {
		_ = r.ParseForm()
		msg, err := apply(r, userContext, version)
		var re *RulesError
		switch {
		case errors.As(err, &re):
			web.Flash(a, w, r, "error", web.Tr(a, r, "Rules not saved, there is an error in them: %(error)s", "error", re.Msg))
		case err != nil:
			web.Flash(a, w, r, "error", web.Tr(a, r, err.Error()))
		default:
			_ = logger.RecordUserAction(a.Config, username, msg.english(), reqip.ClientIP(r))
			web.Flash(a, w, r, "success", web.Tr(a, r, msg.text, msg.kv...))
			if msg.warn != nil {
				web.Flash(a, w, r, "warning", web.Tr(a, r, msg.warn.text, msg.warn.kv...))
			}
		}
		http.Redirect(w, r, back, http.StatusFound)
		return
	}

	layout, _, err := web.BuildLayoutData(a, w, r, "PHP "+version+" Snuffleupagus")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	data := PageData{
		LayoutData: layout, Version: version,
		State: GetState(ctx, userContext, version), Rules: OurRules(), UserRules: UserRules(userContext, version),
	}
	if data.State.Enabled {
		data.Hits = Hits(ctx, a, userID, userContext, []string{version}, time.Now().Add(-hitsWindow))
	}
	if err := page.Render(w, http.StatusOK, data); err != nil {
		log.Printf("PHP SNUFFLEUPAGUS - version render error: %v", err)
	}
}

// message is a translatable text with its %(name)s values
type message struct {
	text string
	kv   []any
	warn *message
}

func msg(text string, kv ...any) message { return message{text: text, kv: kv} }

// english fills the placeholders without translating, for the activity log
func (m message) english() string {
	s := m.text
	for i := 0; i+1 < len(m.kv); i += 2 {
		s = strings.ReplaceAll(s, "%("+fmt.Sprint(m.kv[i])+")s", fmt.Sprint(m.kv[i+1]))
	}
	return s
}

// withSlowWarning adds a warning for rules that make Snuffleupagus check every function call, they're saved anyway since virtual patching a plugin needs them for a while
func withSlowWarning(m message, slow []string) message {
	if len(slow) > 0 {
		w := msg("Because of these rules Snuffleupagus checks every PHP function call, which made WordPress about 2x slower in our tests: %(rules)s. Keep them only while you need them.", "rules", strings.Join(slow, ", "))
		m.warn = &w
	}
	return m
}

// apply runs one form action
func apply(r *http.Request, userContext, version string) (message, error) {
	ctx := r.Context()
	switch r.Form.Get("action") {
	case "enable", "mode":
		mode := r.Form.Get("mode")
		if mode != ModeBlock {
			mode = ModeLog
		}
		if err := SetMode(ctx, userContext, version, mode); err != nil {
			return message{}, err
		}
		if mode == ModeBlock {
			return msg("Snuffleupagus is blocking dangerous calls on PHP %(version)s.", "version", version), nil
		}
		return msg("Snuffleupagus is logging dangerous calls on PHP %(version)s, nothing is blocked.", "version", version), nil
	case "disable":
		if err := SetMode(ctx, userContext, version, ""); err != nil {
			return message{}, err
		}
		return msg("Snuffleupagus turned off for PHP %(version)s.", "version", version), nil
	case "rules":
		slow, err := SaveUserRules(ctx, userContext, version, r.Form.Get("rules"))
		if err != nil {
			return message{}, err
		}
		return withSlowWarning(msg("Snuffleupagus rules for PHP %(version)s saved and applied.", "version", version), slow), nil
	case "allow":
		fn, file := r.Form.Get("function"), r.Form.Get("file")
		slow, err := AllowFile(ctx, userContext, version, fn, file)
		if err != nil {
			return message{}, err
		}
		return withSlowWarning(msg("%(file)s is now allowed to call %(function)s() on PHP %(version)s.", "file", file, "function", fn, "version", version), slow), nil
	}
	return message{}, errors.New("unknown action")
}

// handleSite is the Site Manager card's data: the site's PHP version, its state and what was caught in that site's files
func handleSite(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": "internal error"})
		return
	}
	domain := r.URL.Query().Get("domain")
	domains, _ := a.AllDomainsForUser(ctx, userID)
	var site *appctx.Domain
	for i := range domains {
		if domains[i].DomainURL == domain {
			site = &domains[i]
		}
	}
	if site == nil {
		web.WriteJSON(w, http.StatusNotFound, map[string]string{"error": "domain not found"})
		return
	}
	out := map[string]any{"php_version": site.PHPVersion, "available": !Litespeed(userContext), "hits": []Hit{}}
	if Litespeed(userContext) || !versionRE.MatchString(site.PHPVersion) {
		web.WriteJSON(w, http.StatusOK, out)
		return
	}
	st := State{Version: site.PHPVersion, Supported: Supported(site.PHPVersion)}
	st.Enabled, st.Mode = ComposeState(userContext, site.PHPVersion)
	out["state"] = st
	if st.Enabled {
		var mine []Hit
		for _, h := range Hits(ctx, a, userID, userContext, []string{site.PHPVersion}, time.Now().Add(-hitsWindow)) {
			if h.Domain == domain {
				mine = append(mine, h)
			}
		}
		out["total"] = len(mine)
		if len(mine) > 10 {
			mine = mine[:10]
		}
		out["hits"] = nonNil(mine)
	}
	web.WriteJSON(w, http.StatusOK, out)
}
