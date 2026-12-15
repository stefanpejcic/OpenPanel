package phpsnuffleupagus

import (
	"bufio"
	"context"
	"encoding/json"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

// Hit is one call Snuffleupagus logged or stopped
type Hit struct {
	Time      time.Time `json:"time"`
	Version   string    `json:"php_version"`
	Action    string    `json:"action"`  // blocked or logged
	Feature   string    `json:"feature"` // disabled_function, eval, ...
	Function  string    `json:"function,omitempty"`
	Rule      string    `json:"rule"`
	File      string    `json:"file"`
	Line      int       `json:"line"`
	InEval    bool      `json:"in_eval"`
	Domain    string    `json:"domain,omitempty"`
	Allowable bool      `json:"allowable"` // "Allow this file" can add an exception for it
}

var (
	// [snuffleupagus][ip][feature][drop|simulation] message in /path/file.php(1) : eval()'d code on line 3
	hitRE      = regexp.MustCompile(`\[snuffleupagus\]\[[^\]]*\]\[([a-z_]+)\]\[([a-z]+)\] (.+) in (/\S+?\.\w+)(\(\d+\) : eval\(\)'d code)? on line (\d+)`)
	functionRE = regexp.MustCompile(`(?:the function|A call to) '([^']+)'`)
	ruleRE     = regexp.MustCompile(`the rule '([^']+)'`)
)

// EvalRule is how eval_blacklist hits are named, that rule takes no alias
const EvalRule = "Shell command inside eval()"

// parseHits reads `podman logs --timestamps` output of one php-fpm container
func parseHits(version, out string) (hits []Hit) {
	sc := bufio.NewScanner(strings.NewReader(out))
	sc.Buffer(make([]byte, 64<<10), 1<<20)
	for sc.Scan() {
		line := sc.Text()
		i := strings.Index(line, "[snuffleupagus]")
		if i < 0 {
			continue
		}
		var ts time.Time
		if sp := strings.IndexByte(line, ' '); sp > 0 && sp < i {
			ts, _ = time.Parse(time.RFC3339Nano, line[:sp])
		}
		m := hitRE.FindStringSubmatch(line[i:])
		if m == nil || m[1] == "config" {
			continue
		}
		h := Hit{Time: ts, Version: version, Feature: m[1], File: m[4], InEval: m[5] != "", Action: "logged"}
		if m[2] == "drop" {
			h.Action = "blocked"
		}
		h.Line = atoi(m[6])
		if f := functionRE.FindStringSubmatch(m[3]); f != nil {
			h.Function = f[1]
		}
		switch {
		case m[1] == "eval":
			h.Rule = EvalRule
		case ruleRE.MatchString(m[3]):
			h.Rule = ruleRE.FindStringSubmatch(m[3])[1]
		default:
			h.Rule = m[3]
		}
		h.Allowable = m[1] == "disabled_function" && h.Function != "" && strings.HasPrefix(h.File, "/var/www/html/")
		hits = append(hits, h)
	}
	return hits
}

func atoi(s string) int {
	n := 0
	for _, c := range s {
		n = n*10 + int(c-'0')
	}
	return n
}

// withDomains names the site each hit's file belongs to, the longest matching docroot wins
func withDomains(hits []Hit, domains []appctx.Domain) {
	for i := range hits {
		best := 0
		for _, d := range domains {
			root := strings.TrimSuffix(d.Docroot, "/") + "/"
			if len(root) > best && strings.HasPrefix(hits[i].File, root) {
				best, hits[i].Domain = len(root), d.DomainURL
			}
		}
	}
}

// Hits collects what every enabled version logged since `since`, newest first; podman logs only go back to the container's last recreate
func Hits(ctx context.Context, a *appctx.App, userID int, userContext string, versions []string, since time.Time) []Hit {
	var hits []Hit
	want := map[string]bool{}
	for _, v := range versions {
		want[v] = true
		if on, _ := ComposeState(userContext, v); on {
			hits = append(hits, versionHits(ctx, userContext, v, since)...)
		}
	}
	for _, h := range loadSaved(userContext) {
		if want[h.Version] && !h.Time.Before(since) {
			hits = append(hits, h)
		}
	}
	hits = dedupe(hits)
	if len(hits) > 0 {
		domains, _ := a.AllDomainsForUser(ctx, userID)
		withDomains(hits, domains)
	}
	sort.SliceStable(hits, func(i, j int) bool { return hits[i].Time.After(hits[j].Time) })
	return hits
}

func versionHits(ctx context.Context, userContext, version string, since time.Time) []Hit {
	cctx, cancel := context.WithTimeout(ctx, 20*time.Second)
	defer cancel()
	argv := podmanmanager.PodmanArgv(userContext, "logs", "--timestamps", "--since", since.UTC().Format(time.RFC3339), service(version))
	out, err := podmanmanager.Command(cctx, userContext, argv).CombinedOutput()
	if err != nil && len(out) == 0 {
		return nil
	}
	return parseHits(version, string(out))
}

// savedHitsKeep is how long hits saved before a recreate are kept
const savedHitsKeep = 8 * 24 * time.Hour

func savedHitsPath(userContext string) string {
	return "/home/" + userContext + "/snuffleupagus/hits.jsonl"
}

func hitKey(h Hit) string {
	return h.Time.UTC().Format(time.RFC3339) + "|" + h.Version + "|" + h.Action + "|" + h.Function + "|" + h.File + "|" + strconv.Itoa(h.Line)
}

func dedupe(hits []Hit) []Hit {
	seen := map[string]bool{}
	out := hits[:0]
	for _, h := range hits {
		if k := hitKey(h); !seen[k] {
			seen[k] = true
			out = append(out, h)
		}
	}
	return out
}

func loadSaved(userContext string) []Hit {
	b, err := tenantfs.ReadFile(savedHitsPath(userContext))
	if err != nil {
		return nil
	}
	var hits []Hit
	for _, line := range strings.Split(string(b), "\n") {
		var h Hit
		if line != "" && json.Unmarshal([]byte(line), &h) == nil {
			hits = append(hits, h)
		}
	}
	return hits
}

// saveHits keeps what a version's podman logs hold before its container is recreated, since the new container starts with empty logs
func saveHits(ctx context.Context, userContext, version string) {
	cutoff := time.Now().Add(-savedHitsKeep)
	hits := append(loadSaved(userContext), versionHits(ctx, userContext, version, cutoff)...)
	var b strings.Builder
	for _, h := range dedupe(hits) {
		if h.Time.Before(cutoff) {
			continue
		}
		h.Domain = ""
		line, _ := json.Marshal(h)
		b.Write(line)
		b.WriteByte('\n')
	}
	_ = tenantfs.MkdirAll("/home/"+userContext+"/snuffleupagus", 0o755)
	_ = tenantfs.WriteFile(savedHitsPath(userContext), []byte(b.String()), 0o644)
	giveToUser(userContext, savedHitsPath(userContext))
}
