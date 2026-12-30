package appinstall

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/appdeploy"
	"gist.github.com/stefanpejcic/openpanel/internal/core/appkit"
	"gist.github.com/stefanpejcic/openpanel/internal/core/explain"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/git"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/websites"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// containerStartPollAttempts/containerStartPollInterval bound how long the post-install readiness check waits for a freshly started container to report State.Running=true
const (
	containerStartPollAttempts = 30
	containerStartPollInterval = 2 * time.Second
)

// containerFailureDetail inspects a container that never reached State.Running=true and returns a human-readable reason (OOM-killed, exit code, podman start error, or a log tail), or "" if nothing specific was found, and what the failure rules say about its log. Must be called before the container is `rm -f`'d, which takes its logs and state with it.
func containerFailureDetail(ctx context.Context, userContext, serviceName, appType string) (string, *explain.Finding) {
	inspectArgv := podmanmanager.PodmanArgv(userContext, "inspect", "-f",
		"{{.State.Status}}\t{{.State.ExitCode}}\t{{.State.OOMKilled}}\t{{.State.Error}}", serviceName)
	inspectOut, inspectErr := podmanmanager.Command(ctx, userContext, inspectArgv).Output()

	var reason string
	killed := false
	if inspectErr == nil {
		fields := strings.SplitN(strings.TrimSpace(string(inspectOut)), "\t", 4)
		if len(fields) == 4 {
			status, exitCode, oomKilled, stateErr := fields[0], fields[1], fields[2], fields[3]
			killed = oomKilled == "true"
			switch {
			case killed:
				reason = "Container was killed for using too much memory (out of memory). Increase the memory limit allocated to this app."
			case stateErr != "" && stateErr != "<no value>":
				reason = "Error: " + stateErr
			case status == "exited" && exitCode != "0" && exitCode != "":
				reason = "Container exited with code " + exitCode + "."
			}
		}
	}

	logsArgv := podmanmanager.PodmanArgv(userContext, "logs", "--tail", strconv.Itoa(explain.LogLines), serviceName)
	output := ""
	if logsOut, logsErr := podmanmanager.Command(ctx, userContext, logsArgv).CombinedOutput(); logsErr == nil {
		output = string(logsOut)
		if tail := strings.Join(lastLines(strings.Split(strings.TrimSpace(output), "\n"), 20), "\n"); tail != "" {
			const maxTailLen = 2000
			if len(tail) > maxTailLen {
				tail = "…" + tail[len(tail)-maxTailLen:]
			}
			if reason != "" {
				reason += "\n"
			}
			reason += "Last container output:\n" + tail
		}
	}

	return reason, explain.Explain(appType, output, killed)
}

// vendoredComposeServiceIndent is the leading-space indent the vendored SERVICE.yml templates hardcode for their own top-level service key
const vendoredComposeServiceIndent = 2

// composeServiceIndent detects the indent actually used by service keys under "services:", from the indent of the first non-blank line following it (always a service key) - can't be assumed fixed since a vendored file starts at 2 spaces but yaml.v3 re-indents to 4 once docker.SaveCompose rewrites it. Defaults to vendoredComposeServiceIndent if there's no non-blank line.
func composeServiceIndent(linesAfterServices []string) int {
	for _, line := range linesAfterServices {
		trimmed := strings.TrimRight(line, "\n")
		if strings.TrimSpace(trimmed) == "" {
			continue
		}
		return len(trimmed) - len(strings.TrimLeft(trimmed, " "))
	}
	return vendoredComposeServiceIndent
}

// indentComposeService re-indents a rendered SERVICE.yml template (whose service key sits at vendoredComposeServiceIndent) to match existingIndent, the indent its siblings actually use under "services:" - see composeServiceIndent. Getting this wrong isn't just cosmetic: a deeper-indented sibling is invalid YAML, and this broke every fresh install in production before it was fixed.
func indentComposeService(serviceStr string, existingIndent int) string {
	pad := ""
	if existingIndent > vendoredComposeServiceIndent {
		pad = strings.Repeat(" ", existingIndent-vendoredComposeServiceIndent)
	}
	return pad + strings.ReplaceAll(strings.TrimSuffix(serviceStr, "\n"), "\n", "\n"+pad) + "\n"
}

// HandleInstallPage renders the install form and handles the early over-limit check for a POST; the streaming install itself is handled separately by HandleInstall
func HandleInstallPage(kind Kind, a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	injectedData, err := a.InjectData(ctx, userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	planID, _ := injectedData["hosting_plan"].(int)
	plan, _ := a.QueryPlanDetailsByID(ctx, planID)
	websitesLimit := web.AtoiDefault(plan.WebsitesLimit, 0)
	websiteCount, _ := appkit.CountUserWebsites(a, userID)

	if websitesLimit != 0 && websiteCount >= websitesLimit {
		web.Flash(a, w, r, "warning", web.Tr(a, r, "You have reached the maximum number of sites allowed.%(upgrade_message)s", "upgrade_message", plan.UpgradeMessage()))
	} else if r.Method == http.MethodPost {
		HandleInstall(kind, a, w, r)
		return
	}

	domains, _ := a.AllDomainsForUser(ctx, userID)
	renderInstallPage(kind, a, w, r, domains)
}

// HandleInstall drives the NDJSON-streamed install of one app-type service. Some failure branches deliberately end the stream early with a bare `return` instead of an {"error":...} event - once streaming has started, there's no clean way to signal a mid-stream failure besides stopping, so the browser just sees it stall until the front-end's 5-minute hang timer fires, matching how the UI treats any interrupted install stream.
func HandleInstall(kind Kind, a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	injectedData, err := a.InjectData(ctx, userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	currentUsername, _ := injectedData["current_username"].(string)
	userContext, _ := injectedData["context"].(string)

	w.Header().Set("Content-Type", "application/x-ndjson")
	flusher, canFlush := w.(http.Flusher)
	emit := func(v map[string]any) { web.WriteNDJSON(w, flusher, canFlush, v) }

	ipAddress := reqip.ClientIP(r)

	domainID := r.FormValue("domain_id")
	serviceName := r.FormValue("service_name")
	if serviceName == "" || domainID == "" {
		emit(map[string]any{"error": web.Tr(a, r, "Missing required fields domain or service_name")})
		return
	}
	serviceName = strings.ToLower(serviceName)

	if !isValidServiceName(serviceName) {
		emit(map[string]any{"error": web.Tr(a, r, "Invalid service name. Use only letters, numbers, '_' and '-'.")})
		return
	}
	serviceNameUp := strings.ToUpper(serviceName)

	startupFile := r.FormValue("startup_file")
	cpuLimit := getValidatedFloat(r.FormValue("cpu_limit"), "0.5")
	memLimit := getValidatedFloat(r.FormValue("mem_limit"), "1.0")
	pidsLimit := getValidatedInt(r.FormValue("pids_limit"), "500")

	var appPort int
	if portStr := strings.TrimSpace(r.FormValue("port")); portStr != "" && kind.AppType != "n8n" {
		p, perr := strconv.Atoi(portStr)
		if perr != nil || p < 1 || p > 65535 {
			emit(map[string]any{"error": web.Tr(a, r, "Invalid port, use a number from 1 to 65535.")})
			return
		}
		appPort = p
	}

	emit(map[string]any{"status": "Checking if existing installation processes are running.."})
	// locked on the target folder, installs into other folders run at the same time and the plan limit counts the sites they will add
	lockTarget := appkit.InstallTargetByID(ctx, a, domainID, strings.ToLower(strings.ReplaceAll(r.FormValue("subdirectory"), " ", "")))
	if lockErr := appkit.BeginInstall(currentUsername, lockTarget, func(running int) error {
		return a.WebsitesLimitErrorPending(ctx, userID, running)
	}); lockErr != nil {
		emit(map[string]any{"error": lockErr.Error()})
		return
	}
	defer appkit.RemoveLockFile(currentUsername, lockTarget)

	var topDomain string
	var docrootNull sql.NullString
	row := a.DB.QueryRowContext(ctx, "SELECT domain_url, docroot FROM domains WHERE domain_id = ?", domainID)
	if scanErr := row.Scan(&topDomain, &docrootNull); scanErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Domain not found")})
		return
	}
	docroot := docrootNull.String

	if !a.CheckDomainBelongsToUser(ctx, userID, topDomain) {
		emit(map[string]any{"error": web.Tr(a, r, "You do not own this domain.")})
		return
	}

	emit(map[string]any{"status": "Validating provided data"})
	subdirectory := strings.ToLower(r.FormValue("subdirectory"))
	version := r.FormValue("version")
	if version == "" {
		version = "latest"
	}
	customCmd := r.FormValue("custom_cmd")
	requirements := normalizeRequirements(r.FormValue("requirements"))
	gitRepoURL := strings.TrimSpace(r.FormValue("git_repo_url"))
	githubRepo := strings.TrimSpace(r.FormValue("github_repo"))
	if !gitAllowed(a, r) {
		gitRepoURL, githubRepo = "", ""
	}
	if githubRepo != "" {
		// an API token can be limited to this app type, it must not reach the connected GitHub accounts through here
		if strings.HasPrefix(r.URL.Path, "/api/") {
			emit(map[string]any{"error": web.Tr(a, r, "A repository from a connected GitHub account can only be picked in the panel.")})
			return
		}
		gitRepoURL = ""
	}

	if !cmsapp.IsValidSubdirectory(subdirectory) {
		emit(map[string]any{"error": web.Tr(a, r, "Invalid subdirectory.")})
		return
	}
	if version != "latest" && !isValidVersion(version) {
		emit(map[string]any{"error": web.Tr(a, r, "Invalid version.")})
		return
	}
	if startupFile != "" && !isValidStartupFile(startupFile) {
		emit(map[string]any{"error": web.Tr(a, r, "Invalid startup file.")})
		return
	}
	if customCmd != "" && !isValidCustomCommand(customCmd) {
		emit(map[string]any{"error": web.Tr(a, r, "Invalid custom command.")})
		return
	}
	if !isValidGitURL(gitRepoURL) {
		emit(map[string]any{"error": web.Tr(a, r, "Invalid git repository URL. Only https:// URLs are supported.")})
		return
	}

	var ownerEmail, ownerFirstName, ownerLastName, ownerPassword string
	if kind.AppType == "n8n" {
		ownerEmail = strings.TrimSpace(r.FormValue("owner_email"))
		ownerFirstName = strings.TrimSpace(r.FormValue("owner_first_name"))
		ownerLastName = strings.TrimSpace(r.FormValue("owner_last_name"))
		ownerPassword = r.FormValue("owner_password")
		if ownerEmail == "" || ownerFirstName == "" || ownerLastName == "" || ownerPassword == "" {
			emit(map[string]any{"error": web.Tr(a, r, "Owner account first name, last name, email and password are all required.")})
			return
		}
		if len(ownerPassword) < 8 || len(ownerPassword) > 64 {
			emit(map[string]any{"error": web.Tr(a, r, "Owner password must be 8 to 64 characters long.")})
			return
		}
		if !cmsapp.ValidEmail(ownerEmail) {
			emit(map[string]any{"error": web.Tr(a, r, "Invalid owner email address.")})
			return
		}
	}

	// a root-level install gets a catch-all `ProxyPass /` in the vhost, which Apache matches before any other path (mod_proxy matches by file order, not specificity) - so a root app would silently break every subdirectory site on the domain, and the reverse breaks too (a subdirectory app behind an existing root app is unreachable). Neither can be fixed by reordering, so both cases are blocked outright.
	if subdirectory == "" {
		var otherSitesCount int
		if countErr := a.DB.QueryRowContext(ctx, "SELECT COUNT(*) FROM sites WHERE site_name LIKE ?", topDomain+"/%").Scan(&otherSitesCount); countErr == nil && otherSitesCount > 0 {
			emit(map[string]any{"error": web.Tr(a, r, "This domain already has %(count)s other site(s) installed in a subdirectory. Installing %(label)s at the domain root would make those unreachable (a root app's reverse proxy catches every request on the domain, including existing subdirectories) - install into a subdirectory instead, or remove the other site(s) first.", "count", strconv.Itoa(otherSitesCount), "label", kind.label())})
			return
		}
	} else {
		var rootAppType string
		if scanErr := a.DB.QueryRowContext(ctx, "SELECT type FROM sites WHERE site_name = ? AND type IN ('NodeJS','Python','Ruby','Java','DotNet','Docker')", topDomain).Scan(&rootAppType); scanErr == nil {
			emit(map[string]any{"error": web.Tr(a, r, "This domain already has a %(app_type)s application installed at its root. That root app's reverse proxy catches every request on the domain, so a new site in a subdirectory would never actually be reachable - remove the root application first, or choose a different domain.", "app_type", rootAppType)})
			return
		}
	}

	installPath := docroot
	selectedDomain := topDomain
	if subdirectory != "" {
		subdirectory = strings.ReplaceAll(subdirectory, " ", "")
		installPath = docroot + "/" + subdirectory
		selectedDomain = selectedDomain + "/" + subdirectory
	}

	githubRepoName, appStarted := "", false
	if githubRepo != "" {
		emit(map[string]any{"status": "Getting the code from GitHub: " + githubRepo})
		name, removeRepo, gitErr := git.AddForApp(ctx, a, r, userID, currentUsername, userContext, git.AppSource{
			Account: r.FormValue("account"), Repo: githubRepo, Branch: strings.TrimSpace(r.FormValue("branch")), Domain: topDomain, TargetDir: installPath,
		})
		if gitErr != nil {
			emit(map[string]any{"error": web.Tr(a, r, gitErr.Error())})
			return
		}
		githubRepoName = name
		defer func() {
			if !appStarted {
				removeRepo()
			}
		}()
	}

	if gitRepoURL != "" && useStagedRepo(userContext, gitRepoURL, installPath) {
		emit(map[string]any{"status": "Using the copy of the repository that was already downloaded"})
	}

	emit(map[string]any{"status": "Generating docker-compose entry for " + kind.label() + " application: '" + serviceName + "'"})
	emit(map[string]any{"status": "Starting the actual install of " + kind.label() + " application"})

	templatePath := "/etc/openpanel/docker/compose/" + kind.AppType + ".yml"
	templateBytes, tmplErr := tenantfs.ReadFile(templatePath)
	if tmplErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Error reading/parsing template: %(error)s", "error", tmplErr.Error())})
		return
	}
	templateStr := string(templateBytes)

	// the vendored template hardcodes "pids: 100" - swap it for an env-var placeholder before the SERVICE_NAME replace below, so PIDs becomes as editable as CPU/RAM post-install (see handlePM2Update in pm2.go)
	templateStr = strings.ReplaceAll(templateStr, "pids: 100", `pids: "${SERVICE_NAME_`+kind.PyOrNode+`_PIDS:-100}"`)

	resolvedCommand := buildAppRunCommand(kind, requirements, customCmd, startupFile, gitRepoURL)
	// the folder can have the .git of an app that was here before, a failed deploy must not go back to its code
	if dir, ok := appdeploy.Folder(userContext, installPath); ok && gitRepoURL != "" {
		dir.ForgetAll()
	}

	nestedCommandPattern := "${SERVICE_NAME_" + kind.PyOrNode + "_REQUIREMENTS:+" + kind.InstallToken + " &&} " +
		"${SERVICE_NAME_" + kind.PyOrNode + "_CUSTOM_CMD:-" + kind.RunToken + " ${SERVICE_NAME_" + kind.PyOrNode + "_STARTUP_FILE:-" + kind.DefaultStartupFile + "}}"

	replaced := strings.ReplaceAll(templateStr, nestedCommandPattern, resolvedCommand)
	replaced = strings.ReplaceAll(replaced, "SERVICE_NAME", serviceNameUp)
	replaced = strings.ReplaceAll(replaced, "SERVICE", serviceName)
	newServiceStr := replaced

	dataVolume := ""
	if kind.DataVolume {
		dataVolume = "  " + serviceName + "_data:\n    driver: local\n    labels:\n      description: \"This volume holds the " + kind.label() + " application's data directory.\"\n      purpose: \"storage\"\n"
	}
	undoCompose, composeErr := addAppService(userContext, serviceName, newServiceStr, dataVolume)
	switch {
	case composeErr == nil:
	case errors.Is(composeErr, os.ErrNotExist):
		emit(map[string]any{"error": "docker-compose.yml file does not exist, contact support!"})
		return
	case errors.Is(composeErr, errServiceExists):
		emit(map[string]any{"error": web.Tr(a, r, "Service '%(name)s' already exists, please use a different name.", "name", serviceName)})
		return
	case errors.Is(composeErr, errNoServicesBlock), errors.Is(composeErr, errNoVolumesBlock):
		emit(map[string]any{"error": composeErr.Error()})
		return
	default:
		emit(map[string]any{"error": web.Tr(a, r, "Error updating compose file: %(error)s", "error", composeErr.Error())})
		return
	}
	undo := func() {
		undoCompose()
		_ = removeAppEnv(userContext, kind, serviceNameUp)
	}
	emit(map[string]any{"status": "Added '" + serviceName + "' to docker-compose.yml"})

	envVariables := "\n# " + kind.PyOrNode + ": " + serviceNameUp + "\n" +
		serviceNameUp + "_" + kind.PyOrNode + "_TAG=\"" + version + "\""
	if requirements == "1" {
		envVariables += "\n" + serviceNameUp + "_" + kind.PyOrNode + "_REQUIREMENTS=\"1\""
	} else {
		envVariables += "\n" + serviceNameUp + "_" + kind.PyOrNode + "_REQUIREMENTS=\"\""
	}
	envVariables += "\n" + serviceNameUp + "_" + kind.PyOrNode + "_STARTUP_FILE=\"" + startupFile + "\"" +
		"\n" + serviceNameUp + "_" + kind.PyOrNode + "_CUSTOM_CMD=\"" + customCmd + "\"" +
		"\n" + serviceNameUp + "_" + kind.PyOrNode + "_GIT_URL=\"" + gitRepoURL + "\"" +
		"\n" + serviceNameUp + "_" + kind.PyOrNode + "_WORKDIR=\"" + installPath + "\"" +
		"\n" + serviceNameUp + "_" + kind.PyOrNode + "_CPU=\"" + formatPyFloat(cpuLimit) + "\"" +
		"\n" + serviceNameUp + "_" + kind.PyOrNode + "_RAM=\"" + formatPyFloat(memLimit) + "G\"" +
		"\n" + serviceNameUp + "_" + kind.PyOrNode + "_PIDS=\"" + strconv.Itoa(pidsLimit) + "\"\n"

	if envErr := appendAppEnv(userContext, envVariables); envErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Failed to update .env: %(error)s", "error", envErr.Error())})
	}
	emit(map[string]any{"status": "Service added successfully", "success": true})

	emit(map[string]any{"status": "Starting docker container.."})
	startResult := docker.StartOrStopContainer(ctx, userContext, serviceName, "activate", "")
	if !startResult.Success {
		// `podman-compose up` itself failed - no container was ever created, so containerFailureDetail below has nothing to inspect. Report the real reason now rather than falling through to the poll loop, which would just time out.
		undo()
		emit(map[string]any{"error": web.Tr(a, r, "Container failed to start. %(message)s", "message", startResult.Message)})
		return
	}

	emit(map[string]any{"status": "Checking if container started..."})
	// a single fixed sleep-then-check would false-negative here: the entrypoint typically runs npm/pip install first, plus an image pull on first use, both easily exceeding a few seconds, and State.Running stays false the whole time it's mid-install/mid-pull, not true-with-a-delay. Poll generously instead.
	isRunning := false
	for attempt := 0; attempt < containerStartPollAttempts; attempt++ {
		time.Sleep(containerStartPollInterval)
		// has to ask the user's own podman, root's instance never sees the container running
		if in, err := podmanmanager.InspectContainer(ctx, userContext, serviceName); err == nil && in.State.Running {
			isRunning = true
			break
		}
	}

	if !isRunning {
		// grab the reason before the container is torn away below - `podman rm -f` takes its logs and inspect state with it, so this is the only chance to see why it actually failed
		failureDetail, cause := containerFailureDetail(ctx, userContext, serviceName, kind.AppType)
		undo()
		rmArgv := podmanmanager.PodmanArgv(userContext, "rm", "-f", serviceName)
		_ = podmanmanager.Command(ctx, userContext, rmArgv).Run()
		errMsg := "Container failed to start."
		if failureDetail != "" {
			errMsg += " " + failureDetail
		} else {
			errMsg += " Please check allocated resources."
		}
		event := map[string]any{"error": errMsg}
		// the hints are for apps /api/deploy can install, n8n isn't one
		if _, ok := kindByAppType(kind.AppType); ok && cause != nil {
			event["failure"] = newFailure(a, r, cause, explain.App{NotInstalled: true, InstallsDeps: requirements == "1"})
		}
		emit(event)
		return
	}

	appStarted = true
	emit(map[string]any{"status": "Container '" + serviceName + "' is running successfully."})
	if githubRepoName != "" {
		if note := strings.TrimSpace(git.HookForApp(ctx, a, r, currentUsername, userContext, githubRepoName)); note != "" {
			emit(map[string]any{"status": note})
		}
	}

	emit(map[string]any{"status": "Detecting installed webserver"})
	webServerType, _ := docker.GetEnvValue(userContext, "WEB_SERVER")

	switch {
	// litespeed enterprise reads apache style vhosts, only openlitespeed has its own format
	case webServerType == "apache", webServerType == "litespeed":
		emit(map[string]any{"status": "Editing Apache configuration: creating reverse proxy from " + selectedDomain + " to container " + serviceName})
		editApacheConfig(userContext, topDomain, subdirectory, serviceName, appPort, kind.NeedsWebSocket)
	case webServerType == "nginx":
		emit(map[string]any{"status": "Editing Nginx configuration: creating reverse proxy from " + selectedDomain + " to container " + serviceName})
		if nginxErr := editNginxConfig(ctx, userContext, topDomain, subdirectory, serviceName, webServerType, appPort, kind.NeedsWebSocket); nginxErr != "" {
			// app is already running so keep going, the user can add the proxy by hand
			emit(map[string]any{"status": nginxErr})
		}
	case strings.Contains(strings.ToLower(webServerType), "litespeed"):
		emit(map[string]any{"status": "Editing Litespeed configuration: creating reverse proxy from " + selectedDomain + " to container " + serviceName})
		if lswsErr := editLswsConfig(userContext, topDomain, subdirectory, serviceName, appPort); lswsErr != "" {
			return
		}
	case webServerType == "openresty":
		emit(map[string]any{"status": "Editing OpenResty configuration: creating reverse proxy from " + selectedDomain + " to container " + serviceName})
		if nginxErr := editNginxConfig(ctx, userContext, topDomain, subdirectory, serviceName, webServerType, appPort, kind.NeedsWebSocket); nginxErr != "" {
			// app is already running so keep going, the user can add the proxy by hand
			emit(map[string]any{"status": nginxErr})
		}
	default:
		emit(map[string]any{"status": "Unknown webserver for user, no domain conf will be edited! Create proxy manually."})
		return
	}

	emit(map[string]any{"status": "Reloading " + webServerType + " to apply the new proxy"})
	reloadWebserver(ctx, userContext, webServerType)

	emit(map[string]any{"status": "Installation finished, adding the new application to SiteManager"})

	var insertErr error
	if appPort != 0 {
		_, insertErr = a.DB.ExecContext(ctx,
			"INSERT INTO sites (site_name, domain_id, version, type, path, container, ports) VALUES (?, ?, ?, ?, ?, ?, ?)",
			selectedDomain, domainID, version, kind.DisplayAppType, startupFile, serviceNameUp, appPort)
	} else {
		_, insertErr = a.DB.ExecContext(ctx,
			"INSERT INTO sites (site_name, domain_id, version, type, path, container) VALUES (?, ?, ?, ?, ?, ?)",
			selectedDomain, domainID, version, kind.DisplayAppType, startupFile, serviceNameUp)
	}
	if insertErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "An error occurred: %(error)s", "error", insertErr.Error())})
		return
	}
	websites.TriggerScreenshotGeneration(a, selectedDomain)

	emit(appkit.InstallDoneEvent("New "+kind.label()+" application setup completed!", selectedDomain, appkit.InstallInfo{}))
	_ = logger.RecordUserAction(a.Config, currentUsername, "created a new "+kind.label()+" application on domain "+selectedDomain, ipAddress)
}

// formatPyFloat formats a float for the .env values written here, keeping at least one digit after the decimal point - unlike strconv.FormatFloat's -1 precision, which drops a bare ".0"
func formatPyFloat(v float64) string {
	s := strconv.FormatFloat(v, 'f', -1, 64)
	if !strings.Contains(s, ".") {
		s += ".0"
	}
	return s
}
