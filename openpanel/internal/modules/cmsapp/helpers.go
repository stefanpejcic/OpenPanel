package cmsapp

import (
	"context"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/appkit"
	"gist.github.com/stefanpejcic/openpanel/internal/core/installmanifest"
	"gist.github.com/stefanpejcic/openpanel/internal/core/mysqlmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/webserver"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/php"
)

// validVersionRE matches a plain dotted numeric version like "5.0.2" - no slashes, no "..", nothing that could bend a download URL or archive path
var validVersionRE = regexp.MustCompile(`^[0-9]+(\.[0-9]+){1,3}$`)

// ValidVersion reports whether a user-supplied version is a plain dotted number safe to drop into an archive path or download URL - an empty string is not valid, callers treat "" as "use latest" before calling this
func ValidVersion(version string) bool {
	return validVersionRE.MatchString(version)
}

// subdirRE is what the install wizard lets through: plain folder names joined by /, an optional trailing /
var subdirRE = regexp.MustCompile(`^[A-Za-z0-9._-]+(/[A-Za-z0-9._-]+)*/?$`)

// IsValidSubdirectory reports whether an install folder is safe to append to a docroot, empty means the docroot itself
func IsValidSubdirectory(subdirectory string) bool {
	if subdirectory == "" {
		return true
	}
	if strings.Contains(subdirectory, "..") || !subdirRE.MatchString(subdirectory) {
		return false
	}
	for _, part := range strings.Split(strings.TrimSuffix(subdirectory, "/"), "/") {
		if part == "." {
			return false
		}
	}
	return true
}

// SymlinkDocroot points linkPath at target and gives the link itself to the user, Apache refuses a docroot symlink owned by root (AH00037)
func SymlinkDocroot(userContext, target, linkPath string) error {
	if err := tenantfs.Symlink(target, linkPath); err != nil {
		return err
	}
	if uid, err := podmanmanager.GetUID(userContext); err == nil {
		_ = tenantfs.Lchown(linkPath, uid, uid)
	}
	return nil
}

// EnsureContainerRunning starts the container if it isn't already running, polling briefly for it to come up
func EnsureContainerRunning(ctx context.Context, userContext, container string) bool {
	if docker.IsServiceRunning(ctx, userContext, container) {
		return true
	}
	docker.StartOrStopContainer(ctx, userContext, container, "activate", "detached")
	// checked often, a container usually comes up in a second or two
	const attempts = 60
	for i := 0; i < attempts; i++ {
		time.Sleep(500 * time.Millisecond)
		if docker.IsServiceRunning(ctx, userContext, container) {
			return true
		}
	}
	return false
}

// EmitCleanupDatabase drops a failed install's database and user, reporting on the NDJSON stream
func EmitCleanupDatabase(ctx context.Context, userContext, dbName, dbUser, dbHost string, emit func(map[string]any)) {
	_, _ = mysqlmanager.Exec(ctx, userContext, "DROP DATABASE IF EXISTS `"+dbName+"`", "")
	if _, execErr := mysqlmanager.Exec(ctx, userContext, "DROP USER IF EXISTS '"+dbUser+"'@'"+dbHost+"'", ""); execErr != nil {
		emit(map[string]any{"error": "Cleanup: failed to drop database/user: " + execErr.Error()})
		return
	}
	emit(map[string]any{"status": "Cleanup: dropped database `" + dbName + "` and user `" + dbUser + "`"})
}

func EscapePHPSingleQuoted(value string) string {
	value = strings.ReplaceAll(value, `\`, `\\`)
	value = strings.ReplaceAll(value, `'`, `\'`)
	return value
}

// CompareVersions compares two dotted numeric versions ("34.0.3" vs "9.2.1"), returns >0 if a > b
func CompareVersions(a, b string) int {
	partsA := strings.Split(a, ".")
	partsB := strings.Split(b, ".")
	for i := 0; i < len(partsA) || i < len(partsB); i++ {
		var na, nb int
		if i < len(partsA) {
			na, _ = strconv.Atoi(partsA[i])
		}
		if i < len(partsB) {
			nb, _ = strconv.Atoi(partsB[i])
		}
		if na != nb {
			return na - nb
		}
	}
	return 0
}

// RequestParams reads the domain/docroot query params a site action needs, checks ownership and resolves the PHP container to run it in
func RequestParams(ctx context.Context, a *appctx.App, r *http.Request, userID int, userContext string) (domain, docroot, phpContainer string, ok bool) {
	domain = r.URL.Query().Get("domain")
	docroot = r.URL.Query().Get("docroot")
	if domain == "" || docroot == "" {
		return "", "", "", false
	}
	// docroot ends up in crons.ini and container commands, so a newline here could write whole cron jobs
	if !appkit.SafeDocroot(docroot) {
		return "", "", "", false
	}

	mainDomain := domain
	if idx := strings.Index(domain, "/"); idx != -1 {
		mainDomain = domain[:idx]
	}
	if !a.CheckDomainBelongsToUser(ctx, userID, mainDomain) {
		return "", "", "", false
	}

	webServer := webserver.GetEnvFileValue(userContext, "WEB_SERVER")
	phpVersion := php.GetPHPVForDomain(ctx, a, userContext, mainDomain)
	phpContainer = webServer
	if !strings.Contains(strings.ToLower(webServer), "litespeed") {
		phpContainer = "php-fpm-" + phpVersion
	}
	return domain, docroot, phpContainer, true
}

// ReadConfig reads a site's config file in its PHP container until complete accepts it. The container may be in the middle of
// a restart (an ini or version change): a start is waited for and a read that came back cut off or failed is tried again
func ReadConfig(ctx context.Context, userContext, phpContainer, file string, complete func(content string) bool) (content string, ok bool, err error) {
	docker.StartComposeServiceIfNotRunning(ctx, userContext, phpContainer)
	argv := podmanmanager.PodmanArgv(userContext, "exec", phpContainer, "cat", file)
	return readUntil(ctx, 4, 500*time.Millisecond, complete, func() ([]byte, error) {
		return podmanmanager.Command(ctx, userContext, argv).Output()
	})
}

func readUntil(ctx context.Context, tries int, wait time.Duration, complete func(string) bool, read func() ([]byte, error)) (content string, ok bool, err error) {
	for i := 0; i < tries; i++ {
		if i > 0 {
			select {
			case <-ctx.Done():
				return content, false, ctx.Err()
			case <-time.After(wait):
			}
		}
		var out []byte
		if out, err = read(); err != nil {
			continue
		}
		if content = string(out); complete(content) {
			return content, true, nil
		}
	}
	return content, false, err
}

// EmitCleanupFiles clears a failed install's files but leaves installPath itself, it may be the domain's docroot
func EmitCleanupFiles(ctx context.Context, userContext, phpContainer, installPath string, emit func(map[string]any)) {
	if err := installmanifest.ClearContentsViaContainer(ctx, userContext, phpContainer, installPath); err != nil {
		emit(map[string]any{"status": "Cleanup: failed to remove files from " + installPath + ": " + err.Error()})
		return
	}
	emit(map[string]any{"status": "Cleanup: removed files from " + installPath})
}

// ShellLogs serves the output of script run in the site's PHP container with the docroot as $1, emptyMsg when it prints nothing
func ShellLogs(script, emptyMsg string) Handler {
	return func(a *appctx.App, w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		userID, _, userContext, err := auth.Injected(a, r)
		if err != nil {
			http.Error(w, "internal error", http.StatusInternalServerError)
			return
		}

		_, docroot, phpContainer, ok := RequestParams(ctx, a, r, userID, userContext)
		if !ok {
			http.Error(w, "domain and docroot are required, or you do not own this domain", http.StatusBadRequest)
			return
		}

		argv := podmanmanager.PodmanArgv(userContext, "exec", phpContainer, "sh", "-c", script, "sh", docroot)
		out, runErr := podmanmanager.Command(ctx, userContext, argv).CombinedOutput()
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		if runErr != nil {
			w.WriteHeader(http.StatusInternalServerError)
			_, _ = w.Write(out)
			return
		}
		if len(strings.TrimSpace(string(out))) == 0 {
			_, _ = w.Write([]byte(emptyMsg))
			return
		}
		_, _ = w.Write(out)
	}
}
