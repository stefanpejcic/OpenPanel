// Package waf handles per-domain OWASP Coraza WAF enable/disable toggling, excluded rule ID/tag management, and the Coraza access log viewer.
package waf

import (
	"encoding/json"
	"net/http"
	"sort"
	"strings"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/web"

	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

// excludedRuleID and excludedTag are always the first (hidden) entry in SecRuleRemoveById/SecRuleRemoveByTag, stripped from what's shown/edited in the UI
const (
	excludedRuleID = "007"
	excludedTag    = "example"
)

// parseWAFRemovals reads removed rule ids and tags without our hidden sentinel, RemoveById takes several ids per line, RemoveByTag one per line so collect every consecutive one
func parseWAFRemovals(contentStr string) (removedRules, removedTags []string) {
	foundRule := false
	tagBlockStarted, tagBlockEnded := false, false

	for _, line := range strings.Split(contentStr, "\n") {
		line = strings.TrimSpace(line)
		switch {
		case !foundRule && strings.HasPrefix(line, "SecRuleRemoveById"):
			foundRule = true
		case !tagBlockEnded && strings.HasPrefix(line, "SecRuleRemoveByTag"):
			tagBlockStarted = true
			for _, tok := range strings.Fields(strings.TrimPrefix(line, "SecRuleRemoveByTag")) {
				tag := strings.Trim(tok, `"`)
				if tag != "" && !strings.EqualFold(tag, excludedTag) {
					removedTags = append(removedTags, tag)
				}
			}
		case tagBlockStarted && !tagBlockEnded:
			tagBlockEnded = true
		}
		if foundRule && tagBlockEnded {
			break
		}
	}
	// every SecRuleRemoveById line counts, hand edits and older versions put one id per line and those used to vanish on the next save
	for _, line := range strings.Split(contentStr, "\n") {
		if line = strings.TrimSpace(line); strings.HasPrefix(line, "SecRuleRemoveById") {
			for _, id := range strings.Fields(line)[1:] {
				if id != excludedRuleID {
					removedRules = append(removedRules, id)
				}
			}
		}
	}
	return sortRuleIDs(removedRules), removedTags
}

// sortRuleIDs orders ids numerically without duplicates, so domains with the same exclusions get the same directives and share one WAF instance in caddy
func sortRuleIDs(ids []string) []string {
	seen := map[string]bool{}
	var out []string
	for _, id := range ids {
		if !seen[id] {
			seen[id] = true
			out = append(out, id)
		}
	}
	sort.Slice(out, func(i, j int) bool {
		if len(out[i]) != len(out[j]) {
			return len(out[i]) < len(out[j])
		}
		return out[i] < out[j]
	})
	return out
}

func writeJSONError(w http.ResponseWriter, status int, msg string) {
	web.WriteJSON(w, status, map[string]string{"error": msg})
}

// firstPathSegment drops an accidental subfolder suffix from a path parameter, keeping only the leading domain component
func firstPathSegment(s string) string {
	if idx := strings.Index(s, "/"); idx != -1 {
		return s[:idx]
	}
	return s
}

// caddyDomainsDir holds the per-domain Caddy configs, swapped in tests
var caddyDomainsDir = "/etc/openpanel/caddy/domains/"

func domainConfigPath(domainName string) string {
	return caddyDomainsDir + domainName + ".conf"
}

// wafLogDir holds the per-domain Coraza audit logs, swapped in tests
var wafLogDir = "/var/log/caddy/coraza_waf/"

func wafLogPath(domainName string) string {
	return wafLogDir + domainName + ".log"
}

// wafLogStats is the {"checks", "blocks"} summary returned by readWAFLogs.
type wafLogStats struct {
	Checks int `json:"checks"`
	Blocks int `json:"blocks"`
}

type wafLogEntry struct {
	Transaction struct {
		Timestamp     string `json:"timestamp"`
		IsInterrupted bool   `json:"is_interrupted"`
	} `json:"transaction"`
}

// countWAFEntry adds one entry to the stats, stop is true once entries are older than the window
func countWAFEntry(stats *wafLogStats, line []byte, timeWindow int64) (stop bool) {
	var entry wafLogEntry
	if json.Unmarshal(line, &entry) != nil {
		return false
	}
	var ts int64
	if entry.Transaction.Timestamp != "" {
		if t, err := time.ParseInLocation("2006/01/02 15:04:05", entry.Transaction.Timestamp, time.Local); err == nil {
			ts = t.Unix()
		}
	}
	if ts < timeWindow {
		return true
	}
	stats.Checks++
	if entry.Transaction.IsInterrupted {
		stats.Blocks++
	}
	return false
}

// readWAFLogs counts checks/blocks of one log file within the last `seconds`, reading backwards and stopping at the first older line
func readWAFLogs(path string, seconds int) wafLogStats {
	stats := wafLogStats{}
	timeWindow := time.Now().Unix() - int64(seconds)
	scanBackward(path, func(l []byte) bool { return countWAFEntry(&stats, l, timeWindow) })
	return stats
}

// domainWAFStats is readWAFLogs over the domain's entries in all.log and its older per-domain log
func domainWAFStats(domain string, seconds int) wafLogStats {
	stats := wafLogStats{}
	timeWindow := time.Now().Unix() - int64(seconds)
	eachDomainEntry(domain, func(l []byte) bool { return countWAFEntry(&stats, l, timeWindow) })
	return stats
}

// wafStatsForDomains is domainWAFStats for a list of domains, all.log is read once for all of them
func wafStatsForDomains(domains []string, seconds int) map[string]wafLogStats {
	want := make(map[string]string, len(domains))
	for _, d := range domains {
		want[strings.ToLower(d)] = d
	}
	found := map[string]*wafLogStats{}
	stats := func(d string) *wafLogStats {
		if found[d] == nil {
			found[d] = &wafLogStats{}
		}
		return found[d]
	}
	timeWindow := time.Now().Unix() - int64(seconds)
	scanBackward(wafSharedLogPath(), func(l []byte) bool {
		d, ok := hostOwner(want, logHost(l))
		return ok && countWAFEntry(stats(d), l, timeWindow)
	})
	for d := range ownWAFLogs(domains) {
		scanBackward(wafLogPath(d), func(l []byte) bool { return countWAFEntry(stats(d), l, timeWindow) })
	}
	out := make(map[string]wafLogStats, len(found))
	for d, s := range found {
		out[d] = *s
	}
	return out
}

// ownWAFLogs are the domains with a log of their own from older versions, one look in the folder instead of one per domain
func ownWAFLogs(domains []string) map[string]bool {
	out := map[string]bool{}
	entries, err := tenantfs.ReadDir(wafLogDir)
	if err != nil {
		return out
	}
	have := make(map[string]bool, len(entries))
	for _, e := range entries {
		have[e.Name()] = true
	}
	for _, d := range domains {
		if have[d+".log"] {
			out[d] = true
		}
	}
	return out
}
