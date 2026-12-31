// Package inodes is a per-directory inode count browser, dirscan does the counting.
package inodes

import (
	"cmp"
	"encoding/json"
	"fmt"
	"net/http"
	"path/filepath"
	"slices"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/dirscan"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

// Register wires the inodes-explorer route onto mux, gated behind the "inodes" feature flag
func Register(mux *http.ServeMux, a *appctx.App) {
	requireLogin := func(h http.HandlerFunc) http.Handler {
		return auth.RequireLogin(a, "inodes")(h)
	}
	// "{directory...}" already covers the bare "/inodes-explorer/" case too (directory resolves to "" for that exact path)
	mux.Handle("GET /inodes-explorer/{directory...}", requireLogin(func(w http.ResponseWriter, r *http.Request) {
		handleInodesExplorer(a, w, r)
	}))
}

// isFolder reports whether the resolved folder exists, running on a missing one used to come back as an empty list
func isFolder(p string) bool {
	info, err := tenantfs.Stat(p)
	return err == nil && info.IsDir()
}

// resolveUnderHome keeps the path inside the account's home
func resolveUnderHome(userContext, directory string) (string, error) {
	volume := "/home/" + userContext + "/"
	target := filepath.Join(volume, strings.TrimPrefix(directory, "/")) + "/"
	cleanVolume := filepath.Clean(volume)
	cleanTarget := filepath.Clean(target)
	if cleanTarget != cleanVolume && !strings.HasPrefix(cleanTarget, cleanVolume+string(filepath.Separator)) {
		return "", fmt.Errorf("invalid directory")
	}
	return cleanTarget, nil
}

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(v)
}

func handleInodesExplorer(a *appctx.App, w http.ResponseWriter, r *http.Request) {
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

	home := "/home/" + userContext
	if r.URL.Query().Get("output") == "json" {
		res, _ := dirscan.Default.Folder(ctx, dirscan.Inodes, home, actualFolder, dirscan.APIAge, 0)
		writeJSON(w, inodesText(res))
		return
	}

	if dirscan.IsReload(r) {
		dirscan.Default.Refresh(dirscan.Inodes, actualFolder)
	}
	res, ready := dirscan.Default.Folder(ctx, dirscan.Inodes, home, actualFolder, dirscan.PageAge, dirscan.PageWait)
	if r.URL.Query().Get("ready") != "" {
		writeJSON(w, map[string]bool{"ready": ready})
		return
	}
	if !ready {
		renderPendingPage(a, w, r, actualFolder)
		return
	}
	renderInodesPage(a, w, r, res)
}

// withOwnFiles adds "." for what's right in the folder, API clients get it next to the subfolders
func withOwnFiles(res dirscan.Result) []dirscan.Entry {
	own := res.Total
	for _, e := range res.Entries {
		own -= e.Value
	}
	entries := slices.Clone(res.Entries)
	if own > 0 {
		entries = append(entries, dirscan.Entry{Name: ".", Value: own})
	}
	slices.SortStableFunc(entries, func(a, b dirscan.Entry) int { return cmp.Compare(b.Value, a.Value) })
	return entries
}

// inodesText is one "<count> <folder>" line per folder, scripts read it from ?output=json
func inodesText(res dirscan.Result) string {
	entries := withOwnFiles(res)
	lines := make([]string, len(entries))
	for i, e := range entries {
		lines[i] = fmt.Sprintf("%d %s", e.Value, e.Name)
	}
	return strings.Join(lines, "\n")
}
