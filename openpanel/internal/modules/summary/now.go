package summary

import (
	"context"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/errorlogs"
)

// Fact is what a check found, without the sentence, so the dashboard can say it in the user's language
type Fact struct {
	Kind  string    `json:"kind"`
	Name  string    `json:"name,omitempty"` // the domain, site, mailbox, task or service
	N     int       `json:"n,omitempty"`    // a count, percent or number of days, by kind
	At    time.Time `json:"at,omitzero"`
	Text  string    `json:"text,omitempty"`
	Total string    `json:"total,omitempty"`
}

func (b *builder) fact(f Fact) { b.facts = append(b.facts, f) }

// Account is whose facts Now and NowSlow look for
type Account struct {
	ID                int
	Username, Context string
	Allowed           map[string]bool
	Domains           []appctx.Domain
}

func (u Account) builder(a *appctx.App, back time.Duration) *builder {
	now := time.Now()
	return &builder{a: a, username: u.Username, userID: u.ID, userContext: u.Context, allowed: u.Allowed, domains: u.Domains,
		from: now.Add(-back), to: now.Add(time.Second), s: &Summary{}, buckets: map[string]*Website{}}
}

// Now runs the checks that only read files
func Now(ctx context.Context, a *appctx.App, u Account) []Fact {
	b := u.builder(a, 7*24*time.Hour)
	b.sites = errorlogs.LoadSites(ctx, a, u.ID)
	b.checkMalware()
	b.checkVulnerabilities()
	b.checkSSL()
	b.checkDisk(ctx)
	b.checkBackups()
	b.checkMailboxes(ctx)
	return b.facts
}

// NowSlow runs the checks that ask podman about the last day, it takes seconds so never do it while a page waits
func NowSlow(ctx context.Context, a *appctx.App, u Account) []Fact {
	b := u.builder(a, 24*time.Hour)
	b.checkCrons(ctx)
	b.checkServices(ctx)
	return b.facts
}
