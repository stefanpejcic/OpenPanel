// Package trash implements the standalone /files.trash list/restore/empty-trash page - the minimal subset needed by filemanager's delete-to-trash action already lives in internal/modules/filemanager/trash.go, duplicated here rather than shared to keep the two features independent.
package trash

import (
	"context"
	"net/http"
	"path/filepath"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/flash"
	"gist.github.com/stefanpejcic/openpanel/internal/core/paths"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// Register wires the trash routes onto mux, gated behind the "trash" feature flag
func Register(mux *http.ServeMux, a *appctx.App) {
	requireLogin := func(h http.HandlerFunc) http.Handler {
		return auth.RequireLogin(a, "trash")(h)
	}

	mux.Handle("GET /files.trash", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleFilesInTrash(a, w, r, "") }))
	// "GET /files.trash/{path_param...}" already covers the bare "/files.trash/" case (path_param resolves to ""), so no separate registration is needed - see filemanager.go's identical note
	mux.Handle("GET /files.trash/{path_param...}", requireLogin(func(w http.ResponseWriter, r *http.Request) {
		handleFilesInTrash(a, w, r, r.PathValue("path_param"))
	}))

	mux.Handle("POST /file-manager/restoreTrash", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleRestoreFile(a, w, r) }))
	mux.Handle("DELETE /file-manager/deleteTrash", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleDeleteTrash(a, w, r) }))
	mux.Handle("POST /files.trash/deleteall", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleDeleteAll(a, w, r) }))
	mux.Handle("POST /files.trash/restoreall", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleRestoreAll(a, w, r) }))
	mux.Handle("GET /json/trash-size", requireLogin(func(w http.ResponseWriter, r *http.Request) { handleTrashSize(a, w, r) }))
}

func flashAndRedirectToTrash(a *appctx.App, w http.ResponseWriter, r *http.Request, category, message string) {
	sess, _ := a.Sessions.Get(r, session.CookieName)
	flash.Add(sess, category, message)
	_ = a.Sessions.Save(r, w, sess)
	http.Redirect(w, r, "/files.trash", http.StatusFound)
}

// handleFilesInTrash lists the contents of the user's trash directory (or a subdirectory within it), parsed from `ls -l`/`ls -la` output
func handleFilesInTrash(a *appctx.App, w http.ResponseWriter, r *http.Request, pathParam string) {
	_, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	trashBase := filepath.Clean(rawTrashBase(userContext))

	title := pathParam
	if title == "" {
		title = "Trash"
	}

	var directory string
	if pathParam != "" {
		candidate := filepath.Clean(filepath.Join(trashBase, pathParam))
		if !isWithin(candidate, trashBase) {
			flashAndRedirectToTrash(a, w, r, "error", "Invalid directory.")
			return
		}
		directory = candidate
	} else {
		directory = trashBase
	}

	info, statErr := tenantfs.Stat(directory)
	if statErr != nil || !info.IsDir() {
		if directory == trashBase {
			if mkdirErr := tenantfs.MkdirAll(trashBase, 0o755); mkdirErr != nil {
				renderTrashPage(a, w, r, title, pathParam, nil)
				return
			}
		} else {
			flashAndRedirectToTrash(a, w, r, "error", "Directory does not exist.")
			return
		}
	}

	flag := "-la"
	if r.URL.Query().Get("hidden_files") == "false" {
		flag = "-l"
	}

	out, ids, cmdErr := listTrashDir(r.Context(), trashBase, directory, flag)
	if cmdErr != nil {
		renderTrashPage(a, w, r, title, pathParam, nil)
		return
	}

	trashInfoContent, _ := tenantfs.ReadFile(rawTrashInfoPath(userContext))
	filesInfo := parseLsOutputTrash(string(out), string(trashInfoContent))
	for i := range filesInfo {
		if id, ok := ids[filesInfo[i].Name]; ok {
			filesInfo[i].Owner, filesInfo[i].Group = id[0], id[1]
		}
	}

	if r.URL.Query().Get("output") == "json" {
		web.WriteJSON(w, http.StatusOK, filesInfo)
		return
	}

	renderTrashPage(a, w, r, title, pathParam, filesInfo)
}

func rawTrashBase(userContext string) string {
	return "/home/" + userContext + "/.local/share/Trash/"
}

func rawTrashInfoPath(userContext string) string {
	return "/home/" + userContext + "/.local/share/Trash/.trash_restore"
}

// isWithin reports whether candidate is base itself or a descendant of it.
func isWithin(candidate, base string) bool {
	rel, err := filepath.Rel(base, candidate)
	if err != nil {
		return false
	}
	return rel == "." || (!strings.HasPrefix(rel, "..") && rel != "..")
}

// listTrashDir runs ls on directory opened through a root on the trash, so a symlink inside a trashed folder can't point the listing elsewhere
// with the host owners of its entries, see tenantfs.HostOwners
func listTrashDir(ctx context.Context, trashBase, directory, flag string) ([]byte, map[string][2]string, error) {
	rel, err := filepath.Rel(trashBase, directory)
	if err != nil {
		return nil, nil, err
	}
	root, err := paths.OpenRoot(trashBase)
	if err != nil {
		return nil, nil, err
	}
	defer root.Close()
	out, err := tenantfs.RunOnDir(ctx, root, rel, "ls", flag)
	if err != nil {
		return nil, nil, err
	}
	return out, tenantfs.HostOwners(root, rel), nil
}
