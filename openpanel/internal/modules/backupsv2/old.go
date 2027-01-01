package backupsv2

import (
	"net/url"
	"slices"
	"strings"

	"gist.github.com/stefanpejcic/openpanel/internal/modules/backups"
)

// oldForms turns a restore from an old archive into the forms its own restore code takes, one job each
func (v visitor) oldForms(b backups.Archive, req backups.SnapshotRestore) ([]url.Values, error) {
	form := func(target string, items ...string) url.Values {
		f := url.Values{"backup_file": {b.File}, "restore_target": {target}}
		if len(items) > 0 {
			f["items"] = items
		}
		return f
	}
	d := v.oldDetails(b)
	if req.Exact {
		return nil, bad("Only files of a new backup can be made exactly as they were.")
	}
	if len(req.Items) > maxItems {
		return nil, bad("Too many items at once. Pick a folder instead.")
	}
	database := func(key string) url.Values {
		engine, name, _ := strings.Cut(key, ":")
		f := form("database")
		f.Set("database", name)
		f.Set("engine", engine)
		return f
	}
	switch req.Kind {
	case "all":
		if d.Everything {
			return []url.Values{form("all")}, nil
		}
		var out []url.Values
		for _, k := range d.Has {
			if k == "database" {
				for _, x := range d.Databases {
					out = append(out, database(x.Key))
				}
				continue
			}
			out = append(out, form(map[string]string{"files": "html", "mailbox": "mail", "vhost": "vhosts", "dns": "dns", "crons": "crons"}[k]))
		}
		if len(out) == 0 {
			return nil, errNotAllowed
		}
		return out, nil
	case "crons":
		if !backups.KindAllowed(v.allowed, "crons", "") {
			return nil, errNotAllowed
		}
		if !slices.Contains(d.Has, "crons") {
			return nil, bad(msgNotIn)
		}
		return []url.Values{form("crons")}, nil
	case "files":
		items, all, err := v.oldPaths(req.Items)
		if err != nil {
			return nil, err
		}
		if all {
			return []url.Values{form("html")}, nil
		}
		return []url.Values{form("paths", items...)}, nil
	}
	keys, err := v.oldKeys(d, req.Kind, req.Items)
	if err != nil {
		return nil, err
	}
	switch req.Kind {
	case "database":
		var out []url.Values
		for _, k := range keys {
			out = append(out, database(k))
		}
		return out, nil
	case "mailbox":
		return []url.Values{form("mailboxes", oldMailboxes(keys)...)}, nil
	case "dns":
		return []url.Values{form("dns_zones", keys...)}, nil
	}
	return []url.Values{form("domains", keys...)}, nil
}

// oldPaths are website files relative to their folder, all is true when that folder itself is picked
func (v visitor) oldPaths(items []string) (out []string, all bool, err error) {
	if !backups.KindAllowed(v.allowed, "files", "") {
		return nil, false, errNotAllowed
	}
	if len(items) == 0 {
		return nil, false, bad(msgNothing)
	}
	for _, it := range items {
		p, err := htmlPath(it)
		if err != nil {
			return nil, false, err
		}
		if p == "/html" {
			return nil, true, nil
		}
		out = append(out, strings.TrimPrefix(p, "/html/"))
	}
	return out, false, nil
}

// oldKeys checks picked items against what the archive has
func (v visitor) oldKeys(d details, kind string, items []string) ([]string, error) {
	list, ok := map[string][]pick{"database": d.Databases, "mailbox": d.Mailboxes, "dns": d.Zones, "vhost": d.Vhosts}[kind]
	if !ok || len(items) == 0 {
		return nil, bad(msgNothing)
	}
	for _, it := range items {
		engine := ""
		if kind == "database" {
			engine, _, _ = strings.Cut(it, ":")
		}
		if !backups.KindAllowed(v.allowed, kind, engine) {
			return nil, errNotAllowed
		}
		if !slices.ContainsFunc(list, func(p pick) bool { return p.Key == it }) {
			return nil, bad(msgNotIn)
		}
	}
	return items, nil
}

func oldMailboxes(keys []string) []string {
	var out []string
	for _, k := range keys {
		i := strings.LastIndexByte(k, '@')
		out = append(out, k[i+1:]+"/"+k[:i])
	}
	return out
}

// oldDownload is the form of one item for the old download code
func (v visitor) oldDownload(b backups.Archive, kind, item string, isDir bool) (url.Values, error) {
	f := url.Values{"backup_file": {b.File}}
	d := v.oldDetails(b)
	if kind == "all" {
		if !d.Everything {
			return nil, errNotAllowed
		}
		return f, nil
	}
	if kind == "files" {
		items, all, err := v.oldPaths([]string{item})
		if err != nil {
			return nil, err
		}
		if all {
			return nil, bad(msgNothing)
		}
		if !isDir {
			f.Set("path", items[0])
			return f, nil
		}
		f.Set("kind", "paths")
		f["items"] = items
		return f, nil
	}
	if kind == "crons" {
		return nil, bad("Cron jobs of an older backup can't be downloaded on their own.")
	}
	keys, err := v.oldKeys(d, kind, []string{item})
	if err != nil {
		return nil, err
	}
	switch kind {
	case "database":
		engine, name, _ := strings.Cut(keys[0], ":")
		f.Set("kind", "databases")
		f.Set("items", engine+"/"+name)
	case "mailbox":
		f.Set("kind", "mailboxes")
		f["items"] = oldMailboxes(keys)
	default:
		f.Set("kind", "domains")
		f["items"] = keys
	}
	return f, nil
}
