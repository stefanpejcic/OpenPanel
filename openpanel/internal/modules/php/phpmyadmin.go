package php

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"strconv"
	"strings"
	"sync"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/apiregistry"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/sysinfo"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

const sharedPMAContainer = "phpmyadmin"

// getPMABaseURL builds the base URL phpMyAdmin is reachable at for this user, preferring a configured force-domain with SSL over the raw IP
func getPMABaseURL(ctx context.Context, a *appctx.App, currentUsername string) string {
	// not a.ForceDomain, that one is from when the panel started and 8888 gets closed once a new domain works
	if domain := sysinfo.GetOpenPanelDomain(ctx, a.Cache); domain != "" {
		dynamicIP := sysinfo.FetchPublicIP(ctx, a.Cache)
		if domain != dynamicIP && sysinfo.HasSSL(ctx, a.Cache, domain) {
			return "https://" + domain + ":2053"
		}
	}
	serverIP := a.GetCachedIPForUserOrPublicIPv4(ctx, currentUsername)
	return "http://" + serverIP + ":8888"
}

const (
	// the browser follows the redirect right away
	pmaTokenTTL = time.Minute
	// API clients pass the link on to a person
	pmaAPITokenTTL = 5 * time.Minute
	// www-data in the phpmyadmin image, pma.php runs as it
	pmaGID = 33
)

// pmaTokenLocks keeps two requests of one account from overwriting each other's token
var pmaTokenLocks sync.Map // userContext (string) -> *sync.Mutex

func pmaTokenLockFor(userContext string) *sync.Mutex {
	v, _ := pmaTokenLocks.LoadOrStore(userContext, &sync.Mutex{})
	return v.(*sync.Mutex)
}

// addPMAToken appends "<token> <unix expiry>" to the lines that are still valid, a link opened in another tab keeps working
func addPMAToken(old, token string, now time.Time, ttl time.Duration) string {
	var out strings.Builder
	for _, l := range strings.Split(old, "\n") {
		_, exp, _ := strings.Cut(l, " ")
		if t, err := strconv.ParseInt(exp, 10, 64); err == nil && t >= now.Unix() {
			out.WriteString(l + "\n")
		}
	}
	return out.String() + token + " " + strconv.FormatInt(now.Add(ttl).Unix(), 10) + "\n"
}

// newPMAToken makes a login token for one use, pma.php checks the expiry and remembers the used ones
func newPMAToken(ctx context.Context, a *appctx.App, userContext string, ttl time.Duration) (string, error) {
	lock := pmaTokenLockFor(userContext)
	lock.Lock()
	defer lock.Unlock()

	uid, err := a.GetUID(ctx, userContext)
	if err != nil {
		return "", err
	}
	tokenBytes := make([]byte, 32)
	if _, err := rand.Read(tokenBytes); err != nil {
		return "", err
	}
	token := hex.EncodeToString(tokenBytes)
	home := "/home/" + userContext
	old, _ := tenantfs.ReadFile(home + "/pma.token")
	// renamed over the old file, so pma.php never reads a half written one
	f, err := tenantfs.CreateTemp(home, ".pma.token.*")
	if err != nil {
		return "", err
	}
	tmp := f.Name()
	_, err = f.WriteString(addPMAToken(string(old), token, time.Now(), ttl))
	// without a sync the phpMyAdmin container can still see the old content through its mount
	if err == nil {
		err = f.Sync()
	}
	if cerr := f.Close(); err == nil {
		err = cerr
	}
	if err == nil {
		err = tenantfs.Lchown(tmp, uid, pmaGID)
	}
	if err == nil {
		err = tenantfs.Chmod(tmp, 0o640)
	}
	if err == nil {
		err = tenantfs.Rename(tmp, home+"/pma.token")
	}
	if err != nil {
		_ = tenantfs.Remove(tmp)
		return "", err
	}
	return token, nil
}

// mysqld creates its socket a few seconds after compose up returns and pma.php rejects the login until it exists
const pmaSocketWait = 30 * time.Second

func waitForMySQLSocket(ctx context.Context, userContext string) bool {
	sock := "/home/" + userContext + "/sockets/mysqld/mysqld.sock"
	deadline := time.Now().Add(pmaSocketWait)
	for {
		conn, err := net.DialTimeout("unix", sock, time.Second)
		if err == nil {
			conn.Close()
			return true
		}
		// socket is there but we can't connect as this uid, pma.php only checks it exists anyway
		if errors.Is(err, os.ErrPermission) {
			return true
		}
		if time.Now().After(deadline) || ctx.Err() != nil {
			return false
		}
		time.Sleep(200 * time.Millisecond)
	}
}

func isPMAContainerRunning(ctx context.Context) bool {
	out, err := exec.CommandContext(ctx, "opencli", "panel-svc", "running", sharedPMAContainer).Output()
	if err != nil {
		return false
	}
	return strings.TrimSpace(strings.ToLower(string(out))) == "true"
}

// errPMAUnavailable means the shared phpMyAdmin container isn't running
var errPMAUnavailable = errors.New("phpMyAdmin is not running")

// buildPHPMyAdminAutologinURL mints an autologin token and returns the pma.php URL for it once the user's mysql socket is up
func buildPHPMyAdminAutologinURL(ctx context.Context, a *appctx.App, currentUsername, userContext, db string, ttl time.Duration) (string, string, error) {
	start := time.Now()
	if !isPMAContainerRunning(ctx) {
		return "", "", errPMAUnavailable
	}

	docker.StartComposeServiceIfNotRunning(ctx, userContext, "sql")
	if !waitForMySQLSocket(ctx, userContext) {
		log.Printf("PHPMYADMIN - DEBUG - mysql socket not ready for context=%s after %s, returning url anyway", userContext, pmaSocketWait)
	}

	token, err := newPMAToken(ctx, a, userContext, ttl)
	if err != nil {
		log.Printf("PHPMYADMIN - DEBUG - newPMAToken failed for context=%s: %v", userContext, err)
		return "", "", err
	}
	log.Printf("PHPMYADMIN - DEBUG - wrote token for context=%s in %s", userContext, time.Since(start))

	phpmyadminURL := getPMABaseURL(ctx, a, currentUsername) + "/pma.php?user=" + userContext + "&token=" + token
	if db != "" {
		phpmyadminURL += "&db=" + url.QueryEscape(db)
	}

	return phpmyadminURL, token, nil
}

// handlePHPMyAdminRedirect sends the browser straight into phpMyAdmin via an autologin link
func handlePHPMyAdminRedirect(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	log.Printf("PHPMYADMIN - DEBUG - redirect request from %s: user=%s context=%s ua=%q", reqip.ClientIP(r), currentUsername, userContext, r.UserAgent())

	phpmyadminURL, token, err := buildPHPMyAdminAutologinURL(ctx, a, currentUsername, userContext, r.URL.Query().Get("db"), pmaTokenTTL)
	if errors.Is(err, errPMAUnavailable) {
		renderPHPMyAdminUnavailablePage(a, w, r, web.Tr(a, r, "Please contact support."), http.StatusServiceUnavailable)
		return
	}
	if err != nil {
		renderPHPMyAdminUnavailablePage(a, w, r, web.Tr(a, r, "Failed to generate autologin token."), http.StatusInternalServerError)
		return
	}

	log.Printf("PHPMYADMIN - DEBUG - redirecting context=%s to %s", userContext, strings.Replace(phpmyadminURL, token, "REDACTED", 1))

	ipAddress := reqip.ClientIP(r)
	_ = logger.RecordUserAction(a.Config, currentUsername, "opened phpMyAdmin", ipAddress)
	http.Redirect(w, r, phpmyadminURL, http.StatusFound)
}

// RegisterPHPMyAdminAPI wires the phpMyAdmin autologin API route onto mux, gated by the same "phpmyadmin" feature as the web routes
func RegisterPHPMyAdminAPI(mux *http.ServeMux, a *appctx.App) {
	apiregistry.Handle(mux, a, "phpmyadmin", "GET /api/phpmyadmin", func(w http.ResponseWriter, r *http.Request) { apiPHPMyAdminAutologin(a, w, r) })
}

// apiPHPMyAdminAutologin returns a ready-to-open phpMyAdmin autologin url instead of redirecting, so API clients can hand it to a browser
func apiPHPMyAdminAutologin(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	phpmyadminURL, _, err := buildPHPMyAdminAutologinURL(ctx, a, currentUsername, userContext, r.URL.Query().Get("db"), pmaAPITokenTTL)
	if errors.Is(err, errPMAUnavailable) {
		writeJSONError(w, http.StatusServiceUnavailable, "phpMyAdmin is not available, please contact support")
		return
	}
	if err != nil {
		writeJSONError(w, http.StatusInternalServerError, "failed to generate autologin token")
		return
	}

	_ = logger.RecordUserAction(a.Config, currentUsername, "generated phpMyAdmin autologin link via API", reqip.ClientIP(r))
	web.WriteJSON(w, http.StatusOK, map[string]string{
		"url":       phpmyadminURL,
		"login_url": getPMABaseURL(ctx, a, currentUsername) + "/index.php?manual=" + userContext,
	})
}

// handlePHPMyAdminLoginLink redirects to phpMyAdmin's manual login form for this user's context
func handlePHPMyAdminLoginLink(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	pmaBaseURL := getPMABaseURL(ctx, a, currentUsername)
	phpmyadminURL := pmaBaseURL + "/index.php?manual=" + userContext

	ipAddress := reqip.ClientIP(r)
	_ = logger.RecordUserAction(a.Config, currentUsername, "opened phpMyAdmin login form", ipAddress)
	http.Redirect(w, r, phpmyadminURL, http.StatusFound)
}
