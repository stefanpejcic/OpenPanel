package diskusage

import (
	"net/http"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/apiregistry"
	"gist.github.com/stefanpejcic/openpanel/internal/core/dirscan"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// RegisterAPI wires the disk-usage API route onto mux.
func RegisterAPI(mux *http.ServeMux, a *appctx.App) {
	h := func(w http.ResponseWriter, r *http.Request) { apiHandleDiskUsage(a, w, r) }
	// the documented path without a trailing slash used to get a redirect to the {directory...} route
	apiregistry.Handle(mux, a, "disk_usage", "GET /api/disk-usage", h)
	apiregistry.Handle(mux, a, "disk_usage", "GET /api/disk-usage/{directory...}", h)
}

type diskUsageEntry struct {
	Size string `json:"size"`
	Path string `json:"path"`
}

// apiHandleDiskUsage returns per-subdirectory disk usage for the requested directory as JSON
func apiHandleDiskUsage(a *appctx.App, w http.ResponseWriter, r *http.Request) {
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
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": "Path traversal detected"})
		return
	}
	if !isFolder(actualFolder) {
		web.WriteJSON(w, http.StatusNotFound, map[string]string{"error": "Directory not found"})
		return
	}

	res, _ := dirscan.Default.Folder(ctx, dirscan.Size, "/home/"+userContext, actualFolder, dirscan.APIAge, 0)
	entries := make([]diskUsageEntry, 0, len(res.Entries))
	for _, e := range res.Entries {
		entries = append(entries, diskUsageEntry{Size: dirscan.HumanKB(e.Value), Path: e.Name})
	}

	writeJSON(w, map[string]any{"directory": directory, "entries": entries})
}
