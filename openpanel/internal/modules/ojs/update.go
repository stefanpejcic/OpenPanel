package ojs

import (
	"net/http"
	"os"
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

// handleOJSUpdate extracts the new version into a fresh sibling directory, copies the old config.inc.php across unmodified, atomically repoints the docroot symlink, then runs tools/upgrade.php upgrade - on failure the symlink is pointed back at the untouched old tree so a bad upgrade never leaves the site down
func handleOJSUpdate(a *appctx.App, w http.ResponseWriter, r *http.Request) {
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
	if selectedDomain == "" {
		emit(map[string]any{"error": web.Tr(a, r, "Missing required domain.")})
		return
	}
	domain := selectedDomain
	if idx := strings.Index(selectedDomain, "/"); idx != -1 {
		domain = selectedDomain[:idx]
		// only the domain part is ownership-checked, so the rest must stay a plain subfolder
		if !cmsapp.IsValidSubdirectory(selectedDomain[idx+1:]) {
			emit(map[string]any{"error": web.Tr(a, r, "Invalid domain.")})
			return
		}
	}
	if !a.CheckDomainBelongsToUser(ctx, userID, domain) {
		emit(map[string]any{"error": web.Tr(a, r, "You do not own this domain.")})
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

	requestedVersion := strings.TrimSpace(r.URL.Query().Get("ojs_version"))
	var dotted string
	if requestedVersion == "" {
		latest, latestErr := latestOJSVersion(ctx)
		if latestErr != nil {
			emit(map[string]any{"error": web.Tr(a, r, "Could not determine latest OJS version: %(error)s", "error", latestErr.Error())})
			return
		}
		dotted = latest.Dotted
	} else {
		resolved, resolveErr := findOJSVersion(ctx, requestedVersion)
		if resolveErr != nil {
			emit(map[string]any{"error": resolveErr.Error()})
			return
		}
		dotted = resolved.Dotted
	}

	slug := appkit.SiteSlug(selectedDomain)
	htmlVolume := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/"
	approotHostPath := filepath.Join(htmlVolume, slug+"_ojsapp")
	newApprootHostPath := approotHostPath + ".new"
	newApprootContainerPath := "/var/www/html/" + slug + "_ojsapp.new"

	archiveName := "ojs-" + dotted + ".tar.gz"
	archiveDir := "/etc/openpanel/ojs/archives"
	archivePath := filepath.Join(archiveDir, archiveName)
	if _, statErr := tenantfs.Stat(archivePath); statErr != nil {
		downloadURL := ojsDownloadURL(dotted)
		emit(map[string]any{"status": "Downloading " + downloadURL})
		_ = tenantfs.MkdirAll(archiveDir, 0o755)
		if runErr := exec.CommandContext(ctx, "wget", "-q", "-O", archivePath, downloadURL).Run(); runErr != nil {
			emit(map[string]any{"error": web.Tr(a, r, "Error downloading OJS %(version)s: %(error)s", "version", dotted, "error", runErr.Error())})
			return
		}
	} else {
		emit(map[string]any{"status": "Using existing archive " + archivePath})
	}

	emit(map[string]any{"status": "Extracting new version to a fresh directory"})
	_ = tenantfs.RemoveAll(newApprootHostPath)
	if unpackErr := unpackOJSArchive(ctx, archivePath, newApprootHostPath); unpackErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Error extracting OJS archive: %(error)s", "error", unpackErr.Error())})
		_ = tenantfs.RemoveAll(newApprootHostPath)
		return
	}

	emit(map[string]any{"status": "Copying existing config.inc.php into the new version"})
	oldConfigPath := filepath.Join(approotHostPath, "config.inc.php")
	newConfigPath := filepath.Join(newApprootHostPath, "config.inc.php")
	configContent, readErr := tenantfs.ReadFile(oldConfigPath)
	if readErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Could not read existing config.inc.php: %(error)s", "error", readErr.Error())})
		_ = tenantfs.RemoveAll(newApprootHostPath)
		return
	}
	if writeErr := tenantfs.WriteFile(newConfigPath, configContent, 0o644); writeErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Could not write config.inc.php into new version: %(error)s", "error", writeErr.Error())})
		_ = tenantfs.RemoveAll(newApprootHostPath)
		return
	}

	emit(map[string]any{"status": "Setting files permissions and owner to '" + userContext + "'"})
	if uid, uidErr := podmanmanager.GetUID(userContext); uidErr == nil {
		_ = tenantfs.ChownR(newApprootHostPath, uid, uid)
	}

	emit(map[string]any{"status": "Switching web root to the new version"})
	docrootSymlinkHostPath, symlinkErr := resolveOJSDocrootSymlink(userContext, selectedDomain)
	if symlinkErr != nil {
		emit(map[string]any{"error": symlinkErr.Error()})
		_ = tenantfs.RemoveAll(newApprootHostPath)
		return
	}
	if rmErr := tenantfs.Remove(docrootSymlinkHostPath); rmErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Could not remove existing web root symlink: %(error)s", "error", rmErr.Error())})
		_ = tenantfs.RemoveAll(newApprootHostPath)
		return
	}
	if symErr := cmsapp.SymlinkDocroot(userContext, newApprootContainerPath, docrootSymlinkHostPath); symErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Could not point web root at the new version: %(error)s", "error", symErr.Error())})
		// Best-effort roll back the symlink to the old (untouched) tree.
		_ = cmsapp.SymlinkDocroot(userContext, "/var/www/html/"+slug+"_ojsapp", docrootSymlinkHostPath)
		_ = tenantfs.RemoveAll(newApprootHostPath)
		return
	}

	emit(map[string]any{"status": "Running tools/upgrade.php upgrade"})
	upgradeArgv := podmanmanager.PodmanArgv(userContext, "exec", phpContainer, "php", newApprootContainerPath+"/tools/upgrade.php", "upgrade")
	out, runErr := podmanmanager.Command(ctx, userContext, upgradeArgv).CombinedOutput()
	if runErr != nil {
		emit(map[string]any{"error": "tools/upgrade.php upgrade failed: " + strings.TrimSpace(string(out))})
		emit(map[string]any{"status": "Rolling back web root to the previous version"})
		_ = tenantfs.Remove(docrootSymlinkHostPath)
		_ = cmsapp.SymlinkDocroot(userContext, "/var/www/html/"+slug+"_ojsapp", docrootSymlinkHostPath)
		_ = tenantfs.RemoveAll(newApprootHostPath)
		return
	}

	emit(map[string]any{"status": "Finalizing: replacing previous version"})
	_ = tenantfs.RemoveAll(approotHostPath)
	if renameErr := tenantfs.Rename(newApprootHostPath, approotHostPath); renameErr != nil {
		// upgrade already succeeded and the symlink points at ".new" - not fatal, just repoint the symlink at wherever the dir ended up
		emit(map[string]any{"status": "Warning: could not rename new version into place: " + renameErr.Error()})
		_ = tenantfs.Remove(docrootSymlinkHostPath)
		_ = cmsapp.SymlinkDocroot(userContext, newApprootContainerPath, docrootSymlinkHostPath)
	} else {
		_ = tenantfs.Remove(docrootSymlinkHostPath)
		_ = cmsapp.SymlinkDocroot(userContext, "/var/www/html/"+slug+"_ojsapp", docrootSymlinkHostPath)
	}

	if _, execErr := a.DB.ExecContext(ctx, "UPDATE sites SET version = ? WHERE site_name = ? AND type = 'ojs'", dotted, selectedDomain); execErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Update completed, but failed to record new version: %(error)s", "error", execErr.Error())})
		return
	}

	_ = logger.RecordUserAction(a.Config, currentUsername, "updated OJS website "+selectedDomain, reqip.ClientIP(r))
	emit(map[string]any{"status": "Update completed!", "version": dotted})
}

// resolveOJSDocrootSymlink returns the host-side path of the domain's docroot symlink, derived the same way install.go does, since update.go's route only carries ?domain=, not ?docroot=
func resolveOJSDocrootSymlink(userContext, selectedDomain string) (string, error) {
	slug := appkit.SiteSlug(selectedDomain)
	approotContainerPath := "/var/www/html/" + slug + "_ojsapp"
	htmlVolume := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/"

	// docroot on disk is "/var/www/html/<selectedDomain>" mapped onto htmlVolume, same relation install.go's hostOSPath construction relies on
	hostOSPath := filepath.Join(htmlVolume, selectedDomain)
	if !strings.HasPrefix(hostOSPath, htmlVolume) {
		return "", &execError{msg: "Invalid domain " + selectedDomain}
	}
	if info, statErr := tenantfs.Lstat(hostOSPath); statErr == nil && info.Mode()&os.ModeSymlink != 0 {
		return hostOSPath, nil
	}
	return "", &execError{msg: "Could not locate the OJS web root symlink for " + selectedDomain + " (expected it to point at " + approotContainerPath + ")"}
}
