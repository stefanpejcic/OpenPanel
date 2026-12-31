package filemanager

import (
	"errors"
	"fmt"
	"net/http"
	"path/filepath"
	"regexp"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/flash"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/paths"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

var secureFilenameRE = regexp.MustCompile(`[^A-Za-z0-9_.-]`)

// secureFilename strips directory components and anything but ASCII letters/digits/dot/dash/underscore, so an uploaded filename can't escape the target directory or inject odd characters into a path
func secureFilename(name string) string {
	name = filepath.Base(strings.ReplaceAll(name, "\\", "/"))
	name = secureFilenameRE.ReplaceAllString(name, "_")
	name = strings.Trim(name, "._")
	return name
}

// uploadMemory is how much of an upload stays in RAM, the rest of a bigger file goes to a temp file
const uploadMemory = 32 << 20

// parseUploadForm parses an upload with a fixed memory budget, passing the upload size limit kept whole files in RAM
func parseUploadForm(r *http.Request) error {
	return r.ParseMultipartForm(uploadMemory)
}

// uploadBatchFactor is how many times the per-file limit one upload request may carry, the pages split bigger selections into several requests
const uploadBatchFactor = 2

// uploadSlack covers the multipart headers and the path_param field on top of the files themselves
const uploadSlack = 1 << 20

// uploadBatchMB is the most one upload request may carry, filemanager_upload_size is per file and a request holds several files
func uploadBatchMB(fileLimitMB int) int {
	return uploadBatchFactor * fileLimitMB
}

func uploadBodyLimit(fileLimitMB int) int64 {
	return int64(uploadBatchMB(fileLimitMB))<<20 + uploadSlack
}

// UploadBodyLimit is the biggest upload request File Manager takes
func UploadBodyLimit(a *appctx.App) int64 { return uploadBodyLimit(uploadSizeMB(a)) }

// EditBodyLimit is the biggest save from the editor, url encoding can make the text three times as long
func EditBodyLimit(a *appctx.App) int64 { return int64(editSizeMB(a))*3<<20 + uploadSlack }

// errUploadTooLarge is a request over the batch cap, nothing of it is saved
var errUploadTooLarge = errors.New("upload too large")

// readUploadForm parses an upload, refusing it before reading anything when Content-Length is over the cap and cutting it off once it passes the cap otherwise
func readUploadForm(w http.ResponseWriter, r *http.Request, fileLimitMB int) error {
	limit := uploadBodyLimit(fileLimitMB)
	if r.ContentLength > limit {
		return errUploadTooLarge
	}
	r.Body = http.MaxBytesReader(w, r.Body, limit)
	err := parseUploadForm(r)
	var tooBig *http.MaxBytesError
	if errors.As(err, &tooBig) {
		return errUploadTooLarge
	}
	return err
}

// uploadTooLargeMessage is the 413 text, it gives both limits since either one can be the reason
func uploadTooLargeMessage(fileLimitMB int) string {
	return fmt.Sprintf("The upload is too big: one upload can be at most %d MB in total and %d MB per file.", uploadBatchMB(fileLimitMB), fileLimitMB)
}

// uploadSucceeded is true only when files were sent and none of them failed, rejected names count as failures too
func uploadSucceeded(files int, allSuccess bool, errs []string) bool {
	return files > 0 && allSuccess && len(errs) == 0
}

// handleUploadFiles handles both the initial GET (render the upload form) and the POST that actually saves the submitted files
func handleUploadFiles(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	user, err := currentUser(ctx, a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	fileLimitMB := uploadSizeMB(a)
	fileLimitBytes := int64(fileLimitMB) * 1024 * 1024

	var pathParam string
	if r.Method == http.MethodGet {
		pathParam = r.URL.Query().Get("path_param")
	}

	if r.Method == http.MethodPost {
		// the /files drop zone posts via XHR and wants errors back inline instead of a flash
		wantsJSON := strings.Contains(r.Header.Get("Accept"), "application/json")

		// r.FormValue used to run here and read the whole body before any size check
		if readErr := readUploadForm(w, r, fileLimitMB); readErr != nil {
			if errors.Is(readErr, errUploadTooLarge) {
				msg := uploadTooLargeMessage(fileLimitMB)
				if wantsJSON {
					web.WriteJSON(w, http.StatusRequestEntityTooLarge, map[string]any{"success": false, "errors": []string{msg}})
				} else {
					http.Error(w, msg, http.StatusRequestEntityTooLarge)
				}
				return
			}
			web.WriteJSON(w, http.StatusInternalServerError, map[string]any{"error": web.Tr(a, r, "Error uploading files: %(error)s", "error", readErr.Error())})
			return
		}
		pathParam = r.Form.Get("path_param")

		files := r.MultipartForm.File["files"]
		if len(files) == 0 && !wantsJSON {
			flashOnlySession(a, r, w, "error", "No files were uploaded")
		}

		root, perr := paths.OpenUserRoot("HOME", user.Context)
		if perr != nil {
			status, msg := pathErrorStatus(perr)
			http.Error(w, msg, status)
			return
		}
		defer root.Close()

		allSuccess := true
		var errs []string

		for _, fh := range files {
			if fh.Filename == "" {
				continue
			}
			if fh.Size > fileLimitBytes {
				allSuccess = false
				errs = append(errs, fmt.Sprintf("%s exceeds the upload limit of %d MB.", fh.Filename, fileLimitMB))
				continue
			}

			safeName := secureFilename(fh.Filename)
			if safeName == "" {
				errs = append(errs, "Invalid filename: "+fh.Filename)
				continue
			}
			destPath, perr := root.Rel(filepath.Join(pathParam, safeName), false)
			if perr != nil {
				allSuccess = false
				status, msg := pathErrorStatus(perr)
				http.Error(w, msg, status)
				return
			}

			src, openErr := fh.Open()
			if openErr != nil {
				allSuccess = false
				errs = append(errs, "Failed to save "+fh.Filename)
				continue
			}
			copyErr := root.WriteFileAtomicFrom(destPath, src, 0o644)
			_ = src.Close()
			if copyErr != nil {
				allSuccess = false
				errs = append(errs, "Failed to save "+fh.Filename)
				continue
			}

			if chownErr := chownToUser(ctx, a, root, destPath, user.Context); chownErr != nil {
				allSuccess = false
				errs = append(errs, "Failed to set ownership on "+fh.Filename)
			}

			_ = logger.RecordUserAction(a.Config, user.Username, "uploaded a new file via File Manager", reqip.ClientIP(r))
		}

		if wantsJSON {
			if uploadSucceeded(len(files), allSuccess, errs) {
				flashOnlySession(a, r, w, "success", "Files uploaded successfully.")
				web.WriteJSON(w, http.StatusOK, map[string]any{"success": true})
			} else {
				if len(files) == 0 {
					errs = append(errs, "No files were uploaded")
				}
				web.WriteJSON(w, http.StatusOK, map[string]any{"success": false, "errors": errs})
			}
			return
		}

		switch {
		case len(files) == 0:
			// "No files were uploaded" is already flashed above
		case uploadSucceeded(len(files), allSuccess, errs):
			flashOnlySession(a, r, w, "success", "Files uploaded successfully.")
		default:
			flashOnlySession(a, r, w, "error", web.Tr(a, r, "Some files failed: %(errs)s", "errs", strings.Join(errs, "; ")))
		}
	}

	renderUploadPage(a, w, r, pathParam, fileLimitMB)
}

// flashOnlySession saves the flash right away, the upload form renders again without a redirect that would save it
func flashOnlySession(a *appctx.App, r *http.Request, w http.ResponseWriter, category, message string) {
	sess, _ := a.Sessions.Get(r, session.CookieName)
	flash.Add(sess, category, message)
	_ = a.Sessions.Save(r, w, sess)
}
