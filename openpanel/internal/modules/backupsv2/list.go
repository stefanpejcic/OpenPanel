package backupsv2

import (
	"context"
	"log"
	"net/http"
	"slices"
	"sort"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/backups"
)

// row is one backup in the list, Old is an archive of the earlier backups
type row struct {
	ID         string    `json:"id"`
	Old        bool      `json:"old"`
	Time       time.Time `json:"time,omitzero"`
	Bytes      int64     `json:"bytes"`
	Has        []string  `json:"has"` // files, database, mailbox, dns, vhost, crons
	Databases  int       `json:"databases"`
	Mailboxes  int       `json:"mailboxes"`
	Incomplete bool      `json:"incomplete"`
}

// pick is one thing in a backup a user can restore, Key goes back in the request
type pick struct {
	Key      string `json:"key"`
	Name     string `json:"name"`
	Engine   string `json:"engine,omitempty"`
	Bytes    int64  `json:"bytes,omitempty"`
	Messages int    `json:"messages,omitempty"`
	// Blocked is why it can't be restored, it can still be downloaded
	Blocked string `json:"blocked,omitempty"`
}

// details is everything in one backup but the files, those come folder by folder
type details struct {
	row
	Browse     bool   `json:"browse"`
	Everything bool   `json:"everything"` // the plan has all that's in it
	Files      int64  `json:"files,omitempty"`
	Databases  []pick `json:"databases"`
	Mailboxes  []pick `json:"mailboxes"`
	Zones      []pick `json:"dns"`
	Vhosts     []pick `json:"vhosts"`
}

// visitor is the logged-in account with what it may see
type visitor struct {
	backups.Account
	allowed map[string]bool
}

// visitorOf is swapped in tests
var visitorOf = func(a *appctx.App, r *http.Request) (visitor, error) {
	userID, username, userContext, err := auth.Injected(a, r)
	if err != nil {
		return visitor{}, err
	}
	return visitor{backups.Account{UserID: userID, Username: username, Context: userContext, IP: reqip.ClientIP(r)}, backups.Allowed(r.Context(), a, username, userContext)}, nil
}

// swapped in tests, the real ones read the account's home and the database
var (
	archivesOf = backups.Archives
	domainsOf  = backups.AccountDomains
	suspended  = backups.DomainSuspended
)

// rows are all backups of the account, newest first, ok is false when the new ones couldn't be read
func (v visitor) rows(ctx context.Context) (out []row, ok bool) {
	list, err := snapshots(ctx, v.Username)
	if err != nil {
		log.Printf("BACKUPS V2 - list for %s: %v", v.Context, err)
	}
	out = []row{}
	for _, s := range list {
		out = append(out, v.newRow(s))
	}
	for _, old := range archivesOf(v.Context, nil) {
		out = append(out, v.oldRow(old))
	}
	sort.SliceStable(out, func(i, k int) bool { return out[i].Time.After(out[k].Time) })
	return out, err == nil
}

func (v visitor) newRow(s Snapshot) row {
	r := row{ID: s.ID, Time: s.Time, Bytes: s.Bytes, Has: []string{}, Incomplete: s.Incomplete}
	for _, d := range s.Databases {
		if backups.KindAllowed(v.allowed, "database", d.Engine) {
			r.Databases++
		}
	}
	if v.allowed["emails"] {
		r.Mailboxes = len(s.Mailboxes)
	}
	for _, k := range kinds {
		if s.has(k) && (k == "database" && r.Databases > 0 || k != "database" && backups.KindAllowed(v.allowed, k, "")) {
			r.Has = append(r.Has, k)
		}
	}
	return r
}

// oldKinds are the sections of an old archive under the names used here
var oldKinds = map[string]string{"html": "files", "mail": "mailbox", "vhosts": "vhost", "dns": "dns", "crons": "crons"}

func (v visitor) oldRow(b backups.Archive) row {
	r := row{ID: b.File, Old: true, Bytes: b.Size, Has: []string{}, Incomplete: b.Error != ""}
	r.Time, _ = time.Parse(time.RFC3339, b.Created)
	for _, d := range b.Databases {
		if backups.KindAllowed(v.allowed, "database", oldEngine(d.Engine)) {
			r.Databases++
		}
	}
	if v.allowed["emails"] {
		r.Mailboxes = len(b.Mailboxes)
	}
	have := map[string]bool{"database": r.Databases > 0}
	for _, t := range b.Types {
		if k := oldKinds[t]; k != "" && backups.KindAllowed(v.allowed, k, "") {
			have[k] = true
		}
	}
	for _, k := range kinds {
		if have[k] {
			r.Has = append(r.Has, k)
		}
	}
	return r
}

// oldEngine fills in what the oldest archives don't say
func oldEngine(e string) string {
	if e == "" {
		return "mysql"
	}
	return e
}

// source is one backup of the account, either a snapshot or an old archive
type source struct {
	snap *Snapshot
	old  *backups.Archive
}

var errGone = &badRequest{http.StatusNotFound, msgGone}

// open finds the backup in the account's own lists, an id from the request goes nowhere else
func (v visitor) open(ctx context.Context, id string, domains map[string]bool) (source, error) {
	if snapshotRE.MatchString(id) {
		list, err := snapshots(ctx, v.Username)
		if err != nil {
			return source{}, err
		}
		if s, ok := find(list, id); ok {
			return source{snap: &s}, nil
		}
		return source{}, errGone
	}
	for _, b := range archivesOf(v.Context, domains) {
		if b.File == id {
			return source{old: &b}, nil
		}
	}
	return source{}, errGone
}

const (
	notYours  = "The domain isn't on your account."
	isStopped = "Unsuspend the domain to restore its VirtualHost."
)

func (v visitor) details(ctx context.Context, src source, domains map[string]bool) (details, error) {
	var d details
	if src.old != nil {
		d = v.oldDetails(*src.old)
	} else {
		var err error
		if d, err = v.newDetails(ctx, *src.snap, domains); err != nil {
			return d, err
		}
	}
	for _, l := range []*[]pick{&d.Databases, &d.Mailboxes, &d.Zones, &d.Vhosts} {
		if *l == nil {
			*l = []pick{}
		}
		sort.SliceStable(*l, func(i, k int) bool { return (*l)[i].Name < (*l)[k].Name })
	}
	return d, nil
}

func (v visitor) newDetails(ctx context.Context, s Snapshot, domains map[string]bool) (details, error) {
	d := details{row: v.newRow(s), Files: s.Files}
	d.Browse = slices.Contains(d.Has, "files")
	calls, err := s.everything(v.allowed)
	d.Everything = err == nil && len(calls) == 1 && calls[0].kind == "all"
	for _, x := range s.Databases {
		if backups.KindAllowed(v.allowed, "database", x.Engine) {
			d.Databases = append(d.Databases, pick{Key: x.Engine + ":" + x.Name, Name: x.Name, Engine: x.Engine, Bytes: x.Bytes})
		}
	}
	if slices.Contains(d.Has, "mailbox") {
		for _, m := range s.Mailboxes {
			_, domain, _ := strings.Cut(m.Name, "@")
			d.Mailboxes = append(d.Mailboxes, pick{Key: m.Name, Name: m.Name, Bytes: m.Bytes, Messages: m.Messages, Blocked: blocked(domains, domain, false)})
		}
	}
	for _, x := range []struct {
		kind, dir, ext string
		to             *[]pick
	}{{"dns", "/dns", ".zone", &d.Zones}, {"vhost", "/vhosts", ".conf", &d.Vhosts}} {
		if !slices.Contains(d.Has, x.kind) {
			continue
		}
		l, err := folder(ctx, v.Username, s.ID, x.dir)
		if err != nil {
			return d, err
		}
		for _, f := range l.Files {
			// the web server's own files are in there too, only domains can be restored
			if name, ok := strings.CutSuffix(f.Name, x.ext); ok && slices.Contains(s.Domains, name) {
				*x.to = append(*x.to, pick{Key: name, Name: name, Bytes: f.Bytes, Blocked: blocked(domains, name, x.kind == "vhost")})
			}
		}
	}
	return d, nil
}

func blocked(domains map[string]bool, domain string, stops bool) string {
	switch {
	case !domains[domain]:
		return notYours
	case stops && suspended(domain):
		return isStopped
	}
	return ""
}

func (v visitor) oldDetails(b backups.Archive) details {
	d := details{row: v.oldRow(b)}
	d.Browse = slices.Contains(d.Has, "files") && slices.Contains(b.Lists, "files")
	d.Everything = true
	for _, t := range b.Types {
		if k := oldKinds[t]; k != "" && !slices.Contains(d.Has, k) {
			d.Everything = false
		}
	}
	d.Everything = d.Everything && d.row.Databases == len(b.Databases)
	for _, x := range b.Databases {
		if e := oldEngine(x.Engine); backups.KindAllowed(v.allowed, "database", e) {
			d.Databases = append(d.Databases, pick{Key: e + ":" + x.Name, Name: x.Name, Engine: e, Bytes: x.Bytes})
		}
	}
	if slices.Contains(d.Has, "mailbox") {
		for _, m := range b.Mailboxes {
			domain, user, _ := strings.Cut(m.Name, "/")
			p := pick{Key: user + "@" + domain, Name: user + "@" + domain, Bytes: m.Size, Messages: int(m.Count)}
			if !m.OnServer {
				p.Blocked = notYours
			}
			d.Mailboxes = append(d.Mailboxes, p)
		}
	}
	if slices.Contains(d.Has, "dns") {
		for _, z := range b.Zones {
			p := pick{Key: z.Name, Name: z.Name, Bytes: z.Size}
			if !z.OnServer {
				p.Blocked = notYours
			}
			d.Zones = append(d.Zones, p)
		}
	}
	if slices.Contains(d.Has, "vhost") {
		for _, z := range b.Domains {
			p := pick{Key: z.Name, Name: z.Name, Bytes: z.Size}
			// an old archive can bring a domain back, so it doesn't have to be on the account
			if z.Suspended {
				p.Blocked = isStopped
			}
			d.Vhosts = append(d.Vhosts, p)
		}
	}
	return d
}
