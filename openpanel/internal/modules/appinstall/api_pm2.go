package appinstall

import (
	"context"
	"database/sql"
	"encoding/json"
	"net/http"
	"strconv"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/apiregistry"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
)

// RegisterPM2API wires the pm2 API routes onto mux, open to any runtime feature, then each handler checks the app's own. GET .../logs and the three POST .../start|stop|restart routes share a site-name prefix with a literal suffix, but http.ServeMux needs a "{...}" wildcard to be the final segment - so each method gets one "{rest...}" catch-all and the dispatch funcs below strip the known suffix by hand. apiregistry.Add still records each logical route separately.
func RegisterPM2API(mux *http.ServeMux, a *appctx.App) {
	apiregistry.Add("GET /api/pm2/{site_name}/logs")
	mux.Handle("GET /api/pm2/{rest...}", auth.RequireAPIAny(a, runtimeFeatures...)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { apiPM2GetDispatch(a, w, r) })))

	apiregistry.Add("POST /api/pm2/{site_name}/start")
	apiregistry.Add("POST /api/pm2/{site_name}/stop")
	apiregistry.Add("POST /api/pm2/{site_name}/restart")
	mux.Handle("POST /api/pm2/{rest...}", auth.RequireAPIAny(a, runtimeFeatures...)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { apiPM2PostDispatch(a, w, r) })))

	apiregistry.HandleAny(mux, a, runtimeFeatures, "PATCH /api/pm2/{site_name...}", func(w http.ResponseWriter, r *http.Request) { apiPM2Update(a, w, r) })
	apiregistry.HandleAny(mux, a, runtimeFeatures, "DELETE /api/pm2/{site_name...}", func(w http.ResponseWriter, r *http.Request) { apiPM2Delete(a, w, r) })
}

// appService finds the compose service behind a site the caller owns; the API takes site names like example.com/blog,
// which can't be service names themselves since those have no dots
func appService(ctx context.Context, a *appctx.App, siteName string) (service, appType string, ok bool) {
	var container, kind sql.NullString
	err := a.DB.QueryRowContext(ctx, "SELECT container, type FROM sites WHERE site_name = ?", siteName).Scan(&container, &kind)
	if err != nil || container.String == "" {
		return "", "", false
	}
	return strings.ToLower(container.String), kind.String, true
}

// apiPM2GetDispatch dispatches GET /api/pm2/{site_name}/logs.
func apiPM2GetDispatch(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	rest := r.PathValue("rest")
	if strings.HasSuffix(rest, "/logs") {
		r.SetPathValue("site_name", strings.TrimSuffix(rest, "/logs"))
		apiPM2Logs(a, w, r)
		return
	}
	http.NotFound(w, r)
}

// apiPM2PostDispatch dispatches POST /api/pm2/{site_name}/start|stop|restart|rebuild.
func apiPM2PostDispatch(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	rest := r.PathValue("rest")
	switch {
	case strings.HasSuffix(rest, "/start"):
		r.SetPathValue("site_name", strings.TrimSuffix(rest, "/start"))
		apiPM2Action(a, w, r, "start")
	case strings.HasSuffix(rest, "/stop"):
		r.SetPathValue("site_name", strings.TrimSuffix(rest, "/stop"))
		apiPM2Action(a, w, r, "stop")
	case strings.HasSuffix(rest, "/restart"):
		r.SetPathValue("site_name", strings.TrimSuffix(rest, "/restart"))
		apiPM2Action(a, w, r, "restart")
	case strings.HasSuffix(rest, "/rebuild"):
		r.SetPathValue("site_name", strings.TrimSuffix(rest, "/rebuild"))
		apiPM2Action(a, w, r, "rebuild")
	default:
		http.NotFound(w, r)
	}
}

// appFeatureBlocked answers 403 when the caller doesn't have the app's own runtime feature, apps with no runtime kind only need the route's
func appFeatureBlocked(a *appctx.App, w http.ResponseWriter, r *http.Request, appType string) bool {
	kind, ok := kindByAppType(appType)
	if !ok {
		return false
	}
	msg, hint := auth.FeatureBlock(a, r, kind.AppType)
	if msg == "" {
		return false
	}
	body := map[string]string{"error": msg}
	if hint != "" {
		body["hint"] = hint
	}
	writeAPIPM2JSON(w, http.StatusForbidden, body)
	return true
}

func writeAPIPM2JSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

// apiPM2Logs mirrors api_pm2_logs().
func apiPM2Logs(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	siteName := strings.ToLower(r.PathValue("site_name"))
	domainRoot, _, _ := strings.Cut(siteName, "/")

	if !a.CheckDomainBelongsToUser(ctx, userID, domainRoot) {
		writeAPIPM2JSON(w, http.StatusForbidden, map[string]string{"error": "You do not own this domain"})
		return
	}
	containerName, appType, ok := appService(ctx, a, siteName)
	if !ok {
		writeAPIPM2JSON(w, http.StatusNotFound, map[string]string{"error": "Application not found"})
		return
	}
	if appFeatureBlocked(a, w, r, appType) {
		return
	}

	_, userContext, err := injectedContext(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	lines := 100
	if v := r.URL.Query().Get("lines"); v != "" {
		if parsed, perr := strconv.Atoi(v); perr == nil {
			lines = parsed
		}
	}

	body, status := docker.FetchContainerLog(ctx, a, userContext, containerName, lines)
	if status != http.StatusOK {
		writeAPIPM2JSON(w, status, map[string]string{"error": body})
		return
	}

	writeAPIPM2JSON(w, http.StatusOK, map[string]any{"container": containerName, "lines": strings.Split(body, "\n")})
}

// apiPM2Action mirrors _pm2_action().
func apiPM2Action(a *appctx.App, w http.ResponseWriter, r *http.Request, action string) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	siteName := strings.ToLower(r.PathValue("site_name"))
	domainRoot, _, _ := strings.Cut(siteName, "/")

	if !a.CheckDomainBelongsToUser(ctx, userID, domainRoot) {
		writeAPIPM2JSON(w, http.StatusForbidden, map[string]string{"error": "You do not own this domain"})
		return
	}
	if undeletableServices[siteName] || strings.HasPrefix(siteName, "php-fpm-") {
		writeAPIPM2JSON(w, http.StatusForbidden, map[string]string{"error": "Service '" + siteName + "' cannot be modified"})
		return
	}

	service, appType, ok := appService(ctx, a, siteName)
	if !ok {
		writeAPIPM2JSON(w, http.StatusNotFound, map[string]string{"error": "Application not found"})
		return
	}
	if appFeatureBlocked(a, w, r, appType) {
		return
	}
	// pulling a fresh image is slow and only needed for :latest tags, a redeploy only wants the restart
	var opts struct {
		NoPull bool `json:"no_pull"`
	}
	_ = json.NewDecoder(r.Body).Decode(&opts)

	currentUsername, userContext, err := injectedContext(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	composeFile := "/home/" + userContext + "/docker-compose.yml"

	run := func(argv []string) ([]byte, error) {
		return podmanmanager.Command(ctx, userContext, argv).CombinedOutput()
	}

	var out []byte
	var runErr error
	switch action {
	case "stop":
		out, runErr = run(podmanmanager.PodmanComposeArgv("-f", composeFile, "down", service))
	case "start":
		out, runErr = run(podmanmanager.PodmanComposeArgv("-f", composeFile, "up", "-d", service))
	case "restart", "rebuild":
		if action == "rebuild" {
			kind, known := kindByAppType(appType)
			if !known {
				writeAPIPM2JSON(w, http.StatusBadRequest, map[string]string{"error": "Only NodeJS, Python, Ruby, Java or .NET applications can be rebuilt"})
				return
			}
			svc, _, _ := strings.Cut(service, "_")
			if flagErr := flagRebuild(userContext, svc, kind); flagErr != nil {
				writeAPIPM2JSON(w, http.StatusBadRequest, map[string]string{"error": flagErr.Error()})
				return
			}
		}
		if kind, known := kindByAppType(appType); known {
			clearBuildFailed(userContext, service, kind)
		}
		if !opts.NoPull {
			out, runErr = run(podmanmanager.PodmanComposeArgv("-f", composeFile, "pull", service))
		}
		if runErr == nil {
			if out, runErr = run(podmanmanager.PodmanComposeArgv("-f", composeFile, "down", service)); runErr == nil {
				out, runErr = run(podmanmanager.PodmanComposeArgv("-f", composeFile, "up", "-d", service))
			}
		}
	}
	if runErr != nil {
		writeAPIPM2JSON(w, http.StatusInternalServerError, map[string]string{"error": strings.TrimSpace(string(out))})
		return
	}

	if action != "stop" {
		refreshProxyUpstreams(ctx, userContext)
	}
	done := action + "ed"
	if action == "rebuild" {
		done = "rebuilt"
	}
	_ = logger.RecordUserAction(a.Config, currentUsername, done+" PM2 application "+siteName, reqip.ClientIP(r))
	writeAPIPM2JSON(w, http.StatusOK, map[string]string{"message": "Application " + siteName + " " + done + " successfully"})
}

// apiPM2Update mirrors api_pm2_update().
func apiPM2Update(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	siteName := r.PathValue("site_name")
	siteNameLower := strings.ToLower(siteName)
	domainRoot, _, _ := strings.Cut(siteNameLower, "/")

	if !a.CheckDomainBelongsToUser(ctx, userID, domainRoot) {
		writeAPIPM2JSON(w, http.StatusForbidden, map[string]string{"error": "You do not own this domain"})
		return
	}
	if undeletableServices[siteNameLower] || strings.HasPrefix(siteNameLower, "php-fpm-") {
		writeAPIPM2JSON(w, http.StatusForbidden, map[string]string{"error": "Service '" + siteNameLower + "' cannot be modified"})
		return
	}

	currentUsername, userContext, err := injectedContext(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	// exact site name only, a LIKE on container could match another account's app
	service, appType, found := appService(ctx, a, siteNameLower)
	if !found {
		writeAPIPM2JSON(w, http.StatusNotFound, map[string]string{"error": "Application not found"})
		return
	}

	kind, ok := kindByAppType(appType)
	if !ok {
		writeAPIPM2JSON(w, http.StatusBadRequest, map[string]string{"error": "Only NodeJS, Python, Ruby, Java or .NET applications can be updated"})
		return
	}
	if appFeatureBlocked(a, w, r, appType) {
		return
	}

	var body struct {
		Version      string `json:"version"`
		Requirements string `json:"requirements"`
		StartupFile  string `json:"startup_file"`
		CustomCmd    string `json:"custom_cmd"`
		Workdir      string `json:"workdir"`
		CPU          string `json:"cpu"`
		RAM          string `json:"ram"`
	}
	_ = json.NewDecoder(r.Body).Decode(&body)

	version := strings.TrimSpace(body.Version)
	requirements := normalizeRequirements(body.Requirements)
	startupFile := strings.TrimSpace(body.StartupFile)
	customCmd := strings.TrimSpace(body.CustomCmd)
	workdir := strings.TrimSpace(body.Workdir)
	cpu := strings.TrimSpace(body.CPU)
	ram := strings.TrimSpace(body.RAM)

	var errs []string
	if version != "" && !isValidVersion(version) {
		errs = append(errs, "Invalid version format")
	}
	if !isValidRequirements(requirements) {
		errs = append(errs, `Requirements must be empty or "1"`)
	}
	if startupFile != "" && !isValidStartupFile(startupFile) {
		errs = append(errs, "Invalid startup file path")
	}
	if customCmd != "" && !isValidCustomCommand(customCmd) {
		errs = append(errs, "Invalid custom startup command (no path traversal)")
	}
	if workdir != "" && !isValidWorkdir(workdir) {
		errs = append(errs, "Invalid workdir path")
	}
	if cpu != "" && !isPositiveNumber(cpu) {
		errs = append(errs, "CPU limit must be a positive number")
	}
	if ram != "" && !isPositiveNumber(ram) {
		errs = append(errs, "RAM limit must be a positive number")
	}
	if len(errs) > 0 {
		writeAPIPM2JSON(w, http.StatusBadRequest, map[string]any{"errors": errs})
		return
	}

	ramValue := ram
	if ram != "" && !strings.HasSuffix(strings.ToUpper(ramValue), "G") {
		ramValue += "G"
	}

	prefix := strings.ToUpper(service) + "_" + kind.PyOrNode + "_"
	envFile := "/home/" + userContext + "/.env"
	if !fileExists(envFile) {
		writeAPIPM2JSON(w, http.StatusInternalServerError, map[string]string{"error": ".env file not found"})
		return
	}

	content, _ := tenantfs.ReadFile(envFile)
	lines := strings.Split(string(content), "\n")
	newLines := make([]string, 0, len(lines))
	for _, line := range lines {
		switch {
		case version != "" && strings.HasPrefix(line, prefix+"TAG="):
			newLines = append(newLines, prefix+`TAG="`+version+`"`)
			_, _ = a.DB.ExecContext(ctx, "UPDATE sites SET version = ? WHERE site_name = ?", version, siteNameLower)
		case strings.HasPrefix(line, prefix+"REQUIREMENTS="):
			newLines = append(newLines, prefix+`REQUIREMENTS="`+requirements+`"`)
		case startupFile != "" && strings.HasPrefix(line, prefix+"STARTUP_FILE="):
			newLines = append(newLines, prefix+`STARTUP_FILE="`+startupFile+`"`)
		case workdir != "" && strings.HasPrefix(line, prefix+"WORKDIR="):
			newLines = append(newLines, prefix+`WORKDIR="`+workdir+`"`)
		case cpu != "" && strings.HasPrefix(line, prefix+"CPU="):
			newLines = append(newLines, prefix+`CPU="`+cpu+`"`)
		case ram != "" && strings.HasPrefix(line, prefix+"RAM="):
			newLines = append(newLines, prefix+`RAM="`+ramValue+`"`)
		case customCmd != "" && strings.HasPrefix(line, prefix+"CUSTOM_CMD="):
			newLines = append(newLines, prefix+`CUSTOM_CMD="`+customCmd+`"`)
		default:
			newLines = append(newLines, line)
		}
	}
	_ = tenantfs.WriteFile(envFile, []byte(strings.Join(newLines, "\n")), 0o644)

	_ = logger.RecordUserAction(a.Config, currentUsername, "updated PM2 application settings for "+siteNameLower, reqip.ClientIP(r))
	writeAPIPM2JSON(w, http.StatusOK, map[string]string{"message": "Settings saved. Restart the application for changes to take effect."})
}

// apiPM2Delete mirrors api_pm2_delete().
func apiPM2Delete(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	currentUsername, userContext, err := injectedContext(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	siteName := r.PathValue("site_name")
	selectedDomain, _, _ := strings.Cut(siteName, "/")

	if !a.CheckDomainBelongsToUser(ctx, userID, selectedDomain) {
		writeAPIPM2JSON(w, http.StatusForbidden, map[string]string{"error": "You do not own this domain"})
		return
	}

	var serviceName, appType sql.NullString
	row := a.DB.QueryRowContext(ctx, "SELECT container, type FROM sites WHERE site_name = ?", siteName)
	if scanErr := row.Scan(&serviceName, &appType); scanErr != nil {
		writeAPIPM2JSON(w, http.StatusNotFound, map[string]string{"error": "Application not found"})
		return
	}

	kind, ok := kindByAppType(appType.String)
	if !ok {
		writeAPIPM2JSON(w, http.StatusBadRequest, map[string]string{"error": "Only NodeJS, Python, Ruby, Java or .NET applications can be deleted"})
		return
	}
	if appFeatureBlocked(a, w, r, appType.String) {
		return
	}

	docker.StartOrStopContainer(ctx, userContext, strings.ToLower(serviceName.String), "deactivate", "")

	webServerType, _ := docker.GetEnvValue(userContext, "WEB_SERVER")
	if webServerType == "apache" || webServerType == "openresty" || webServerType == "nginx" ||
		webServerType == "openlitespeed" || webServerType == "litespeed" {
		// sites.container is stored uppercase, the proxy was written with the lowercase name
		RemoveServiceProxies(ctx, userContext, strings.ToLower(serviceName.String))
	}

	composeData, loadErr := docker.LoadCompose(userContext)
	if loadErr != nil {
		writeAPIPM2JSON(w, http.StatusInternalServerError, map[string]string{"error": "Failed to update docker-compose.yml: " + loadErr.Error()})
		return
	}
	serviceKey := strings.ToLower(serviceName.String)
	if services, ok := composeData["services"].(map[string]any); ok {
		if _, exists := services[serviceKey]; exists {
			delete(services, serviceKey)
			if saveErr := docker.SaveCompose(userContext, composeData); saveErr != nil {
				writeAPIPM2JSON(w, http.StatusInternalServerError, map[string]string{"error": "Failed to update docker-compose.yml: " + saveErr.Error()})
				return
			}
		}
	}

	envFile := "/home/" + userContext + "/.env"
	if fileExists(envFile) {
		serviceNameUp := strings.ToUpper(serviceName.String)
		commentPrefix := "# " + kind.PyOrNode + ": " + serviceNameUp
		prefix := serviceNameUp + "_" + kind.PyOrNode + "_"
		content, _ := tenantfs.ReadFile(envFile)
		lines := strings.Split(string(content), "\n")
		filtered := make([]string, 0, len(lines))
		for _, line := range lines {
			trimmed := strings.TrimSpace(line)
			if strings.HasPrefix(trimmed, prefix) || strings.HasPrefix(trimmed, commentPrefix) {
				continue
			}
			filtered = append(filtered, line)
		}
		_ = tenantfs.WriteFile(envFile, []byte(strings.Join(filtered, "\n")), 0o644)
	}

	if _, execErr := a.DB.ExecContext(ctx, "DELETE FROM sites WHERE site_name = ?", siteName); execErr != nil {
		writeAPIPM2JSON(w, http.StatusInternalServerError, map[string]string{"error": "Deleted from docker but DB cleanup failed: " + execErr.Error()})
		return
	}

	_ = logger.RecordUserAction(a.Config, currentUsername, "deleted PM2 application "+siteName, reqip.ClientIP(r))
	// the code stays, a new deploy to the same folder starts from what is left there
	writeAPIPM2JSON(w, http.StatusOK, map[string]string{"message": "Application " + siteName + " deleted successfully. Files in the app folder were kept, remove them with the file manager if you no longer need them."})
}
