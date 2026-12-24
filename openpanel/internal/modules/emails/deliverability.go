package emails

import (
	"context"
	"errors"
	"log"
	"net"
	"net/http"
	"os/exec"
	"regexp"
	"slices"
	"strings"
	"sync"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

const (
	dkimKeysBasePath = "/usr/local/mail/openmail/docker-data/dms/config/opendkim/keys"
	zoneTemplatePath = "/etc/openpanel/bind9/zone_template.txt"
)

var quotedChunkRE = regexp.MustCompile(`"([^"]*)"`)

// errNoDKIMKey means the mail server answered and the domain has no key, as opposed to the mail server not being reachable
var errNoDKIMKey = errors.New("no dkim key for the domain")

// readMailserverDKIMFile reads mail.txt through the mail server container, the panel container doesn't mount /usr/local/mail, a var so tests don't need podman
var readMailserverDKIMFile = func(ctx context.Context, domain string) ([]byte, error) {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	out, err := exec.CommandContext(ctx, "opencli", "panel-svc", "mail-dkim", domain).Output()
	// cat exits 1 for a missing file, podman's own failures are 125-127
	var ee *exec.ExitError
	if errors.As(err, &ee) && ee.ExitCode() == 1 {
		return nil, errNoDKIMKey
	}
	return out, err
}

// parseDKIMRecord joins the quoted chunks of an opendkim mail.txt into the TXT value
func parseDKIMRecord(content string) (string, bool) {
	chunks := quotedChunkRE.FindAllStringSubmatch(content, -1)
	if len(chunks) == 0 {
		return "", false
	}
	var sb strings.Builder
	for _, m := range chunks {
		sb.WriteString(m[1])
	}
	return sb.String(), true
}

// readDKIMExpectedRecord reads the domain's DKIM record from the host path or the mail server container, noKey only when the mail server confirms there's none
func readDKIMExpectedRecord(ctx context.Context, domain string) (record string, ok bool, noKey bool) {
	if !safeDomainPath(domain) {
		return "", false, false
	}
	content, err := tenantfs.ReadFile(dkimKeysBasePath + "/" + domain + "/mail.txt")
	if err != nil {
		if content, err = readMailserverDKIMFile(ctx, domain); err != nil {
			return "", false, errors.Is(err, errNoDKIMKey)
		}
	}
	record, ok = parseDKIMRecord(string(content))
	return record, ok, false
}

func safeDomainPath(domain string) bool {
	return domain != "" && !strings.ContainsAny(domain, `/\`) && !strings.Contains(domain, "..")
}

// zoneTemplateText reads the BIND zone template file, memoized 5 minutes.
func zoneTemplateText(ctx context.Context, a *appctx.App) string {
	text, _ := cache.Memoize(ctx, a.Cache, "email_zone_template_text", 5*time.Minute, func() (string, error) {
		data, err := tenantfs.ReadFile(zoneTemplatePath)
		if err != nil {
			return "", nil //nolint:nilerr // a missing template file just yields ""
		}
		return string(data), nil
	})
	return text
}

// defaultSPFRecord returns the default SPF record for serverIP, parsed out of the zone template if present, falling back to a generic record
func defaultSPFRecord(ctx context.Context, a *appctx.App, serverIP string) string {
	for _, line := range strings.Split(zoneTemplateText(ctx, a), "\n") {
		if strings.Contains(line, "spf1") {
			if m := quotedChunkRE.FindStringSubmatch(line); m != nil {
				return strings.ReplaceAll(m[1], "{server_ip}", serverIP)
			}
		}
	}
	return "v=spf1 ip4:" + serverIP + " +a +mx ~all"
}

// defaultDMARCRecord returns the default DMARC record, parsed out of the zone template if present, falling back to a generic "p=none" policy
func defaultDMARCRecord(ctx context.Context, a *appctx.App) string {
	for _, line := range strings.Split(zoneTemplateText(ctx, a), "\n") {
		if strings.Contains(line, "_dmarc") {
			if m := quotedChunkRE.FindStringSubmatch(line); m != nil {
				return m[1]
			}
		}
	}
	return "v=DMARC1; p=none;"
}

// dnsAllowed is false when the DNS module is off or the user doesn't have the feature, DNS records aren't looked up then
func dnsAllowed(ctx context.Context, a *appctx.App, username string) bool {
	if !a.ModuleEnabled("dns") {
		return false
	}
	features, err := a.LoadUserFeatures(ctx, username, "")
	return err == nil && slices.Contains(features, "dns")
}

const dnsOffMsg = "DNS is turned off for this account, so DNS records aren't checked."

// queryTXTRecords looks up TXT records for name; each returned string is one record's chunks joined together
func queryTXTRecords(name string) []string {
	records, err := net.LookupTXT(name)
	if err != nil {
		return nil
	}
	return records
}

// DeliverabilityCheck is the result of checking a domain's DKIM/SPF/DMARC deliverability status
type DeliverabilityCheck struct {
	Domain   string            `json:"domain"`
	ServerIP string            `json:"server_ip"`
	OK       bool              `json:"ok"`
	MX       DeliverabilityRec `json:"mx"`
	DKIM     DeliverabilityRec `json:"dkim"`
	SPF      DeliverabilityRec `json:"spf"`
	DMARC    DeliverabilityRec `json:"dmarc"`
	// DKIMKeyMissing is true when the mail server has no key for the domain yet
	DKIMKeyMissing bool `json:"dkim_key_missing"`
	// DNS says whether the records are published from this server or have to be added at another DNS provider
	DNS DNSHosting `json:"dns"`
}

// DeliverabilityRec is one of DKIM/SPF/DMARC's status+current+expected.
type DeliverabilityRec struct {
	Type     string  `json:"type"`
	Name     string  `json:"name"`
	Status   string  `json:"status"`
	Current  *string `json:"current"`
	Expected *string `json:"expected"`
}

func strPtr(s string, ok bool) *string {
	if !ok {
		return nil
	}
	return &s
}

// dkimStatusFor is "unverified" when DNS has a record but the server has no key to compare it with, that's not a mismatch
func dkimStatusFor(current string, currentOK bool, expected string, expectedOK bool) string {
	switch {
	case !currentOK:
		return "missing"
	case !expectedOK:
		return "unverified"
	case strings.TrimSpace(current) == strings.TrimSpace(expected):
		return "ok"
	default:
		return "mismatch"
	}
}

// checkDomainDeliverability compares the domain's live DKIM/SPF/DMARC DNS records against the expected values and reports a status for each
func checkDomainDeliverability(ctx context.Context, a *appctx.App, domain, serverIP string) DeliverabilityCheck {
	dkimExpected, dkimExpectedOK, dkimNoKey := readDKIMExpectedRecord(ctx, domain)
	dkimTXT := queryTXTRecords("mail._domainkey." + domain)
	var dkimCurrent string
	dkimCurrentOK := len(dkimTXT) > 0
	if dkimCurrentOK {
		dkimCurrent = dkimTXT[0]
	}

	dkimStatus := dkimStatusFor(dkimCurrent, dkimCurrentOK, dkimExpected, dkimExpectedOK)

	spfRecords := queryTXTRecords(domain)
	var spfCurrent string
	spfCurrentOK := false
	for _, r := range spfRecords {
		if strings.HasPrefix(strings.ToLower(r), "v=spf1") {
			spfCurrent = r
			spfCurrentOK = true
			break
		}
	}
	spfExpected := defaultSPFRecord(ctx, a, serverIP)

	spfStatus := "missing"
	if spfCurrentOK && serverIP != "" && strings.Contains(spfCurrent, "ip4:"+serverIP) {
		spfStatus = "ok"
	} else if spfCurrentOK {
		spfStatus = "wrong_ip"
	}

	dmarcRecords := queryTXTRecords("_dmarc." + domain)
	var dmarcCurrent string
	dmarcCurrentOK := false
	for _, r := range dmarcRecords {
		if strings.HasPrefix(strings.ToLower(r), "v=dmarc1") {
			dmarcCurrent = r
			dmarcCurrentOK = true
			break
		}
	}
	dmarcExpected := defaultDMARCRecord(ctx, a)
	dmarcStatus := "missing"
	if dmarcCurrentOK {
		dmarcStatus = "ok"
	}

	return DeliverabilityCheck{
		Domain: domain, ServerIP: serverIP, DKIMKeyMissing: dkimNoKey,
		OK:    dkimStatus == "ok" && spfStatus == "ok" && dmarcStatus == "ok",
		DKIM:  DeliverabilityRec{Type: "TXT", Name: "mail._domainkey." + domain, Status: dkimStatus, Current: strPtr(dkimCurrent, dkimCurrentOK), Expected: strPtr(dkimExpected, dkimExpectedOK)},
		SPF:   DeliverabilityRec{Type: "TXT", Name: domain, Status: spfStatus, Current: strPtr(spfCurrent, spfCurrentOK), Expected: strPtr(spfExpected, true)},
		DMARC: DeliverabilityRec{Type: "TXT", Name: "_dmarc." + domain, Status: dmarcStatus, Current: strPtr(dmarcCurrent, dmarcCurrentOK), Expected: strPtr(dmarcExpected, true)},
		MX:    checkMX(ctx, a, domain, serverIP),
		DNS:   checkDNSHosting(ctx, a, domain, serverIP),
	}
}

// handleEmailsDeliverability renders (or, with ?output=json, returns) the deliverability status of every domain owned by the current user
func handleEmailsDeliverability(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	_, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	domains, _ := a.AllDomainsForUser(ctx, userID)

	dnsOn := dnsAllowed(ctx, a, currentUsername)
	if r.URL.Query().Get("output") == "json" {
		if !dnsOn {
			web.WriteJSON(w, http.StatusForbidden, map[string]string{"error": web.Tr(a, r, dnsOffMsg)})
			return
		}
		serverIP := getDedicatedOrSharedIP(ctx, currentUsername)

		results := make([]DeliverabilityCheck, len(domains))
		var wg sync.WaitGroup
		sem := make(chan struct{}, 8)
		for i, d := range domains {
			wg.Add(1)
			sem <- struct{}{}
			go func(i int, domainURL string) {
				defer wg.Done()
				defer func() { <-sem }()
				results[i] = checkDomainDeliverability(ctx, a, domainURL, serverIP)
			}(i, d.DomainURL)
		}
		wg.Wait()

		web.WriteJSON(w, http.StatusOK, map[string]any{"domains": results})
		return
	}

	renderDeliverabilityPage(a, w, r, domains, !dnsOn)
}

// handleEmailDeliverabilityDomain renders (or, with ?output=json, returns) the deliverability status for a single domain
func handleEmailDeliverabilityDomain(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	_, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	domain := r.PathValue("domain")
	if !a.CheckExactDomainBelongsToUser(ctx, userID, domain) {
		http.Error(w, "You do not own this domain.", http.StatusForbidden)
		return
	}

	dnsOn := dnsAllowed(ctx, a, currentUsername)
	if r.URL.Query().Get("output") == "json" {
		if !dnsOn {
			web.WriteJSON(w, http.StatusForbidden, map[string]string{"error": web.Tr(a, r, dnsOffMsg)})
			return
		}
		serverIP := getDedicatedOrSharedIP(ctx, currentUsername)
		web.WriteJSON(w, http.StatusOK, checkDomainDeliverability(ctx, a, domain, serverIP))
		return
	}

	if !dnsOn {
		// the list says why
		http.Redirect(w, r, "/emails/deliverability", http.StatusFound)
		return
	}
	renderDeliverabilityDomainPage(a, w, r, domain)
}

// handleGenerateDKIM makes a DKIM key for a domain that has none, never for one that has, since that would break the published record
func handleGenerateDKIM(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	domain := r.PathValue("domain")
	if !a.CheckExactDomainBelongsToUser(ctx, userID, domain) || !safeDomainPath(domain) {
		web.WriteJSON(w, http.StatusForbidden, map[string]any{"success": false, "error": web.Tr(a, r, "You do not own this domain.")})
		return
	}
	if !canGenerateDKIM(ctx, domain) {
		web.WriteJSON(w, http.StatusConflict, map[string]any{"success": false, "error": web.Tr(a, r, "This domain already has a DKIM key, or the mail server is not running.")})
		return
	}
	cctx, cancel := context.WithTimeout(ctx, 2*time.Minute)
	defer cancel()
	out, err := runGenerateDKIM(cctx, domain)
	if err != nil {
		log.Printf("EMAILS - DKIM generation for %s failed: %v: %s", domain, err, strings.TrimSpace(string(out)))
		web.WriteJSON(w, http.StatusInternalServerError, map[string]any{"success": false, "error": web.Tr(a, r, "Could not generate a DKIM key.")})
		return
	}
	if _, ok, _ := readDKIMExpectedRecord(ctx, domain); !ok {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]any{"success": false, "error": web.Tr(a, r, "Could not generate a DKIM key.")})
		return
	}
	web.WriteJSON(w, http.StatusOK, map[string]any{"success": true})
}

// canGenerateDKIM is only true when the mail server confirms the domain has no key
func canGenerateDKIM(ctx context.Context, domain string) bool {
	_, ok, noKey := readDKIMExpectedRecord(ctx, domain)
	return !ok && noKey
}

// runGenerateDKIM is a var so tests don't run opencli
var runGenerateDKIM = func(ctx context.Context, domain string) ([]byte, error) {
	return exec.CommandContext(ctx, "opencli", "email-setup", "config", "dkim", "domain", domain).CombinedOutput()
}
