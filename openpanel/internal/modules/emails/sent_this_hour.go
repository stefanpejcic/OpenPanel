package emails

import (
	"context"
	"encoding/json"
	"net/http"
	"os/exec"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// hourlyCounter is one entry of opencli email-ratelimit --usage, domains with a custom limit have their own
type hourlyCounter struct {
	Username string   `json:"username"`
	Limit    int      `json:"limit"`
	Used     int      `json:"used"`
	ResetsAt int64    `json:"resets_at"`
	Domains  []string `json:"domains"`
}

// sentCounter is what the Emails page and the dashboard tile show
type sentCounter struct {
	Used     int      `json:"used"`
	Limit    int      `json:"limit"`
	Percent  int      `json:"percent"`
	ResetsIn int      `json:"resets_in"` // minutes, 0 when nothing was sent
	Domains  []string `json:"domains"`
}

type hourlyUsage struct {
	OK       bool
	Counters []hourlyCounter
}

// a var so tests can skip opencli
var hourlyUsageRun = func(ctx context.Context, username string) ([]byte, error) {
	ctx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	return exec.CommandContext(ctx, "opencli", "email-ratelimit", "--usage="+username, "--json").Output()
}

func readHourlyUsage(ctx context.Context, username string) hourlyUsage {
	out, err := hourlyUsageRun(ctx, username)
	if err != nil {
		return hourlyUsage{}
	}
	var all []hourlyCounter
	if json.Unmarshal(out, &all) != nil {
		return hourlyUsage{}
	}
	u := hourlyUsage{OK: true}
	for _, c := range all {
		if c.Username == username && c.Limit > 0 {
			u.Counters = append(u.Counters, c)
		}
	}
	return u
}

// HourLimitHit is when sending starts again for the fullest used up hourly limit, zero while there's room
func HourLimitHit(ctx context.Context, username string) (limit int, resets time.Time) {
	for _, c := range readHourlyUsage(ctx, username).Counters {
		if at := time.Unix(c.ResetsAt, 0); c.Used >= c.Limit && at.After(time.Now()) && at.After(resets) {
			limit, resets = c.Limit, at
		}
	}
	return limit, resets
}

// sentCounters works out percents and minutes, rejected emails count too so used can be over the limit
func sentCounters(in []hourlyCounter, now time.Time) []sentCounter {
	out := []sentCounter{}
	for _, c := range in {
		s := sentCounter{Used: min(c.Used, c.Limit), Limit: c.Limit, Domains: c.Domains}
		left := c.ResetsAt - now.Unix()
		if left <= 0 {
			s.Used = 0
		} else {
			s.ResetsIn = int((left + 59) / 60)
		}
		s.Percent = s.Used * 100 / c.Limit
		out = append(out, s)
	}
	return out
}

// handleSentThisHour answers GET /emails/sent-this-hour, loaded after the page since reading postfwd takes a moment
// HourTileShown tells the dashboard to keep room for the tile, its number comes after the page
func HourTileShown(ctx context.Context, c *cache.Cache, username string) bool {
	shown, _ := c.Raw().Exists(ctx, "emails.hour_tile:"+username).Result()
	return shown == 1
}

func rememberHourTile(ctx context.Context, c *cache.Cache, username string, shown bool) {
	if shown {
		c.Raw().Set(ctx, "emails.hour_tile:"+username, 1, 30*24*time.Hour)
		return
	}
	c.Raw().Del(ctx, "emails.hour_tile:"+username)
}

func handleSentThisHour(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	_, username, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	usage, _ := cache.Memoize(r.Context(), a.Cache, "emails.sent_this_hour:"+username, 20*time.Second, func() (hourlyUsage, error) {
		return readHourlyUsage(r.Context(), username), nil
	})
	if usage.OK {
		rememberHourTile(r.Context(), a.Cache, username, len(usage.Counters) > 0)
	}
	web.WriteJSON(w, http.StatusOK, map[string]any{"available": usage.OK, "counters": sentCounters(usage.Counters, time.Now())})
}
