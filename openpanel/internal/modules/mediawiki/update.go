package mediawiki

import (
	"context"
	"net/http"
	"os/exec"
	"path/filepath"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/appkit"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/webserver"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/php"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// unpackMediaWikiUpdateArchive replaces everything except LocalSettings.php and images/
func unpackMediaWikiUpdateArchive(ctx context.Context, archivePath, installPath string) error {
	tmpDir := installPath + ".update-tmp"
	defer tenantfs.RemoveAll(tmpDir)
	if err := tenantfs.MkdirAll(tmpDir, 0o755); err != nil {
		return err
	}
	if err := tenantfs.ExtractTar(ctx, archivePath, tmpDir, 1); err != nil {
		return err
	}
	return tenantfs.ReplaceContents(tmpDir, installPath, "LocalSettings.php", "images")
}

// handleMediaWikiUpdate replaces the code and runs maintenance/update.php --quick, streams NDJSON
func handleMediaWikiUpdate(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/x-ndjson")
	flusher, canFlush := w.(http.Flusher)
	emit := func(v map[string]any) { web.WriteNDJSON(w, flusher, canFlush, v) }

	selectedDomain := r.URL.Query().Get("domain")
	docroot := r.URL.Query().Get("docroot")
	if selectedDomain == "" || docroot == "" {
		emit(map[string]any{"error": web.Tr(a, r, "Missing required domain/docroot.")})
		return
	}
	domain := selectedDomain
	if idx := strings.Index(selectedDomain, "/"); idx != -1 {
		domain = selectedDomain[:idx]
	}
	if !a.CheckDomainBelongsToUser(ctx, userID, domain) {
		emit(map[string]any{"error": web.Tr(a, r, "You do not own this domain.")})
		return
	}
	// a "../.." in docroot could leave the account's volume
	if !appkit.SafeDocroot(docroot) {
		emit(map[string]any{"error": "invalid docroot"})
		return
	}

	emit(map[string]any{"status": "Checking if existing installation processes are running.."})
	if err := appkit.CreateLockFile(currentUsername, appkit.InstallTarget(selectedDomain, "")); err != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Error creating lock file: %(error)s", "error", err.Error())})
		return
	}
	defer appkit.RemoveLockFile(currentUsername, appkit.InstallTarget(selectedDomain, ""))

	webServer := webserver.GetEnvFileValue(userContext, "WEB_SERVER")
	isLitespeed := strings.Contains(strings.ToLower(webServer), "litespeed")
	phpVersion := php.GetPHPVForDomain(ctx, a, userContext, domain)
	phpContainer := webServer
	if !isLitespeed {
		phpContainer = "php-fpm-" + phpVersion
	}

	emit(map[string]any{"status": "Starting PHP container: " + phpContainer})
	if !cmsapp.EnsureContainerRunning(ctx, userContext, phpContainer) {
		emit(map[string]any{"error": web.Tr(a, r, "PHP container failed to start. Please check it from Services.")})
		return
	}

	version, latestErr := latestMediaWikiVersion(ctx)
	if latestErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Could not determine latest MediaWiki version: %(error)s", "error", latestErr.Error())})
		return
	}
	branch := mediawikiBranchForVersion(version)
	if branch == "" {
		emit(map[string]any{"error": web.Tr(a, r, "Could not determine MediaWiki release branch for version %(version)s", "version", version)})
		return
	}

	htmlVolume := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/"
	docrootWithoutWWW := strings.TrimPrefix(strings.TrimPrefix(docroot, "/var/www/html/"), "/")
	hostOSPath := filepath.Join(htmlVolume, docrootWithoutWWW)

	archiveName := "mediawiki-" + version + ".tar.gz"
	archiveDir := "/etc/openpanel/mediawiki/archives"
	archivePath := filepath.Join(archiveDir, archiveName)
	if _, statErr := tenantfs.Stat(archivePath); statErr != nil {
		downloadURL := "https://releases.wikimedia.org/mediawiki/" + branch + "/" + archiveName
		emit(map[string]any{"status": "Downloading " + downloadURL})
		_ = tenantfs.MkdirAll(archiveDir, 0o755)
		if runErr := exec.CommandContext(ctx, "wget", "-q", "-O", archivePath, downloadURL).Run(); runErr != nil {
			emit(map[string]any{"error": web.Tr(a, r, "Error downloading MediaWiki %(version)s: %(error)s", "version", version, "error", runErr.Error())})
			return
		}
	} else {
		emit(map[string]any{"status": "Using existing archive " + archivePath})
	}

	emit(map[string]any{"status": "Replacing core files (preserving LocalSettings.php and images/)"})
	if unpackErr := unpackMediaWikiUpdateArchive(ctx, archivePath, hostOSPath); unpackErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Error extracting MediaWiki archive: %(error)s", "error", unpackErr.Error())})
		return
	}

	emit(map[string]any{"status": "Setting files permissions and owner to '" + userContext + "'"})
	if uid, uidErr := podmanmanager.GetUID(userContext); uidErr == nil {
		_ = tenantfs.ChownR(hostOSPath, uid, uid)
	}

	emit(map[string]any{"status": "Running maintenance/update.php"})
	updateArgv := podmanmanager.PodmanArgv(userContext, "exec", phpContainer, "php", docroot+"/maintenance/update.php", "--quick")
	out, runErr := podmanmanager.Command(ctx, userContext, updateArgv).CombinedOutput()
	if runErr != nil {
		emit(map[string]any{"error": "maintenance/update.php failed: " + strings.TrimSpace(string(out))})
		return
	}

	if _, execErr := a.DB.ExecContext(ctx, "UPDATE sites SET version = ? WHERE site_name = ? AND type = 'mediawiki'", version, selectedDomain); execErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Update completed, but failed to record new version: %(error)s", "error", execErr.Error())})
		return
	}

	_ = logger.RecordUserAction(a.Config, currentUsername, "updated MediaWiki website "+selectedDomain, reqip.ClientIP(r))
	emit(map[string]any{"status": "Update completed!", "version": version})
}
