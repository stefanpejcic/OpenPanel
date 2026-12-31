// Package diskusage is a per-directory disk usage browser, dirscan does the counting.
package diskusage

import (
	"encoding/json"
	"fmt"
	"net/http"
	"path/filepath"
	"strconv"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/dirscan"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/dashboard"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/trash"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(v)
}

// Register wires the disk-usage route onto mux, gated behind the "disk_usage" feature flag
func Register(mux *http.ServeMux, a *appctx.App) {
	requireLogin := func(h http.HandlerFunc) http.Handler {
		return auth.RequireLogin(a, "disk_usage")(h)
	}
	// "{directory...}" already covers the bare "/disk-usage/" case too (directory resolves to "" for that exact path)
	mux.Handle("GET /disk-usage/{directory...}", requireLogin(func(w http.ResponseWriter, r *http.Request) {
		handleDiskUsage(a, w, r)
	}))
}

// isFolder reports whether the resolved folder exists, running on a missing one used to come back as an empty list
func isFolder(p string) bool {
	info, err := tenantfs.Stat(p)
	return err == nil && info.IsDir()
}

// resolveUnderHome keeps the path inside /home/<context>/, not only the docroot volume
func resolveUnderHome(userContext, directory string) (string, error) {
	volume := "/home/" + userContext + "/"
	target := filepath.Join(volume, strings.TrimPrefix(directory, "/"))
	target = target + "/" // keep the prefix comparison below insensitive to a missing trailing slash
	cleanVolume := filepath.Clean(volume)
	cleanTarget := filepath.Clean(target)
	if cleanTarget != cleanVolume && !strings.HasPrefix(cleanTarget, cleanVolume+string(filepath.Separator)) {
		return "", fmt.Errorf("invalid directory")
	}
	return cleanTarget, nil
}

func handleDiskUsage(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	injected, err := a.InjectData(ctx, userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	userContext, _ := injected["context"].(string)

	directory := r.PathValue("directory")
	if directory == "" {
		directory = "/"
	}

	actualFolder, resolveErr := resolveUnderHome(userContext, directory)
	if resolveErr != nil {
		http.Error(w, "Invalid directory", http.StatusForbidden)
		return
	}
	if !isFolder(actualFolder) {
		http.Error(w, "Directory not found", http.StatusNotFound)
		return
	}

	if r.URL.Query().Get("largest") != "" {
		handleLargestFiles(ctx, a, w, userContext, actualFolder, pagePath(r))
		return
	}

	home := "/home/" + userContext
	if r.URL.Query().Get("json") != "" {
		res, _ := dirscan.Default.Folder(ctx, dirscan.Size, home, actualFolder, dirscan.APIAge, 0)
		writeJSON(w, map[string]any{"total_du_output": duText(res)})
		return
	}

	if dirscan.IsReload(r) {
		dirscan.Default.Refresh(dirscan.Size, actualFolder)
	}
	res, ready := dirscan.Default.Folder(ctx, dirscan.Size, home, actualFolder, dirscan.PageAge, dirscan.PageWait)
	if r.URL.Query().Get("ready") != "" {
		writeJSON(w, map[string]bool{"ready": ready})
		return
	}
	if !ready {
		renderPendingPage(a, w, r, actualFolder)
		return
	}

	// the quota tiles are only on the modern theme's page
	var quota *dashboard.DiskInodes
	var trashBytes int64
	var trashOK bool
	if web.Theme(r) == web.ThemeModern {
		quota, _ = dashboard.DiskAndInodesForUser(a, ctx, userContext)
		trashBytes, trashOK = trash.SizeBytes(ctx, userContext)
	}
	renderDiskUsagePage(a, w, r, res, quota, trashBytes, trashOK)
}

// parseHumanSize converts a `du -sh` size like "4.0K", "132M" or "0" into a byte count, for sorting only - not for display
func parseHumanSize(s string) float64 {
	s = strings.TrimSpace(s)
	if s == "" {
		return 0
	}
	unit := s[len(s)-1]
	multiplier := 1.0
	numPart := s
	switch unit {
	case 'K', 'k':
		multiplier = 1 << 10
		numPart = s[:len(s)-1]
	case 'M', 'm':
		multiplier = 1 << 20
		numPart = s[:len(s)-1]
	case 'G', 'g':
		multiplier = 1 << 30
		numPart = s[:len(s)-1]
	case 'T', 't':
		multiplier = 1 << 40
		numPart = s[:len(s)-1]
	case 'P', 'p':
		multiplier = 1 << 50
		numPart = s[:len(s)-1]
	}
	n, err := strconv.ParseFloat(numPart, 64)
	if err != nil {
		return 0
	}
	return n * multiplier
}

// duText is what du -sh prints for the folders, scripts read it from ?json=1
func duText(res dirscan.Result) string {
	lines := make([]string, len(res.Entries))
	for i, e := range res.Entries {
		lines[i] = dirscan.HumanKB(e.Value) + "\t" + e.Name
	}
	return strings.Join(lines, "\n")
}
