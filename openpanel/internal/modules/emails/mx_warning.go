package emails

import (
	"context"
	"errors"
	"net"
	"net/http"
	"sort"
	"strings"
	"sync"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// incomingMail is where mail for a domain with mailboxes here goes: remote, none, or empty when it arrives here or DNS couldn't say
type incomingMail struct {
	Status   string   `json:"status"`
	MX       []string `json:"mx,omitempty"`
	MailHere bool     `json:"mail_here"`
}

// dnsNotFound is a real "no such record", a timeout or SERVFAIL must never turn into a warning
func dnsNotFound(err error) bool {
	var de *net.DNSError
	return errors.As(err, &de) && de.IsNotFound
}

func anyOurs(ips []string, ours map[string]bool) bool {
	for _, ip := range ips {
		if ours[ip] {
			return true
		}
	}
	return false
}

// checkIncomingMail is like checkMX but stays quiet on any lookup failure, a wrong warning could make the user break working mail
func checkIncomingMail(ctx context.Context, a *appctx.App, domain, serverIP string) incomingMail {
	ours := ourMailIPs(ctx, a, serverIP)
	mxs, err := dnsMX(ctx, domain)
	if err != nil && !dnsNotFound(err) {
		return incomingMail{}
	}
	var res incomingMail
	if len(mxs) == 0 {
		// no MX means mail goes to the domain's own A record
		ips, err := dnsHost(ctx, domain)
		if (err != nil && !dnsNotFound(err)) || anyOurs(ips, ours) {
			return incomingMail{}
		}
		res.Status = "none"
	} else {
		sort.SliceStable(mxs, func(i, j int) bool { return mxs[i].Pref < mxs[j].Pref })
		for _, m := range mxs {
			name := strings.TrimSuffix(m.Host, ".")
			ips, err := dnsHost(ctx, name)
			if (err != nil && !dnsNotFound(err)) || anyOurs(ips, ours) {
				return incomingMail{}
			}
			res.MX = append(res.MX, name)
		}
		res.Status = "remote"
	}
	ips, _ := dnsHost(ctx, "mail."+domain)
	res.MailHere = anyOurs(ips, ours)
	return res
}

// mailboxDomains is every domain that has at least one mailbox, sorted
func mailboxDomains(lines []string) []string {
	seen := map[string]bool{}
	var out []string
	for _, line := range lines {
		_, domain, ok := strings.Cut(strings.ToLower(parseEmailListRow(line).Address), "@")
		if ok && domain != "" && !seen[domain] {
			seen[domain] = true
			out = append(out, domain)
		}
	}
	sort.Strings(out)
	return out
}

// mxWarningMessage is the toast text, worded so someone using another mail provider doesn't go and change a working MX
func mxWarningMessage(a *appctx.App, r *http.Request, domain, serverIP string, in incomingMail) string {
	newMX := "mail." + domain
	var msg string
	if in.Status == "none" {
		msg = web.Tr(a, r, "%(domain)s has no MX record, so incoming emails for it are not delivered to this server. This is fine if you don't receive emails for this domain or use another email service. Only if you want to receive emails on this server, add an MX record for %(domain)s that points to %(new_mx)s.", "domain", domain, "new_mx", newMX)
	} else {
		msg = web.Tr(a, r, "MX records for %(domain)s are not pointing to this server. This means incoming emails for %(domain)s are currently delivered to %(mx)s and not to this server. This is perfectly fine if you use another email service. Only if you want to receive emails on this server instead, update the MX records of %(domain)s to point to %(new_mx)s.", "domain", domain, "mx", strings.Join(in.MX, ", "), "new_mx", newMX)
	}
	if !in.MailHere {
		msg += " " + web.Tr(a, r, "%(new_mx)s also needs an A record pointing to %(ip)s, without a proxy.", "new_mx", newMX, "ip", serverIP)
	}
	return msg
}

// handleEmailsMXCheck returns a toast for each domain with mailboxes here whose incoming mail goes elsewhere, the accounts page asks for it after loading so DNS never slows the page
func handleEmailsMXCheck(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	_, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	issues := []map[string]any{}
	serverIP := getDedicatedOrSharedIP(ctx, currentUsername)
	// without a real IP every domain would look remote
	if net.ParseIP(serverIP) == nil {
		web.WriteJSON(w, http.StatusOK, map[string]any{"issues": issues})
		return
	}
	domains, _ := a.AllDomainsForUser(ctx, userID)
	mailDomains := mailboxDomains(GetEmailList(ctx, a, userID, currentUsername, domainSet(domains)))

	results := make([]incomingMail, len(mailDomains))
	var wg sync.WaitGroup
	sem := make(chan struct{}, 8)
	for i, domain := range mailDomains {
		wg.Add(1)
		sem <- struct{}{}
		go func(i int, domain string) {
			defer wg.Done()
			defer func() { <-sem }()
			results[i], _ = cache.Memoize(ctx, a.Cache, "emails.incoming:"+domain+":"+serverIP, 10*time.Minute, func() (incomingMail, error) {
				return checkIncomingMail(ctx, a, domain, serverIP), nil
			})
		}(i, domain)
	}
	wg.Wait()

	for i, domain := range mailDomains {
		in := results[i]
		if in.Status == "" {
			continue
		}
		// a changed MX gets a new id so it shows again right away instead of after a week
		issues = append(issues, map[string]any{
			"id":        "mx:" + domain + ":" + in.Status + ":" + strings.Join(in.MX, ","),
			"severity":  "info",
			"permanent": true,
			"message":   mxWarningMessage(a, r, domain, serverIP, in),
		})
	}
	web.WriteJSON(w, http.StatusOK, map[string]any{"issues": issues})
}
