package php

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"path"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"syscall"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/dbtuning"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/webserver"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// mergeMaxDomains is how many domains a PHP version can have and still be worth emptying
const mergeMaxDomains = 3

// mergeListed is how many php.ini values or extensions a note names before it says how many more there are
const mergeListed = 5

// CronJobsLeft says if an active cron job would still need container after domains move off it, crons sets it
var CronJobsLeft = func(userContext, container string, domains []appctx.Domain) bool { return false }

// siteNeeds is what the apps of one domain say about the PHP version they run on
type siteNeeds struct {
	Min         []string // lowest versions WordPress, its plugins and themes ask for
	Constraints []string // composer php constraints, all have to match
	WordPress   []string // installed WordPress versions
}

func (n siteNeeds) known() bool { return len(n.Min)+len(n.Constraints)+len(n.WordPress) > 0 }

// wordPressForPHP is the first WordPress release that supports each PHP version
var wordPressForPHP = map[string]string{"8.0": "5.6", "8.1": "5.9", "8.2": "6.1", "8.3": "6.4", "8.4": "6.7", "8.5": "6.9"}

func (n siteNeeds) allows(version string) bool {
	for _, m := range n.Min {
		if versionLess(version, majorMinorOf(m)) {
			return false
		}
	}
	for _, c := range n.Constraints {
		if !composerAllows(c, version) {
			return false
		}
	}
	for _, wp := range n.WordPress {
		if strings.HasPrefix(version, "7.") {
			continue
		}
		if first, ok := wordPressForPHP[version]; !ok || versionLess(wp, first) {
			return false
		}
	}
	return true
}

func majorMinorOf(v string) string {
	parts := strings.SplitN(v, ".", 3)
	if len(parts) < 2 {
		return parts[0] + ".0"
	}
	return parts[0] + "." + parts[1]
}

// phpMerge moves every domain of From to To so From's container isn't needed
type phpMerge struct {
	From, To string
	Domains  []string
}

func (m phpMerge) major() bool {
	from, _ := parseMajorMinor(m.From)
	to, _ := parseMajorMinor(m.To)
	return from != to
}

func (m phpMerge) older() bool { return versionLess(m.To, m.From) }

// mergeFacts is what planPHPMerges chooses from, a nil func skips that check
type mergeFacts struct {
	Rows      []PHPDomainRow
	Default   string
	Installed []string
	API       map[string]VersionInfo
	Running   func(version string) bool
	CronsLeft func(version string, domains []string) bool
	Needs     func(domain string, older bool) siteNeeds
}

// planPHPMerges finds versions with few domains that can all move to the nearest supported version the account already runs
func planPHPMerges(f mergeFacts) []phpMerge {
	byVersion := map[string][]string{}
	for _, row := range f.Rows {
		if row.PHPVersion != "/" {
			byVersion[row.PHPVersion] = append(byVersion[row.PHPVersion], row.DomainURL)
		}
	}
	var used []string
	for v := range byVersion {
		if f.Running == nil || f.Running(v) {
			used = append(used, v)
		}
	}
	sortVersionsDesc(used)
	slices.Reverse(used)

	supported := func(v string) bool {
		info, ok := f.API[v]
		return ok && !info.IsEOLVersion && !info.IsFutureVersion && !info.IsNextVersion &&
			(info.IsLatestVersion || info.IsSecureVersion) && slices.Contains(f.Installed, v)
	}

	var merges []phpMerge
	target, emptied := map[string]bool{}, map[string]bool{}
	for i, from := range used {
		domains := byVersion[from]
		// the default version keeps running without domains, so emptying it saves nothing
		if from == f.Default || target[from] || len(domains) > mergeMaxDomains {
			continue
		}
		var newer, older []string
		for _, v := range used[i+1:] {
			if supported(v) {
				newer = append(newer, v)
			}
		}
		for j := i - 1; j >= 0; j-- {
			if v := used[j]; supported(v) && !emptied[v] && !(phpMerge{From: from, To: v}).major() {
				older = append(older, v)
			}
		}
		choices, down := newer, false
		if len(newer) == 0 {
			choices, down = older, true
		}
		if len(choices) == 0 || (f.CronsLeft != nil && f.CronsLeft(from, domains)) {
			continue
		}
		var needs []siteNeeds
		if f.Needs != nil {
			for _, d := range domains {
				needs = append(needs, f.Needs(d, down))
			}
		}
		for _, to := range choices {
			if slices.ContainsFunc(needs, func(n siteNeeds) bool { return !n.allows(to) }) {
				continue
			}
			merges = append(merges, phpMerge{From: from, To: to, Domains: domains})
			target[to], emptied[from] = true, true
			break
		}
	}
	return merges
}

var (
	composerPartRE   = regexp.MustCompile(`^(\^|~|>=|<=|>|<|!=|==|=)?\s*v?(\d+)(?:\.(\d+|[*xX]))?(?:\.(\d+|[*xX]))?(?:\.\d+)?(?:-[A-Za-z0-9.]+)?(?:@\w+)?$`)
	composerSpaceRE  = regexp.MustCompile(`(\^|~|>=|<=|>|<|!=|==|=)\s+`)
	composerHyphenRE = regexp.MustCompile(`^\s*(\S+)\s+-\s+(\S+)\s*$`)
)

// composerAllows says if the newest patch of a major.minor PHP version matches a composer constraint, one it can't read never matches
func composerAllows(constraint, version string) bool {
	maj, min := parseMajorMinor(version)
	have := [3]int{maj, min, 99}
	for _, alt := range strings.Split(strings.ReplaceAll(constraint, "||", "|"), "|") {
		if m := composerHyphenRE.FindStringSubmatch(alt); m != nil {
			// 7.4 - 8.2 includes all of 8.2
			upper := "<=" + m[2]
			if strings.Count(m[2], ".") < 2 {
				upper = "~" + majorMinorOf(m[2]) + ".0"
				if versionLess(version, majorMinorOf(m[2])) {
					upper = "*"
				}
			}
			alt = ">=" + m[1] + " " + upper
		}
		parts := strings.FieldsFunc(composerSpaceRE.ReplaceAllString(alt, "$1"), func(r rune) bool { return r == ' ' || r == ',' })
		if len(parts) > 0 && !slices.ContainsFunc(parts, func(p string) bool { return !composerPartAllows(p, have) }) {
			return true
		}
	}
	return false
}

func composerPartAllows(part string, have [3]int) bool {
	if part == "*" {
		return true
	}
	m := composerPartRE.FindStringSubmatch(part)
	if m == nil {
		return false
	}
	var want [3]int
	given := 0
	for i, s := range m[2:5] {
		if s == "" || strings.ContainsAny(s, "*xX") {
			break
		}
		want[i], _ = strconv.Atoi(s)
		given++
	}
	cmp := slices.Compare(have[:], want[:])
	switch m[1] {
	case ">=":
		return cmp >= 0
	case ">":
		return cmp > 0
	case "<":
		return cmp < 0
	case "<=":
		return cmp <= 0
	case "!=":
		return cmp != 0
	case "^":
		return cmp >= 0 && have[0] == want[0]
	case "~":
		// ~8.1 allows 8.x, ~8.1.0 only 8.1.x
		return cmp >= 0 && slices.Equal(have[:max(given-1, 1)], want[:max(given-1, 1)])
	}
	return slices.Equal(have[:given], want[:given])
}

const (
	maxManifestSize = 1 << 20
	maxLockSize     = 8 << 20
	maxHeaderSize   = 8 << 10
	maxAddons       = 200
)

// readUnder reads up to max bytes of a regular file, O_NONBLOCK so a fifo in the docroot can't stall the page
func readUnder(p string, max int64) []byte {
	f, err := tenantfs.OpenFile(p, os.O_RDONLY|syscall.O_NONBLOCK, 0)
	if err != nil {
		return nil
	}
	defer f.Close()
	if fi, err := f.Stat(); err != nil || !fi.Mode().IsRegular() {
		return nil
	}
	data, _ := io.ReadAll(io.LimitReader(f, max))
	return data
}

var (
	wpVersionRE     = regexp.MustCompile(`\$wp_version\s*=\s*'([0-9]+\.[0-9]+)`)
	wpRequiredPHPRE = regexp.MustCompile(`\$required_php_version\s*=\s*'([0-9][0-9.]*)'`)
	requiresPHPRE   = regexp.MustCompile(`(?mi)^[ \t/*#@]*Requires PHP:\s*([0-9][0-9.]*)`)
)

// readSiteNeeds collects what WordPress and composer say in dirs, plugins and themes only state a minimum so they matter for an older PHP only
func readSiteNeeds(dirs []string, addons bool) siteNeeds {
	var n siteNeeds
	for _, dir := range dirs {
		if v := readUnder(path.Join(dir, "wp-includes/version.php"), 64<<10); v != nil {
			if m := wpVersionRE.FindSubmatch(v); m != nil {
				n.WordPress = append(n.WordPress, string(m[1]))
			}
			if m := wpRequiredPHPRE.FindSubmatch(v); m != nil {
				n.Min = append(n.Min, string(m[1]))
			}
			if addons {
				n.Min = append(n.Min, addonMinimums(path.Join(dir, "wp-content"))...)
			}
		}
		n.Constraints = append(n.Constraints, composerPHP(readUnder(path.Join(dir, "composer.json"), maxManifestSize), readUnder(path.Join(dir, "composer.lock"), maxLockSize))...)
	}
	return n
}

// addonMinimums reads the Requires PHP header of every plugin and theme
func addonMinimums(content string) []string {
	var files []string
	if themes, err := tenantfs.ReadDir(path.Join(content, "themes")); err == nil {
		for _, t := range themes[:min(len(themes), maxAddons)] {
			files = append(files, path.Join(content, "themes", t.Name(), "style.css"))
		}
	}
	if plugins, err := tenantfs.ReadDir(path.Join(content, "plugins")); err == nil {
		for _, p := range plugins[:min(len(plugins), maxAddons)] {
			dir := path.Join(content, "plugins", p.Name())
			if !p.IsDir() {
				files = append(files, dir)
				continue
			}
			inside, _ := tenantfs.ReadDir(dir)
			for _, f := range inside {
				if strings.HasSuffix(f.Name(), ".php") {
					files = append(files, path.Join(dir, f.Name()))
				}
			}
		}
	}
	var out []string
	for _, f := range files {
		if m := requiresPHPRE.FindSubmatch(readUnder(f, maxHeaderSize)); m != nil {
			out = append(out, string(m[1]))
		}
	}
	return out
}

// composerPHP lists the php constraints of composer.json and of every package composer.lock installs
func composerPHP(manifest, lock []byte) []string {
	var out []string
	add := func(raw json.RawMessage) {
		// an empty require is written as [] and has nothing to read
		var req map[string]string
		if json.Unmarshal(raw, &req) == nil && req["php"] != "" && !slices.Contains(out, req["php"]) {
			out = append(out, req["php"])
		}
	}
	var c struct {
		Require json.RawMessage `json:"require"`
	}
	if json.Unmarshal(manifest, &c) == nil {
		add(c.Require)
	}
	var l struct {
		Packages []struct {
			Require json.RawMessage `json:"require"`
		} `json:"packages"`
	}
	if json.Unmarshal(lock, &l) == nil {
		for _, p := range l.Packages {
			add(p.Require)
		}
	}
	return out
}

// siteDirs are the folders of each domain that can hold an app: the docroot, sites in its subfolders and the project above a public folder
func siteDirs(ctx context.Context, a *appctx.App, userID int, userContext string, domains []appctx.Domain) map[string][]string {
	const www = "/var/www/html/"
	root := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/"
	dirs := map[string][]string{}
	docroots := map[string]string{}
	add := func(domain, dir string) {
		if clean := path.Clean(dir); strings.HasPrefix(clean, www) {
			if p := root + strings.TrimPrefix(clean, www); !slices.Contains(dirs[domain], p) {
				dirs[domain] = append(dirs[domain], p)
			}
		}
	}
	for _, d := range domains {
		docroots[d.DomainURL] = d.Docroot
		add(d.DomainURL, d.Docroot)
		if slices.Contains([]string{"public", "web", "pub", "webroot", "public_html"}, path.Base(d.Docroot)) {
			add(d.DomainURL, path.Dir(path.Clean(d.Docroot)))
		}
	}
	rows, err := a.DB.QueryContext(ctx, "SELECT s.site_name, d.domain_url FROM sites s JOIN domains d ON d.domain_id = s.domain_id WHERE d.user_id = ?", userID)
	if err != nil {
		return dirs
	}
	defer rows.Close()
	for rows.Next() {
		var site, domain string
		if rows.Scan(&site, &domain) != nil {
			continue
		}
		if _, sub, ok := strings.Cut(site, "/"); ok && docroots[domain] != "" {
			add(domain, path.Join(docroots[domain], sub))
		}
	}
	return dirs
}

// MergeNote is one line under a suggested move, Warning ones are about something that can break the site
type MergeNote struct {
	Warning bool   `json:"warning"`
	Text    string `json:"text"`
}

// MergeSuggestion is one suggested move in the user's language
type MergeSuggestion struct {
	From    string      `json:"from"`
	To      string      `json:"to"`
	Domains []string    `json:"domains"`
	Memory  int64       `json:"memory"`
	Title   string      `json:"title"`
	Saving  string      `json:"saving"`
	Notes   []MergeNote `json:"notes"`
}

// missingExtensions lists what from has loaded and to doesn't
func missingExtensions(from, to map[string]bool) []string {
	var out []string
	for ext := range from {
		// ionCube also shows up as "the ioncube php loader + ...", worded differently in every version
		if !to[ext] && !strings.HasPrefix(ext, "the ") {
			out = append(out, ext)
		}
	}
	slices.Sort(out)
	return out
}

// iniFile is an account's php.ini next to the one new accounts get for that version
type iniFile struct{ Set, Stock map[string]string }

// iniDifferences lists the php.ini values that change with the version, like "memory_limit 512M → 256M", without those nobody touched in either
func iniDifferences(from, to iniFile) []string {
	clean := func(m map[string]string, k string) string {
		if v := strings.Trim(m[k], `"' `); v != "" {
			return v
		}
		return "-"
	}
	keys := map[string]bool{}
	for k := range from.Set {
		keys[k] = true
	}
	for k := range to.Set {
		keys[k] = true
	}
	var out []string
	for k := range keys {
		f, t := clean(from.Set, k), clean(to.Set, k)
		if f == clean(from.Stock, k) && t == clean(to.Stock, k) {
			continue
		}
		if !strings.EqualFold(f, t) {
			out = append(out, k+" "+f+" → "+t)
		}
	}
	slices.Sort(out)
	return out
}

// handlePHPMergeSuggestions measures the moves /php/domains can suggest, the page asks for it only when there may be one
func handlePHPMergeSuggestions(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 60*time.Second)
	defer cancel()
	userID, _ := auth.UserID(r)
	_, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	out := []MergeSuggestion{}
	defer func() { web.WriteJSON(w, http.StatusOK, map[string]any{"suggestions": out}) }()
	if strings.Contains(strings.ToLower(webserver.GetEnvFileValue(userContext, "WEB_SERVER")), "litespeed") {
		return
	}
	names, err := podmanmanager.ContainerNames(ctx, userContext, false)
	if err != nil {
		return
	}

	list, _ := a.AllDomainsForUser(ctx, userID)
	byName := map[string]appctx.Domain{}
	for _, d := range list {
		byName[d.DomainURL] = d
	}
	facts := phpMergeFacts(ctx, a, userContext, list)
	facts.Running = func(v string) bool { return slices.Contains(names, "php-fpm-"+v) }
	facts.CronsLeft = func(v string, domains []string) bool {
		var moving []appctx.Domain
		for _, d := range domains {
			moving = append(moving, byName[d])
		}
		return CronJobsLeft(userContext, "php-fpm-"+v, moving)
	}
	dirs := siteDirs(ctx, a, userID, userContext, list)
	unknown := map[string]bool{}
	facts.Needs = func(domain string, older bool) siteNeeds {
		n := readSiteNeeds(dirs[domain], older)
		unknown[domain] = !n.known()
		return n
	}

	tr := func(id string, args ...any) string { return web.Tr(a, r, id, args...) }
	for _, m := range planPHPMerges(facts) {
		mem := dbtuning.InspectContainer(ctx, userContext, "php-fpm-"+m.From).MemUsage
		if mem <= 0 {
			continue
		}
		out = append(out, MergeSuggestion{
			From: m.From, To: m.To, Domains: m.Domains, Memory: mem,
			Title:  web.Tr(a, r, "Move from PHP %(from)s to PHP %(to)s", "from", m.From, "to", m.To),
			Saving: web.Tr(a, r, "PHP %(version)s uses %(memory)s of memory right now.", "version", m.From, "memory", web.FormatBytes(mem)),
			Notes:  mergeNotes(ctx, userContext, m, unknown, tr),
		})
	}
}

// phpMergeFacts is the part that needs no container, enough for the page to know if it's worth asking
func phpMergeFacts(ctx context.Context, a *appctx.App, userContext string, list []appctx.Domain) mergeFacts {
	api := accountVersions(ctx, userContext)
	rows, _, _ := buildPHPDomainRows(userContext, list, api)
	return mergeFacts{Rows: rows, Default: webserver.GetEnvFileValue(userContext, "DEFAULT_PHP_VERSION"), Installed: FetchPHPVersions(ctx, a, userContext), API: api}
}

func mergeNotes(ctx context.Context, userContext string, m phpMerge, unknown map[string]bool, tr func(string, ...any) string) []MergeNote {
	var notes []MergeNote
	add := func(warning bool, text string) { notes = append(notes, MergeNote{Warning: warning, Text: text}) }
	short := func(list []string) string {
		if more := len(list) - mergeListed; more > 0 {
			return tr("%(list)s and %(count)s more", "list", strings.Join(list[:mergeListed], ", "), "count", strconv.Itoa(more))
		}
		return strings.Join(list, ", ")
	}

	if m.major() {
		add(true, tr("This is a new major PHP version. Older code, plugins and themes often stop working on it, so make a backup and test the site first."))
	}
	if m.older() {
		add(true, tr("PHP %(to)s is older than PHP %(from)s. Code written for the newer version may not run on it.", "to", m.To, "from", m.From))
	}
	var unchecked []string
	for _, d := range m.Domains {
		if unknown[d] {
			unchecked = append(unchecked, d)
		}
	}
	if len(unchecked) > 0 {
		add(false, tr("The panel can't tell which PHP version these sites need, check that first: %(domains)s", "domains", strings.Join(unchecked, ", ")))
	}

	from, _ := getActiveAndDisabledExtensions(ctx, userContext, "php-fpm-"+m.From)
	to, _ := getActiveAndDisabledExtensions(ctx, userContext, "php-fpm-"+m.To)
	if len(from) == 0 || len(to) == 0 {
		add(false, tr("The PHP extensions of the two versions could not be compared."))
	} else if missing := missingExtensions(from, to); len(missing) > 0 {
		add(true, tr("Extensions that PHP %(to)s doesn't have enabled: %(extensions)s", "to", m.To, "extensions", short(missing)))
	}

	ini := func(v string) iniFile {
		read := func(dir string) map[string]string {
			content, _ := tenantfs.ReadFile(dir + v + ".ini")
			return configEntriesToMap(parseConfigContent(string(content)))
		}
		return iniFile{Set: read("/home/" + userContext + "/php.ini/"), Stock: read("/etc/openpanel/php/ini/")}
	}
	if diff := iniDifferences(ini(m.From), ini(m.To)); len(diff) > 0 {
		add(false, tr("Different php.ini values: %(values)s", "values", short(diff)))
	}
	return notes
}
