// Package traffic reads the requests per hour OpenAdmin counts from the access logs every 10 minutes.
package traffic

import (
	"encoding/json"
	"fmt"
	"html/template"
	"strconv"
	"strings"
	"sync"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

const hours = 24

// file is a var so tests can use their own
var file = "/var/log/caddy/domain_traffic.json"

type counts map[string]struct {
	Hours map[int64][2]int `json:"hours"` // all and 5xx
}

var cache struct {
	sync.Mutex
	mtime time.Time
	data  counts
}

// load reads the file again only after OpenAdmin wrote it
func load() counts {
	info, err := tenantfs.Stat(file)
	if err != nil {
		return nil
	}
	cache.Lock()
	defer cache.Unlock()
	if !info.ModTime().Equal(cache.mtime) {
		var d struct {
			Domains counts `json:"domains"`
		}
		b, err := tenantfs.ReadFile(file)
		if err != nil || json.Unmarshal(b, &d) != nil {
			return cache.data
		}
		cache.data, cache.mtime = d.Domains, info.ModTime()
	}
	return cache.data
}

// Ready is false on a server where nothing was counted yet, pages then leave the column out
func Ready() bool { return len(load()) > 0 }

// Graph is the last 24 hours of one domain
type Graph struct {
	Total, Errors int
	hours         [hours][2]int
	from          int64
}

// For is nil when the domain has no counts yet
func For(domain string) *Graph { return graphAt(load(), domain, time.Now()) }

func graphAt(c counts, domain string, now time.Time) *Graph {
	d, ok := c[domain]
	if !ok {
		return nil
	}
	first := now.Unix()/3600 - hours + 1
	g := &Graph{from: first * 3600}
	for i := range g.hours {
		h := d.Hours[first+int64(i)]
		g.hours[i] = h
		g.Total += h[0]
		g.Errors += h[1]
	}
	return g
}

// Short is the total as 950, 12.3K or 4.5M
func (g *Graph) Short() string {
	n := float64(g.Total)
	switch {
	case g.Total < 10000:
		return strconv.Itoa(g.Total)
	case n < 999.95e3:
		return strings.TrimSuffix(fmt.Sprintf("%.1f", n/1e3), ".0") + "K"
	}
	return strings.TrimSuffix(fmt.Sprintf("%.1f", n/1e6), ".0") + "M"
}

// SVG has a bar per hour, traffic-graph.js reads the numbers from it for the tooltip
func (g *Graph) SVG() template.HTML {
	top := 1
	for _, h := range g.hours {
		top = max(top, h[0])
	}
	var bars, failed strings.Builder
	bar := func(b *strings.Builder, i, n int) {
		h := max(1, (n*24+top/2)/top)
		fmt.Fprintf(b, "M%d %dh3v%dh-3z", i*4, 24-h, h)
	}
	numbers := make([]string, hours)
	for i, h := range g.hours {
		numbers[i] = strconv.Itoa(h[0]) + "/" + strconv.Itoa(h[1])
		if h[0] > 0 {
			bar(&bars, i, h[0])
		}
		// under 1% stays in the tooltip, every busy website has a few and would look broken
		if h[1] > 0 && h[1]*100 >= h[0] {
			bar(&failed, i, h[1])
		}
	}
	return template.HTML(fmt.Sprintf(`<svg viewBox="0 0 96 24" width="96" height="24" aria-hidden="true" class="shrink-0 text-gray-900 dark:text-gray-50" data-traffic="%s" data-from="%d"><path d="M0 23.5h95" stroke="currentColor" opacity=".25"/><path d="%s" fill="currentColor"/><path d="%s" fill="#ef4444"/></svg>`, //nolint:gosec // only numbers
		strings.Join(numbers, ","), g.from, bars.String(), failed.String()))
}
