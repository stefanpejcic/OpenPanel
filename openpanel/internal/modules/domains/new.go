package domains

import (
	"bufio"
	"fmt"
	"net/http"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

var domainCharsRE = regexp.MustCompile(`^[a-zA-Z0-9.-]+$`)

// pathCharsRE matches the safe charset for a filesystem path segment - excludes quotes, backticks, semicolons etc, since these paths get interpolated into opencli SQL/shell commands downstream
var pathCharsRE = regexp.MustCompile(`^[a-zA-Z0-9._/-]+$`)

// resolveUnderVarWWWHTML resolves a path lexically (no symlink following, the path may not exist yet) and confirms it stays under the docroot base, used for onion key paths and docroot in handleDomainsNew
func resolveUnderVarWWWHTML(raw string) (resolved string, ok bool) {
	const base = "/var/www/html/"
	abs := raw
	if !filepath.IsAbs(abs) {
		abs = filepath.Join("/", abs)
	}
	cleaned := filepath.Clean(abs)
	if cleaned != strings.TrimSuffix(base, "/") && !strings.HasPrefix(cleaned+"/", base) {
		return cleaned, false
	}
	if !pathCharsRE.MatchString(cleaned) || insideBackups(cleaned) {
		return cleaned, false
	}
	return cleaned, true
}

// hasDotDot reports a .. path component
func hasDotDot(p string) bool {
	return strings.Contains("/"+p+"/", "/../")
}

// backupsDir holds every site's backups, database dumps and wp-config.php copies included, so a docroot there would publish them
const backupsDir = "/var/www/html/backups"

func insideBackups(cleaned string) bool {
	return cleaned == backupsDir || strings.HasPrefix(cleaned, backupsDir+"/")
}

const backupsDocrootError = "Docroot can't be the backups folder, it holds database dumps and copies of wp-config.php."

// newOnionDomain as the domain makes opencli generate a new Tor address with its keys
const newOnionDomain = ".onion"

var addedDomainRE = regexp.MustCompile(`(?m)^Domain (\S+) added successfully`)

// addedDomain is the name opencli printed, a generated address isn't known before that
func addedDomain(output, domainURL string) string {
	if m := addedDomainRE.FindStringSubmatch(output); m != nil {
		return m[1]
	}
	return domainURL
}

// domainsAddArgs leaves the docroot of a new Tor address to opencli unless the user picked a folder, it's named after the address
func domainsAddArgs(domainURL, username, docroot string) []string {
	args := []string{"domains-add", domainURL, username}
	if domainURL == newOnionDomain && (docroot == "/var/www/html" || docroot == "/var/www/html/"+newOnionDomain) {
		return args
	}
	return append(args, "--docroot", docroot)
}

func handleDomainsNew(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		renderNewDomainPage(a, w, r)
		return
	}

	ctx := r.Context()
	userID, _ := auth.UserID(r)
	currentUsername, userContext, err := injected(a, ctx, userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	_ = r.ParseForm()
	domainURL := r.Form.Get("domain_url")
	if domainURL == "" {
		web.FlashRedirect(a, w, r, "error", "Domain name is required", "/domains/new")
		return
	}

	skipContainers := r.Form.Get("skip_containers")
	providedDocroot := r.Form.Get("docroot")
	if providedDocroot == "" {
		providedDocroot = "/var/www/html/"
	}

	const userHomeDirectory = "/var/www/html/"
	homePrefix := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/"

	domainURL = strings.TrimSuffix(domainURL, ".")
	domainURL = strings.ToLower(domainURL)

	if !domainCharsRE.MatchString(domainURL) {
		web.FlashRedirect(a, w, r, "error", "Domain name contains invalid characters.", "/domains/new")
		return
	}

	var onionFlags []string
	if strings.HasSuffix(domainURL, ".onion") && domainURL != newOnionDomain {
		onionPublicKey := r.Form.Get("hs_ed25519_public_key")
		onionSecretKey := r.Form.Get("hs_ed25519_secret_key")

		if onionPublicKey == "" || onionSecretKey == "" {
			web.FlashRedirect(a, w, r, "error", "Paths for both public and secret files must be set for importing .onion domain.", "/domains/new")
			return
		}

		normalizedPublic, publicOK := resolveUnderVarWWWHTML(onionPublicKey)
		if !publicOK {
			web.FlashRedirect(a, w, r, "error", "Path for public file must start with /var/www/html/", "/domains/new")
			return
		}
		fullPublicKeyPath := filepath.Join(homePrefix, strings.TrimPrefix(normalizedPublic, userHomeDirectory))
		if info, statErr := tenantfs.Stat(fullPublicKeyPath); statErr != nil || info.IsDir() {
			web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "Public key file: %(onion_public_key)s does not exist!", "onion_public_key", onionPublicKey), "/domains/new")
			return
		}

		normalizedSecret, secretOK := resolveUnderVarWWWHTML(onionSecretKey)
		if !secretOK {
			web.FlashRedirect(a, w, r, "error", "Path for secret file must start with /var/www/html/", "/domains/new")
			return
		}
		fullSecretKeyPath := filepath.Join(homePrefix, strings.TrimPrefix(normalizedSecret, userHomeDirectory))
		if info, statErr := tenantfs.Stat(fullSecretKeyPath); statErr != nil || info.IsDir() {
			web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "Secret key file: %(onion_secret_key)s does not exist!", "onion_secret_key", onionSecretKey), "/domains/new")
			return
		}

		// raw paths can hold lnk/.. which Clean hides but the kernel follows, so only the cleaned ones go to opencli
		if hasDotDot(onionPublicKey) || hasDotDot(onionSecretKey) {
			web.FlashRedirect(a, w, r, "error", "Onion key paths can't contain '..'.", "/domains/new")
			return
		}
		onionFlags = []string{"--hs_ed25519_public_key", normalizedPublic, "--hs_ed25519_secret_key", normalizedSecret}
	}

	docroot, docrootOK := resolveUnderVarWWWHTML(providedDocroot)
	if !docrootOK {
		// refuse instead of pointing the domain at /var/www/html/ itself, it'd expose backups/ and wp-config copies
		web.FlashRedirect(a, w, r, "error", "Invalid document root. It must be a path inside /var/www/html/.", "/domains/new")
		return
	}

	// LIMITS
	injectedData, _ := a.InjectData(ctx, userID)
	planID, _ := injectedData["hosting_plan"].(int)
	domainsLimit := 0
	if plan, planErr := a.QueryPlanDetailsByID(ctx, planID); planErr == nil {
		domainsLimit = web.AtoiDefault(plan.DomainsLimit, 0)
	}

	if domainsLimit != 0 {
		existing, _ := a.AllDomainsForUser(ctx, userID)
		urls := make([]appctx.Domain, len(existing))
		for i, d := range existing {
			urls[i] = appctx.Domain{DomainURL: d.DomainURL}
		}
		mains, _ := appctx.Categorize(urls)
		if len(mains) >= domainsLimit {
			w.Header().Set("Content-Type", "text/event-stream")
			w.WriteHeader(http.StatusOK)
			fmt.Fprint(w, "Error: Reached the maximum allowed number of domains on this hosting plan.")
			return
		}
	}

	ipAddress := reqip.ClientIP(r)

	args := domainsAddArgs(domainURL, currentUsername, docroot)
	// only the one flag the form has, anything else would be passed to domains-add as an option
	if skipContainers == "--skip_containers" {
		args = append(args, skipContainers)
	}
	args = append(args, onionFlags...)
	args = append(args, "--debug")

	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	flusher, canFlush := w.(http.Flusher)

	cmd := exec.Command("opencli", args...)

	stdout, pipeErr := cmd.StdoutPipe()
	if pipeErr != nil {
		fmt.Fprintf(w, "Error: %s\n\n", pipeErr.Error())
		return
	}
	cmd.Stderr = cmd.Stdout

	if err := cmd.Start(); err != nil {
		fmt.Fprintf(w, "Error: %s\n\n", err.Error())
		return
	}

	scanner := bufio.NewScanner(stdout)
	scanner.Buffer(make([]byte, 64*1024), 1024*1024)
	added := domainURL
	for scanner.Scan() {
		added = addedDomain(scanner.Text(), added)
		fmt.Fprintf(w, "%s\n", scanner.Text())
		if canFlush {
			flusher.Flush()
		}
	}

	if waitErr := cmd.Wait(); waitErr != nil {
		fmt.Fprintf(w, "Error adding domain %s\n\n", domainURL)
	} else {
		_ = logger.RecordUserAction(a.Config, currentUsername, "added domain "+added, ipAddress)
	}
	if canFlush {
		flusher.Flush()
	}
}
