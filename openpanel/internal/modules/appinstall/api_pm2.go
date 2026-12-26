package appinstall

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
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

// RegisterPM2API wires the pm2 API for any runtime feature, each handler checks the app's own, one "{rest...}" route per method strips the suffixes itself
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

// appService finds the compose service behind a site the caller owns, site names like example.com/blog have dots so they can't be service names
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

// apiPM2PostDispatch dispatches POST /api/pm2/{site_name}/start|stop|restart.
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
	// a site that isn't an app the panel starts has nothing to check
	kind, isApp := kindByAppType(appType)
	var check *restartCheck
	switch action {
	case "stop":
		endRestartCheck(userContext, service, kind, func() { out, runErr = docker.ServiceDown(ctx, userContext, service) })
	case "start":
		if isApp {
			check = beginStartCheck(ctx, a, userContext, service, siteName, kind)
		}
		out, runErr = docker.ServiceUp(ctx, userContext, service, false, false)
	case "restart":
		if !opts.NoPull {
			out, runErr = run(podmanmanager.PodmanComposeArgv("-f", composeFile, "pull", service))
		}
		if runErr == nil {
			if isApp {
				check = beginRestartCheck(ctx, a, userContext, service, siteName, kind)
			}
			out, runErr = docker.ServiceUp(ctx, userContext, service, true, false)
		}
	}
	if runErr != nil {
		check.failedToStart()
		writeAPIPM2JSON(w, http.StatusInternalServerError, map[string]string{"error": strings.TrimSpace(string(out))})
		return
	}

	if action != "stop" {
		refreshProxyUpstreams(ctx, userContext)
		check.watch()
	}
	_ = logger.RecordUserAction(a.Config, currentUsername, action+"ed PM2 application "+siteName, reqip.ClientIP(r))
	answer := map[string]string{"message": "Application " + siteName + " " + action + "ed successfully"}
	if check != nil {
		answer["next"] = "The app starts from the newest commit now. Poll GET /api/deploy/status?site=" + siteName + ", last_restart there says whether it came up or went back to the last working commit."
	}
	writeAPIPM2JSON(w, http.StatusOK, answer)
}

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
		Version      string  `json:"version"`
		Requirements *string `json:"requirements"`
		StartupFile  string  `json:"startup_file"`
		CustomCmd    string  `json:"custom_cmd"`
		Workdir      string  `json:"workdir"`
		CPU          string  `json:"cpu"`
		RAM          string  `json:"ram"`
	}
	_ = json.NewDecoder(r.Body).Decode(&body)

	version := strings.TrimSpace(body.Version)
	startupFile := strings.TrimSpace(body.StartupFile)
	customCmd := strings.TrimSpace(body.CustomCmd)
	workdir := strings.TrimSpace(body.Workdir)
	cpu := strings.TrimSpace(body.CPU)
	ram := strings.TrimSpace(body.RAM)

	var errs []string
	if version != "" && !isValidVersion(version) {
		errs = append(errs, "Invalid version format")
	}
	if startupFile != "" && !isValidStartupFile(startupFile) {
		errs = append(errs, "Invalid startup file path")
	}
	// the same rule as start_cmd of /api/deploy, the command ends up inside sh -c "..." in the compose file
	if customCmd != "" && (!isValidCustomCommand(customCmd) || strings.ContainsAny(customCmd, "\"\\`") || len(customCmd) > 500) {
		errs = append(errs, "Invalid custom startup command (no quotes, backslashes, backticks, .. or new lines)")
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

	set := map[string]string{}
	for key, value := range map[string]string{"TAG": version, "STARTUP_FILE": startupFile, "WORKDIR": workdir, "CPU": cpu, "RAM": ramValue, "CUSTOM_CMD": customCmd} {
		if value != "" {
			set[key] = value
		}
	}
	// the only setting that can be saved empty, and left out it keeps its value: a new memory limit shouldn't turn off installing dependencies
	if body.Requirements != nil {
		set["REQUIREMENTS"] = normalizeRequirements(*body.Requirements)
	}
	// the start command is written into the compose file, so what is part of it has to change there too or a restart starts the old one
	command, rebuild := "", false
	if _, changed := set["REQUIREMENTS"]; !kind.Simple && (changed || startupFile != "" || customCmd != "") {
		var cmdErr error
		saved := func(name string) string {
			v, _ := docker.GetEnvValue(userContext, prefix+name)
			return v
		}
		if command, cmdErr = appCommand(kind, saved, set); cmdErr != nil {
			writeAPIPM2JSON(w, http.StatusBadRequest, map[string]any{"errors": []string{cmdErr.Error()}})
			return
		}
		rebuild = true
	}
	content, _ := tenantfs.ReadFile(envFile)
	if version != "" && strings.Contains("\n"+string(content), "\n"+prefix+"TAG=") {
		_, _ = a.DB.ExecContext(ctx, "UPDATE sites SET version = ? WHERE site_name = ?", version, siteNameLower)
	}
	_ = tenantfs.WriteFile(envFile, []byte(setAppEnv(string(content), prefix, set)), 0o644)
	if rebuild {
		if cmdErr := setComposeCommand(userContext, service, command); cmdErr != nil {
			writeAPIPM2JSON(w, http.StatusInternalServerError, map[string]string{"error": "The settings are saved, but the start command could not be written: " + cmdErr.Error()})
			return
		}
	}

	_ = logger.RecordUserAction(a.Config, currentUsername, "updated PM2 application settings for "+siteNameLower, reqip.ClientIP(r))
	writeAPIPM2JSON(w, http.StatusOK, map[string]string{"message": "Settings saved. Restart the application for changes to take effect."})
}

// appCommand is the app's start command with the settings in set over the saved ones. The account can edit .env, so saved values are checked like new ones.
func appCommand(kind Kind, saved func(name string) string, set map[string]string) (string, error) {
	value := func(name string) string {
		if v, ok := set[name]; ok {
			return v
		}
		return saved(name)
	}
	requirements, startupFile, customCmd, gitURL := normalizeRequirements(value("REQUIREMENTS")), value("STARTUP_FILE"), value("CUSTOM_CMD"), value("GIT_URL")
	switch {
	case startupFile != "" && !isValidStartupFile(startupFile):
		return "", errors.New("the saved startup file is invalid, send startup_file too")
	case customCmd != "" && !isValidCustomCommand(customCmd):
		return "", errors.New("the saved startup command is invalid, send custom_cmd too")
	case !isValidGitURL(gitURL):
		return "", errors.New("the saved git repository URL is invalid, change it on the Options tab")
	}
	return buildAppRunCommand(kind, requirements, customCmd, startupFile, gitURL), nil
}

// setComposeCommand writes the start command of one service, the way the Options tab does
func setComposeCommand(userContext, service, command string) error {
	composeData, err := docker.LoadCompose(userContext)
	if err != nil {
		return err
	}
	services, _ := composeData["services"].(map[string]any)
	svc, ok := services[service].(map[string]any)
	if !ok {
		return errors.New("service not found in docker-compose.yml")
	}
	svc["command"] = `sh -c "` + command + `"`
	return docker.SaveCompose(userContext, composeData)
}

// setAppEnv gives the app's lines in .env new values, settings that aren't in set and lines the file doesn't have stay as they are
func setAppEnv(content, prefix string, set map[string]string) string {
	lines := strings.Split(content, "\n")
	for i, line := range lines {
		key, _, ok := strings.Cut(line, "=")
		name, isApp := strings.CutPrefix(key, prefix)
		if value, change := set[name]; ok && isApp && change {
			lines[i] = key + `="` + value + `"`
		}
	}
	return strings.Join(lines, "\n")
}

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

	endRestartCheck(userContext, strings.ToLower(serviceName.String), kind, func() {
		docker.StartOrStopContainer(ctx, userContext, strings.ToLower(serviceName.String), "deactivate", "")
	})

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
