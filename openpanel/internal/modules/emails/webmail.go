package emails

import (
	"context"
	"log"
	"net/http"
	"os/exec"
	"strconv"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

const (
	masterUser              = "openpanel"
	mailserverContainerName = "openadmin_mailserver"
	roundcubeContainerName  = "openadmin_roundcube"
	golubContainerName      = "openadmin_golub"
	// golub_sso.key and dovecot_master.key stay root's: opencli panel-svc signs golub tokens and writes roundcube's autologin
	// token, a panel that could read them could open every mailbox
)

func isIPv4(value string) bool {
	parts := strings.Split(value, ".")
	if len(parts) != 4 {
		return false
	}
	for _, p := range parts {
		if p == "" || len(p) > 3 {
			return false
		}
		for _, c := range p {
			if c < '0' || c > '9' {
				return false
			}
		}
		n, err := strconv.Atoi(p)
		if err != nil || n < 0 || n > 255 {
			return false
		}
	}
	return true
}

// GetWebmailDomain mirrors get_webmail_domain(), memoized 1h per username.
func GetWebmailDomain(ctx context.Context, a *appctx.App, currentUsername string) string {
	domain, _ := cache.Memoize(ctx, a.Cache, "get_webmail_domain:"+currentUsername, time.Hour, func() (string, error) {
		out, err := exec.CommandContext(ctx, "opencli", "email-webmail").Output()
		if err != nil {
			log.Printf("WEBMAIL - Error executing command: %v", err)
			return "", nil //nolint:nilerr // command failure -> empty, not an error response
		}
		output := strings.TrimSpace(string(out))

		if output != "" {
			if strings.Contains(output, "OpenPanel Community edition") {
				return "http://localhost", nil
			}
			if isIPv4(output) {
				return "http://" + output + ":8080/", nil
			}
			return "https://" + strings.TrimRight(output, "/") + "/", nil
		}

		if ip := webmailUserIP(ctx, a, currentUsername); ip != "" {
			return "http://" + ip + ":8080/", nil
		}
		return "http://localhost:8080/", nil
	})
	// outside the memo, an hour of ip links after the record shows up would be too long
	if strings.HasPrefix(domain, "https://") {
		return webmailOrIP(ctx, domain, webmailUserIP(ctx, a, currentUsername))
	}
	return domain
}

// webmailUserIP is the address webmail answers on for this user, their dedicated ip or the server's
func webmailUserIP(ctx context.Context, a *appctx.App, currentUsername string) string {
	if currentUsername == "" {
		return ""
	}
	if ip, ok := appctx.ReadDedicatedIPFromFile(currentUsername); ok {
		return ip
	}
	return a.GetCachedIPForUserOrPublicIPv4(ctx, currentUsername)
}

// runningWebmail says which webmail client runs, roundcube, golub or "" for none
func runningWebmail(ctx context.Context) string {
	out, err := exec.CommandContext(ctx, "opencli", "panel-svc", "containers").Output()
	if err != nil {
		log.Printf("WEBMAIL - Error checking Podman containers: %v", err)
		return ""
	}
	return webmailFromNames(string(out))
}

func webmailFromNames(names string) string {
	for _, n := range strings.Split(names, "\n") {
		switch strings.TrimSpace(n) {
		case golubContainerName:
			return "golub"
		case roundcubeContainerName:
			return "roundcube"
		}
	}
	return ""
}

// isWebmailRunning mirrors _is_webmail_running().
func isWebmailRunning(ctx context.Context) bool {
	return runningWebmail(ctx) != ""
}

// webmailAutologin returns the url that logs the browser into email, and the token in it
func webmailAutologin(ctx context.Context, client, webmailURL, email string) (string, string, error) {
	base := strings.TrimRight(webmailURL, "/")
	if client == "golub" {
		// opencli signs it with the key only root reads
		out, err := exec.CommandContext(ctx, "opencli", "panel-svc", "golub-sso", email).Output()
		if err != nil {
			return "", "", err
		}
		token := strings.TrimSpace(string(out))
		return base + "/sso?token=" + token, token, nil
	}
	token, err := createWebmailToken(ctx, email)
	if err != nil {
		return "", "", err
	}
	return base + "/autologin.php?token=" + token, token, nil
}

// mailserverExistsAndRunning mirrors mailserver_exists_and_running().
func mailserverExistsAndRunning(ctx context.Context) bool {
	out, err := exec.CommandContext(ctx, "opencli", "panel-svc", "containers", "-a").Output()
	if err != nil {
		log.Printf("WEBMAIL - Error checking mailserver container status: %v", err)
		return false
	}
	found := false
	for _, name := range strings.Split(string(out), "\n") {
		if name == mailserverContainerName {
			found = true
			break
		}
	}
	if !found {
		log.Printf("WEBMAIL - Container '%s' does not exist.", mailserverContainerName)
		return false
	}

	stateOut, err := exec.CommandContext(ctx, "opencli", "panel-svc", "running", mailserverContainerName).Output()
	if err != nil {
		log.Printf("WEBMAIL - Error checking mailserver container status: %v", err)
		return false
	}
	return strings.ToLower(strings.TrimSpace(string(stateOut))) == "true"
}

// ensureMasterUser makes sure the dovecot master user for webmail autologin exists, run once at startup (from Register(), not
// an unconditional package init, so importing this package in tests doesn't shell out to podman); opencli does it with the key
// only root reads
func ensureMasterUser(ctx context.Context) bool {
	if !mailserverExistsAndRunning(ctx) {
		log.Println("WEBMAIL - Mailserver is not available. Skipping dovecot setup.")
		return false
	}
	if err := exec.CommandContext(ctx, "opencli", "panel-svc", "mail-master", "ensure").Run(); err != nil {
		log.Printf("WEBMAIL - Error configuring dovecot master user: %v", err)
		return false
	}
	return true
}

// createWebmailToken has opencli leave a token for roundcube's autologin, opencli adds the master login so the panel never holds it
func createWebmailToken(ctx context.Context, email string) (string, error) {
	token := randomURLToken(32) // secrets.token_urlsafe(32)
	if err := exec.CommandContext(ctx, "opencli", "panel-svc", "webmail-token", "wmt_"+token, email).Run(); err != nil {
		return "", err
	}
	return token, nil
}

// handleWebmailLogin mirrors webmail_login().
func handleWebmailLogin(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	_, currentUsername, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	domains, _ := a.AllDomainsForUser(ctx, userID)
	userDomains := domainSet(domains)

	client := runningWebmail(ctx)
	if client == "" {
		web.FlashRedirect(a, w, r, "info", "Webmail service is not yet started, please contact Administrator to enable it.", "/emails")
		return
	}

	webmailURL := GetWebmailDomain(ctx, a, currentUsername)

	email := r.PathValue("email")
	if email == "" {
		ipAddress := reqip.ClientIP(r)
		_ = logger.RecordUserAction(a.Config, currentUsername, "accessed webmail login", ipAddress)
		http.Redirect(w, r, webmailURL, http.StatusFound)
		return
	}

	if !isValidEmail(email) {
		http.Error(w, "Invalid email format", http.StatusBadRequest)
		return
	}

	_, domain, _ := strings.Cut(email, "@")
	if !userDomains[domain] {
		http.Error(w, "You do not own this domain.", http.StatusForbidden)
		return
	}

	target, _, tokenErr := webmailAutologin(ctx, client, webmailURL, email)
	if tokenErr != nil {
		log.Printf("WEBMAIL - autologin for %s: %v", client, tokenErr)
		http.Redirect(w, r, webmailURL, http.StatusFound)
		return
	}
	ipAddress := reqip.ClientIP(r)
	_ = logger.RecordUserAction(a.Config, currentUsername, "accessed webmail for "+email, ipAddress)
	http.Redirect(w, r, target, http.StatusFound)
}
