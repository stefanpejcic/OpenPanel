package inodes

import (
	"net/http"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/apiregistry"
	"gist.github.com/stefanpejcic/openpanel/internal/core/dirscan"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

func RegisterAPI(mux *http.ServeMux, a *appctx.App) {
	h := func(w http.ResponseWriter, r *http.Request) { apiHandleInodes(a, w, r) }
	// the documented path without a trailing slash used to get a redirect to the {directory...} route
	apiregistry.Handle(mux, a, "inodes", "GET /api/inodes", h)
	apiregistry.Handle(mux, a, "inodes", "GET /api/inodes/{directory...}", h)
}

type inodesEntry struct {
	Folder     string `json:"folder"`
	InodeCount int    `json:"inode_count"`
}

// apiHandleInodes returns the inode count for each subdirectory of the requested directory, one level deep, as JSON
func apiHandleInodes(a *appctx.App, w http.ResponseWriter, r *http.Request) {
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

	res, _ := dirscan.Default.Folder(ctx, dirscan.Inodes, "/home/"+userContext, actualFolder, dirscan.APIAge, 0)
	entries := []inodesEntry{}
	for _, e := range withOwnFiles(res) {
		entries = append(entries, inodesEntry{Folder: e.Name, InodeCount: int(e.Value)})
	}

	writeJSON(w, map[string]any{"directory": directory, "entries": entries})
}
