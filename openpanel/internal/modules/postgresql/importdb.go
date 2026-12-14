package postgresql

import (
	"context"
	"io"
	"net/http"
	"path/filepath"
	"regexp"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

var importSecureFilenameRE = regexp.MustCompile(`[^A-Za-z0-9_.-]`)

// secureFilename strips directory components and anything but ASCII letters/digits/dot/dash/underscore, so an uploaded filename can't escape the target directory or inject odd characters into a path
func secureFilename(name string) string {
	name = filepath.Base(strings.ReplaceAll(name, "\\", "/"))
	name = importSecureFilenameRE.ReplaceAllString(name, "_")
	name = strings.Trim(name, "._")
	return name
}

var importDBNameRE = regexp.MustCompile(`^[a-zA-Z0-9_]+$`)

// handlePostgresImportDB imports an uploaded .sql/.sql.gz dump into a PostgreSQL database, urlDBName carries the optional /postgresql/import/<dbname> URL segment
func handlePostgresImportDB(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	urlDBName := r.PathValue("dbname")

	if !docker.IsServiceRunning(ctx, userContext, "postgres") {
		web.Flash(a, w, r, "warning", "Postgres container is not running. Please allow a few moments for the initialization..")
		docker.StartComposeServiceIfNotRunning(ctx, userContext, "postgres")
	}

	if r.Method == http.MethodPost {
		// 1 GB per upload at most, and only 32 MB of it held in memory
		r.Body = http.MaxBytesReader(w, r.Body, (1<<30)+(1<<20))
		if mpErr := r.ParseMultipartForm(32 << 20); mpErr != nil {
			_ = r.ParseForm()
		}
		file, fileHeader, fileErr := r.FormFile("db_file")
		dbName := r.FormValue("database_name")

		if fileErr == nil && dbName != "" {
			defer file.Close()

			filename := secureFilename(fileHeader.Filename)
			if !strings.HasSuffix(filename, ".sql") && !strings.HasSuffix(filename, ".sql.gz") {
				http.Error(w, "Bad Request", http.StatusBadRequest)
				return
			}
			if !importDBNameRE.MatchString(dbName) {
				http.Error(w, "Bad Request", http.StatusBadRequest)
				return
			}

			targetDir := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_mysql_dumps/_data/"
			tempFilePath := filepath.Join(targetDir, filename)

			imported, importErr := importPostgresDump(ctx, userContext, dbName, targetDir, tempFilePath, filename, file)
			if _, statErr := tenantfs.Stat(tempFilePath); statErr == nil {
				_ = tenantfs.Remove(tempFilePath)
			}

			if imported {
				ipAddress := reqip.ClientIP(r)
				_ = logger.RecordUserAction(a.Config, currentUsername, "imported "+filename+" into PostgreSQL database "+dbName, ipAddress)
				web.Flash(a, w, r, "success", web.Tr(a, r, "Successfully imported %(filename)s into database: %(db_name)s", "filename", filename, "db_name", dbName))
				renderImportPage(a, w, r, "", http.StatusOK)
				return
			}
			web.Flash(a, w, r, "error", web.Tr(a, r, "Error importing %(filename)s into database %(db_name)s: %(import_err)s", "filename", filename, "db_name", dbName, "import_err", importErr))
			renderImportPage(a, w, r, dbName, http.StatusOK)
			return
		}

		web.Flash(a, w, r, "error", "No database file uploaded!")
		renderImportPage(a, w, r, "", http.StatusOK)
		return
	}

	if r.URL.Query().Get("output") == "json" {
		web.WriteJSON(w, http.StatusOK, map[string]string{"message": web.Tr(a, r, "Import feature is enabled for PostgreSQL.")})
		return
	}
	renderImportPage(a, w, r, urlDBName, http.StatusOK)
}

// importPostgresDump saves the upload, chowns it to the account's UID, `podman cp`s it into the postgres container, then `psql -f`s it into the target database
func importPostgresDump(ctx context.Context, userContext, dbName, targetDir, tempFilePath, filename string, uploaded io.Reader) (bool, string) {
	if mkErr := tenantfs.MkdirAll(targetDir, 0o755); mkErr != nil {
		return false, mkErr.Error()
	}

	out, createErr := tenantfs.Create(tempFilePath)
	if createErr != nil {
		return false, createErr.Error()
	}
	_, copyErr := io.Copy(out, uploaded)
	_ = out.Close()
	if copyErr != nil {
		return false, copyErr.Error()
	}

	if uid, uidErr := podmanmanager.GetUID(userContext); uidErr == nil {
		_ = tenantfs.ChownR(targetDir, uid, uid)
	}

	containerFilePath := "/tmp/" + filename
	// opened no-follow and streamed in, the account can swap the file in its dumps volume for a symlink and podman cp would follow it
	inFile, openErr := tenantfs.Open(tempFilePath)
	if openErr != nil {
		return false, openErr.Error()
	}
	copyErr = podmanmanager.CopyIn(ctx, userContext, inFile, "postgres", containerFilePath)
	_ = inFile.Close()
	if copyErr != nil {
		return false, copyErr.Error()
	}

	importArgv := podmanmanager.PodmanArgv(userContext, "exec", "-i", "postgres",
		"psql", "-U", "postgres", "-d", dbName, "-f", containerFilePath)
	if strings.HasSuffix(filename, ".gz") {
		importArgv = podmanmanager.PodmanArgv(userContext, "exec", "-i", "postgres",
			"sh", "-c", `gunzip -c "$1" | psql -U postgres -d "$2"`, "sh", containerFilePath, dbName)
	}
	cmd := podmanmanager.Command(ctx, userContext, importArgv)
	var stderr strings.Builder
	cmd.Stderr = &stderr

	if runErr := cmd.Run(); runErr != nil {
		detail := strings.TrimSpace(stderr.String())
		if detail == "" {
			detail = "Unknown error"
		}
		return false, detail
	}
	return true, ""
}
