package emails

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"net/http"
	"os/exec"
	"path"
	"sort"
	"strconv"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/parallel"
	"gist.github.com/stefanpejcic/openpanel/internal/core/paths"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// Mailbox is a mailbox folder on one of the user's domains, deleted accounts can leave one behind
type Mailbox struct {
	Address    string `json:"address"`
	Bytes      int64  `json:"bytes"`
	HasAccount bool   `json:"has_account"`
}

var errNoMailbox = errors.New("This mailbox doesn't exist or still has an email account.")

const mailboxesTTL = 2 * time.Minute

func mailboxesCacheKey(username string) string { return "mailboxes:" + username }

// mailDomainRoot is where a domain's mailboxes live: <storage>/<domain>, or ~/mail/<domain> with user_dir
func mailDomainRoot(userContext, domain string) (root, rel string) {
	if strings.HasPrefix(baseMailPath, "/") {
		return path.Clean(baseMailPath), domain
	}
	return "/home/" + userContext, path.Join("mail", domain)
}

// mailSegmentOK is one plain path segment: no slashes, not . or .., not hidden
func mailSegmentOK(s string) bool {
	return s != "" && len(s) <= 255 && !strings.ContainsAny(s, "/\\\x00") && !strings.HasPrefix(s, ".")
}

// liveAccounts asks the mailserver directly, the hour-long panel cache is too stale to delete on
var liveAccounts = func(ctx context.Context) (map[string]bool, error) {
	out, err := exec.CommandContext(ctx, "opencli", "email-setup", "email", "list").Output()
	if err != nil {
		return nil, err
	}
	have := map[string]bool{}
	for _, line := range strings.Split(string(out), "\n") {
		if f := strings.Fields(line); len(f) >= 2 && f[0] == "*" {
			have[strings.ToLower(f[1])] = true
		}
	}
	return have, nil
}

// listMailboxes reads the mailbox folders of domains without following symlinks, sizes from the files under each
func listMailboxes(userContext string, domains []string, have map[string]bool) []Mailbox {
	// one look in the folder above them, most domains have no mailboxes and asking for each takes long with thousands of domains
	type mailDir struct{ root, rel, domain string }
	seen := map[string]map[string]bool{}
	var dirs []mailDir
	for _, d := range domains {
		if !mailSegmentOK(d) {
			continue
		}
		rootDir, rel := mailDomainRoot(userContext, d)
		parent := path.Dir(rel)
		key := rootDir + "\x00" + parent
		if seen[key] == nil {
			seen[key] = map[string]bool{}
			if root, err := paths.OpenRoot(rootDir); err == nil {
				entries, _ := fs.ReadDir(root.FS(), parent)
				root.Close()
				for _, e := range entries {
					seen[key][e.Name()] = true
				}
			}
		}
		if seen[key][path.Base(rel)] {
			dirs = append(dirs, mailDir{rootDir, rel, d})
		}
	}
	var out []Mailbox
	for _, list := range parallel.Map(dirs, func(m mailDir) []Mailbox { return domainMailboxes(m.root, m.rel, m.domain, have) }) {
		out = append(out, list...)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Bytes > out[j].Bytes })
	return out
}

// domainMailboxes is listMailboxes for one domain
func domainMailboxes(rootDir, rel, domain string, have map[string]bool) []Mailbox {
	root, err := paths.OpenRoot(rootDir)
	if err != nil {
		return nil
	}
	defer root.Close()
	entries, err := fs.ReadDir(root.FS(), rel)
	if err != nil {
		return nil
	}
	var out []Mailbox
	for _, e := range entries {
		if !e.IsDir() || e.Type()&fs.ModeSymlink != 0 || !mailSegmentOK(e.Name()) {
			continue
		}
		addr := strings.ToLower(e.Name() + "@" + domain)
		var size int64
		fs.WalkDir(root.FS(), path.Join(rel, e.Name()), func(_ string, de fs.DirEntry, err error) error {
			if err == nil && de.Type().IsRegular() {
				if info, err := de.Info(); err == nil {
					size += info.Size()
				}
			}
			return nil
		})
		out = append(out, Mailbox{Address: addr, Bytes: size, HasAccount: have[addr]})
	}
	return out
}

// UserMailboxes lists mailbox folders on the user's domains, biggest first, empty if the mailserver doesn't answer
func UserMailboxes(ctx context.Context, a *appctx.App, userID int, username, userContext string) []Mailbox {
	list, _ := cache.Memoize(ctx, a.Cache, mailboxesCacheKey(username), mailboxesTTL, func() ([]Mailbox, error) {
		have, err := liveAccounts(ctx)
		if err != nil || len(have) == 0 {
			return nil, err
		}
		domains, _ := a.AllDomainsForUser(ctx, userID)
		names := make([]string, 0, len(domains))
		for _, d := range domains {
			names = append(names, strings.ToLower(d.DomainURL))
		}
		return listMailboxes(userContext, names, have), nil
	})
	return list
}

// deleteMailboxData removes one mailbox folder without an account, confined to its root so a symlink can't send it elsewhere
func deleteMailboxData(userContext, address string, userDomains map[string]bool, have map[string]bool) error {
	address = strings.ToLower(strings.TrimSpace(address))
	user, domain, ok := strings.Cut(address, "@")
	if !ok || !mailSegmentOK(user) || !mailSegmentOK(domain) || !userDomains[domain] || have[address] {
		return errNoMailbox
	}
	rootDir, rel := mailDomainRoot(userContext, domain)
	root, err := paths.OpenRoot(rootDir)
	if err != nil {
		return errNoMailbox
	}
	defer root.Close()
	target := path.Join(rel, user)
	if info, err := root.Lstat(target); err != nil || !info.IsDir() {
		return errNoMailbox
	}
	return root.RemoveAll(target)
}

// DeleteMailboxData deletes the stored emails of mailboxes that have no account anymore
func DeleteMailboxData(ctx context.Context, a *appctx.App, userID int, username, userContext string, addresses []string) (deleted, failed []string, err error) {
	have, err := liveAccounts(ctx)
	if err != nil || len(have) == 0 {
		return nil, addresses, errors.New("Could not check the email accounts, nothing was deleted.")
	}
	domains, _ := a.AllDomainsForUser(ctx, userID)
	set := map[string]bool{}
	for _, d := range domains {
		set[strings.ToLower(d.DomainURL)] = true
	}
	for _, addr := range addresses {
		addr = strings.ToLower(strings.TrimSpace(addr))
		if deleteMailboxData(userContext, addr, set, have) != nil {
			failed = append(failed, addr)
			continue
		}
		deleted = append(deleted, addr)
	}
	_ = a.Cache.Delete(ctx, mailboxesCacheKey(username))
	return deleted, failed, nil
}

// OrphanRow is one mailbox without an account in the /emails "without an account" list
type OrphanRow struct {
	Address string `json:"address"`
	Size    string `json:"size"`
	Bytes   int64  `json:"bytes"`
}

func orphanRows(list []Mailbox) []OrphanRow {
	rows := []OrphanRow{}
	for _, m := range list {
		if !m.HasAccount {
			rows = append(rows, OrphanRow{Address: m.Address, Size: web.FormatBytes(m.Bytes), Bytes: m.Bytes})
		}
	}
	return rows
}

// handleOrphansDelete takes {"emails": [...]} and deletes the stored emails of those without an account
func handleOrphansDelete(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, username, userContext, err := auth.Injected(a, r)
	if err != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]any{"message": "internal error"})
		return
	}
	var req struct {
		Emails []string `json:"emails"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&req); err != nil || len(req.Emails) == 0 || len(req.Emails) > 1000 {
		web.WriteJSON(w, http.StatusBadRequest, map[string]any{"message": web.Tr(a, r, "Select at least one mailbox.")})
		return
	}
	deleted, failed, err := DeleteMailboxData(ctx, a, userID, username, userContext, req.Emails)
	if err != nil {
		web.WriteJSON(w, http.StatusServiceUnavailable, map[string]any{"message": web.Tr(a, r, err.Error())})
		return
	}
	for _, addr := range deleted {
		_ = logger.RecordUserAction(a.Config, username, "deleted the stored emails of "+addr+", which had no email account", reqip.ClientIP(r))
	}
	status, msg := http.StatusOK, web.Tr(a, r, "Deleted the stored emails of %(count)s mailbox(es).", "count", strconv.Itoa(len(deleted)))
	if len(failed) > 0 {
		status, msg = http.StatusConflict, web.Tr(a, r, "Could not delete: %(emails)s", "emails", strings.Join(failed, ", "))
	}
	web.WriteJSON(w, status, map[string]any{"message": msg, "deleted": deleted, "orphans": orphanRows(UserMailboxes(ctx, a, userID, username, userContext))})
}
