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
	Hours map[int64][2]int            `json:"hours"` // all and 5xx
	Paths map[string]map[int64][2]int `json:"paths"` // the part of websites in subfolders like /blog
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

// Graph is 24 hours of requests, all and 5xx per hour
type Graph struct {
	Total, Errors int
	hours         [hours][2]int
	from          int64 // unix time of the first hour, 0 when it's a day from midnight in server time
}

// Day is the graph of a day from midnight, nil when it wasn't counted per hour
func Day(perHour [][2]int) *Graph {
	if len(perHour) != hours {
		return nil
	}
	g := &Graph{}
	for i, h := range perHour {
		g.hours[i] = h
		g.Total += h[0]
		g.Errors += h[1]
	}
	return g
}

// Peak is the busiest hour and its requests, Quiet the hour with the fewest
func (g *Graph) Peak() (hour, count, quiet int) {
	for i, h := range g.hours {
		if h[0] > g.hours[hour][0] {
			hour = i
		}
		if h[0] < g.hours[quiet][0] {
			quiet = i
		}
	}
	return hour, g.hours[hour][0], quiet
}

// For is nil when the domain has no counts yet
func For(domain string) *Graph { return graphAt(load(), domain, time.Now()) }

// ForSite is one website of the domain, "example.com/blog" only its folder and "example.com" what isn't another website's
func ForSite(site, domain string) *Graph { return siteGraphAt(load(), site, domain, time.Now()) }

func siteGraphAt(c counts, site, domain string, now time.Time) *Graph {
	d, ok := c[domain]
	if !ok {
		return nil
	}
	if _, path, sub := strings.Cut(site, "/"); sub && strings.Trim(path, "/") != "" {
		hours, ok := d.Paths["/"+strings.Trim(path, "/")]
		if !ok {
			// a new website, it's counted in the next run
			return nil
		}
		d.Hours = hours
		return graphAt(counts{domain: d}, domain, now)
	}
	own := map[int64][2]int{}
	for h, n := range d.Hours {
		for _, hours := range d.Paths {
			n[0] -= hours[h][0]
			n[1] -= hours[h][1]
		}
		own[h] = n
	}
	d.Hours = own
	return graphAt(counts{domain: d}, domain, now)
}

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
func (g *Graph) Short() string { return Short(g.Total) }

func Short(count int) string {
	n := float64(count)
	switch {
	case count < 10000:
		return strconv.Itoa(count)
	case n < 999.95e3:
		return strings.TrimSuffix(fmt.Sprintf("%.1f", n/1e3), ".0") + "K"
	}
	return strings.TrimSuffix(fmt.Sprintf("%.1f", n/1e6), ".0") + "M"
}

// SVG has a bar per hour, traffic-graph.js reads the numbers from it for the tooltip
func (g *Graph) SVG() template.HTML {
	return g.svg(24, `viewBox="0 0 96 24" width="96" height="24" aria-hidden="true" class="shrink-0 text-gray-400 dark:text-gray-50"`)
}

// Wide fills the width of the page
func (g *Graph) Wide() template.HTML {
	return g.svg(96, `viewBox="0 0 96 96" preserveAspectRatio="none" style="height:6rem" aria-hidden="true" class="block w-full text-gray-400 dark:text-gray-50"`)
}

func (g *Graph) svg(height int, attrs string) template.HTML {
	top := 1
	for _, h := range g.hours {
		top = max(top, h[0])
	}
	var bars, failed strings.Builder
	bar := func(b *strings.Builder, i, n int) {
		h := max(1, (n*height+top/2)/top)
		fmt.Fprintf(b, "M%d %dh3v%dh-3z", i*4, height-h, h)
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
	start := `data-start="0"`
	if g.from > 0 {
		start = fmt.Sprintf(`data-from="%d"`, g.from)
	}
	return template.HTML(fmt.Sprintf(`<svg %s data-traffic="%s" %s><path d="M0 %d.5h95" stroke="currentColor" opacity=".25"/><path d="%s" fill="currentColor"/><path d="%s" fill="#ef4444"/></svg>`, //nolint:gosec // only numbers
		attrs, strings.Join(numbers, ","), start, height-1, bars.String(), failed.String()))
}
