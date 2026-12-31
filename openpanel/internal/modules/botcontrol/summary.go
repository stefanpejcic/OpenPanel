package botcontrol

import (
	"sync"
	"time"
)

// Summary is a domain's last 24 hours for the list
type Summary struct {
	Requests int    `json:"requests"`
	AI       int    `json:"ai"`
	Blocked  int    `json:"blocked"`
	TopBot   string `json:"top_bot"`
	NoLog    bool   `json:"no_log"`
	// Busy marks a domain where crawlers are a big part of the traffic
	Busy bool `json:"busy"`
}

const (
	summaryTTL   = 5 * time.Minute
	busyRequests = 100
	busyPercent  = 30
)

var summaries = struct {
	sync.Mutex
	rows map[string]summaryRow
}{rows: map[string]summaryRow{}}

type summaryRow struct {
	at  time.Time
	sum Summary
}

// cachedSummary reads the log again only every 5 minutes, it can be 8 MB per domain
func cachedSummary(domain string, now time.Time) (Summary, error) {
	summaries.Lock()
	row, ok := summaries.rows[domain]
	summaries.Unlock()
	if ok && now.Sub(row.at) < summaryTTL {
		return row.sum, nil
	}
	report, err := analyzeDomainTraffic(domain, "24h", now)
	if err != nil {
		return Summary{}, err
	}
	sum := summarize(report)
	summaries.Lock()
	defer summaries.Unlock()
	for d, old := range summaries.rows {
		if now.Sub(old.at) >= summaryTTL {
			delete(summaries.rows, d)
		}
	}
	summaries.rows[domain] = summaryRow{at: now, sum: sum}
	return sum, nil
}

func summarize(r TrafficReport) Summary {
	sum := Summary{Requests: r.TotalRequests, AI: r.AIRequests, Blocked: r.BlockedCount, NoLog: r.LogMissing}
	for _, b := range r.TopBots {
		if b.Category == CatAITraining || b.Category == CatAISearch || b.Category == CatScraper {
			sum.TopBot = b.Name
			break
		}
	}
	// what's already blocked doesn't need attention
	passed := r.AIRequests - r.BlockedCount
	sum.Busy = passed >= busyRequests && passed*100 >= r.TotalRequests*busyPercent
	return sum
}
