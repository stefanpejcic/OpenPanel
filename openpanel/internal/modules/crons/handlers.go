package crons

import (
	"context"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

func handleCronjobsLog(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	_, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	lines := 100
	if v := r.URL.Query().Get("lines"); v != "" {
		if n, parseErr := strconv.Atoi(v); parseErr == nil && n > 0 {
			lines = n
		}
	}
	jobName := r.URL.Query().Get("job")

	if len(jobName) > 50 {
		web.WriteJSON(w, http.StatusBadRequest, map[string]any{"error": web.Tr(a, r, "Job name too long")})
		return
	}

	body, status, missing := fetchCronLog(ctx, a, userContext, lines)
	if status != http.StatusOK {
		// nothing has run yet
		if missing {
			web.WriteJSON(w, http.StatusOK, []map[string]string{})
			return
		}
		web.WriteJSON(w, status, map[string]any{"error": web.Tr(a, r, "Failed to fetch the log")})
		return
	}

	var pattern *regexp.Regexp
	if jobName != "" {
		pattern = regexp.MustCompile(`\[Job "` + regexp.QuoteMeta(jobName) + `"`)
	}

	var matched []map[string]string
	for _, line := range strings.Split(body, "\n") {
		if pattern == nil || pattern.MatchString(line) {
			matched = append(matched, map[string]string{"log": line})
			if lines > 0 && len(matched) > lines {
				matched = matched[len(matched)-lines:]
			}
		}
	}
	if matched == nil {
		matched = []map[string]string{}
	}

	web.WriteJSON(w, http.StatusOK, matched)
}

// handleCronjobs is the Cron Jobs tab, ?view=code still works for API callers and old links
func handleCronjobs(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	if r.URL.Query().Get("view") == "code" {
		if r.URL.Query().Get("output") != "json" {
			http.Redirect(w, r, "/cronjobs/editor", http.StatusFound)
			return
		}
		handleCronjobsView(a, w, r, "code")
		return
	}
	handleCronjobsView(a, w, r, "table")
}

// handleCronjobsView renders one of the three tabs: table, code (File Editor) or logs
func handleCronjobsView(a *appctx.App, w http.ResponseWriter, r *http.Request, view string) {
	ctx := r.Context()
	_, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	path := cronFilePath(userContext)
	if info, statErr := tenantfs.Stat(path); statErr == nil && info.Size() > int64(cronMaxFileSizeBytes(a)) {
		web.WriteJSON(w, http.StatusBadRequest, map[string]any{
			"error": web.Tr(a, r, "Cron file exceeds the %(size)s KB limit. Please contact the administrator.", "size", cronMaxFileSizeKB(a)),
		})
		return
	}

	if data, readErr := tenantfs.ReadFile(path); readErr != nil || !hasCronJobs(strings.Split(string(data), "\n")) {
		stopIdleCron(ctx, userContext)
	}

	switch view {
	case "code":
		content := ""
		if data, readErr := tenantfs.ReadFile(path); readErr == nil {
			content = normalizeCronFile(string(data))
		}
		if r.URL.Query().Get("output") == "json" {
			web.WriteJSON(w, http.StatusOK, content)
			return
		}
		renderCronjobsCodePage(a, w, r, userContext, content)

	case "table":
		content := ""
		if data, readErr := tenantfs.ReadFile(path); readErr == nil {
			content = string(data)
		}
		cronJobs := ParseCronFile(content)

		serviceNames := cronContainers(ctx, userContext)

		if r.URL.Query().Get("output") == "json" {
			web.WriteJSON(w, http.StatusOK, cronJobs)
			return
		}

		var scheduleIssues []ScheduleIssue
		for _, job := range cronJobs {
			if errMsg := validateCronSchedule(job.Schedule); errMsg != "" {
				id := job.Comment
				if id == "" {
					id = job.Schedule
				}
				scheduleIssues = append(scheduleIssues, ScheduleIssue{ID: "cron-schedule:" + id, Severity: "error", Message: errMsg})
			}
		}

		renderCronjobsTablePage(a, w, r, userContext, serviceNames, cronJobs, scheduleIssues, cronTimeZone(userContext))

	case "logs":
		content := ""
		if data, readErr := tenantfs.ReadFile(path); readErr == nil {
			content = string(data)
		}
		renderCronjobsLogsPage(a, w, r, userContext, ParseCronFile(content), r.URL.Query().Get("job"))

	default:
		http.Error(w, "internal error", http.StatusInternalServerError)
	}
}

func handleCronjobsNew(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	_, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	// live schedule check for the form, same parser and zone the save and the jobs table use
	if r.URL.Query().Has("preview") {
		web.WriteJSON(w, http.StatusOK, schedulePreview(web.RequestTranslator(a, r), r.URL.Query().Get("preview"), time.Now(), cronTimeZone(userContext)))
		return
	}

	serviceNames := cronContainers(ctx, userContext)

	if r.URL.Query().Get("output") == "json" {
		web.WriteJSON(w, http.StatusOK, serviceNames)
		return
	}

	phpContainer, dbContainer := "", ""
	if v, ok := docker.GetEnvValue(userContext, "DEFAULT_PHP_VERSION"); ok && containsString(serviceNames, "php-fpm-"+v) {
		phpContainer = "php-fpm-" + v
	}
	if v, ok := docker.GetEnvValue(userContext, "MYSQL_TYPE"); ok && containsString(serviceNames, v) {
		dbContainer = v
	}
	var names []string
	if data, readErr := tenantfs.ReadFile(cronFilePath(userContext)); readErr == nil {
		for _, j := range ParseCronFile(string(data)) {
			names = append(names, j.Comment)
		}
	}
	renderCronjobsNewPage(a, w, r, userContext, serviceNames, phpContainer, dbContainer, names, cronTimeZone(userContext).String())
}

func writeCronFile(userContext, content string, truncate bool) error {
	flags := os.O_CREATE | os.O_WRONLY
	if truncate {
		flags |= os.O_TRUNC
	} else {
		flags |= os.O_APPEND
	}
	f, err := tenantfs.OpenFile(cronFilePath(userContext), flags, 0o644)
	if err != nil {
		return err
	}
	defer f.Close()
	_, err = f.WriteString(strings.TrimSpace(cronFileFor(userContext, content)) + "\n\n")
	return err
}

// stopIdleCron removes the cron container when there's no enabled job, ofelia exits on an empty schedule and the restart policy would keep bringing it back
func stopIdleCron(ctx context.Context, userContext string) {
	if !OwnService(userContext) {
		return
	}
	// down removes the container, so only a missing one is already idle, a just started or crash looping one isn't "running"
	if cronStatus(ctx, userContext, "cron").State != "not_found" {
		cronStartStop(ctx, userContext, "cron", "deactivate", "")
	}
}

// tests replace these
var (
	cronStatus    = docker.GetContainerStatus
	cronRunning   = docker.IsServiceRunning
	cronStartStop = docker.StartOrStopContainer
	cronCompose   = docker.ComposeContainer
	readCronFile  = func(userContext string) ([]byte, error) { return tenantfs.ReadFile(cronFilePath(userContext)) }
)

func cronFileHasJobs(userContext string) bool {
	content, err := readCronFile(userContext)
	if err != nil {
		// an unreadable file is no reason to stop someone's jobs
		return !os.IsNotExist(err)
	}
	return hasCronJobs(strings.Split(string(content), "\n"))
}

// restartOrActivateCron applies crons.ini in the account's own cron container, without an enabled job it is stopped instead
func restartOrActivateCron(ctx context.Context, userContext string) {
	if !OwnService(userContext) {
		return
	}
	if !cronFileHasJobs(userContext) {
		stopIdleCron(ctx, userContext)
		return
	}
	if cronRunning(ctx, userContext, "cron") {
		cronCompose(ctx, userContext, "cron", "restart")
		return
	}
	go startCron(userContext)
}

// startCron runs in the background, the last job can be deleted while the container is still being made
func startCron(userContext string) {
	ctx := context.Background()
	cronStartStop(ctx, userContext, "cron", "activate", "")
	if !cronFileHasJobs(userContext) {
		stopIdleCron(ctx, userContext)
	}
}

func handleSaveCronjob(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	baseDir, baseErr := filepath.Abs("/home/" + userContext)
	path := cronFilePath(userContext)
	resolvedPath, resolveErr := filepath.Abs(path)
	if baseErr != nil || resolveErr != nil || !strings.HasPrefix(resolvedPath, baseDir) {
		web.FlashRedirect(a, w, r, "error", "Invalid cron file path", "/cronjobs/editor")
		return
	}

	_ = r.ParseForm()
	crontabContent := web.FormText(r, "crontab_content")
	schedule := r.Form.Get("schedule")
	command := r.Form.Get("command")
	container := r.Form.Get("container")
	comment := r.Form.Get("comment")
	if crontabContent == "" {
		schedule, command, container, comment = strings.TrimSpace(schedule), strings.TrimSpace(command), strings.TrimSpace(container), strings.TrimSpace(comment)
	}
	autoComment := comment == ""
	if autoComment {
		comment = container
	}

	if crontabContent == "" {
		if schedule == "" || command == "" || container == "" {
			web.FlashRedirect(a, w, r, "error", "Missing one or more required fields (schedule, command, container).", "/cronjobs/new")
			return
		}
		if msg := checkCronJobFields(schedule, command, container, comment); msg != "" {
			web.FlashRedirect(a, w, r, "error", msg, "/cronjobs/new")
			return
		}
		if _, parseErr := nextCronRuns(schedule, time.Now(), 1, time.UTC); parseErr != nil {
			web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "Invalid schedule: %(error)s", "error", parseErr.Error()), "/cronjobs/new")
			return
		}
		if containsAnyPattern(command, forbiddenPatterns) {
			web.FlashRedirect(a, w, r, "error", "image= or network= are not allowed in the command.", "/cronjobs/new")
			return
		}
		if containsAnyPattern(command, execPatterns) {
			web.FlashRedirect(a, w, r, "error", "job-run, job-local, and job-service-run are not allowed in the command.", "/cronjobs/new")
			return
		}

		var existing []CronJob
		if existingContent, readErr := tenantfs.ReadFile(resolvedPath); readErr == nil {
			existing = ParseCronFile(string(existingContent))
		}
		if msg := newJobProblem(container, comment, autoComment, cronContainers(ctx, userContext), existing); msg != "" {
			web.FlashRedirect(a, w, r, "error", web.Tr(a, r, msg, "name", comment, "container", container), "/cronjobs/new")
			return
		}

		truncatedComment := comment
		if len(truncatedComment) > 30 {
			truncatedComment = truncatedComment[:30]
		}
		truncatedComment = strings.ReplaceAll(truncatedComment, `"`, `\"`)

		if autoComment {
			truncatedComment = uniqueCronComment(existing, truncatedComment)
		}

		cronJobBlock := "[job-exec \"" + truncatedComment + "\"]\n" +
			"schedule = " + schedule + "\n" +
			"container = " + container + "\n" +
			"command = " + command
		if r.Form.Get("no_overlap") != "" {
			cronJobBlock += "\nno-overlap"
		}

		if writeErr := writeCronFile(userContext, cronJobBlock, false); writeErr != nil {
			web.FlashRedirect(a, w, r, "error", "Error saving cron job. Please try again.", "/cronjobs/new")
			return
		}
		ipAddress := reqip.ClientIP(r)
		_ = logger.RecordUserAction(a.Config, currentUsername, "added a new cron job", ipAddress)
		restartOrActivateCron(ctx, userContext)

		web.FlashRedirect(a, w, r, "success", "Cron job created and saved successfully!", "/cronjobs?created="+url.QueryEscape(truncatedComment))
		return
	}

	if containsAnyPattern(crontabContent, forbiddenPatterns) {
		web.FlashRedirect(a, w, r, "error", "image= or network= are not allowed in the crons file.", "/cronjobs/editor")
		return
	}
	if containsAnyPattern(crontabContent, execPatterns) {
		web.FlashRedirect(a, w, r, "error", "job-run, job-local, and job-service-run are not allowed in the crons file.", "/cronjobs/editor")
		return
	}
	if errMsg := ValidateCronFileFormat(crontabContent); errMsg != "" {
		web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "Invalid crons file format: %(error)s", "error", errMsg), "/cronjobs/editor")
		return
	}
	if msg := checkCronContainersAllowed(crontabContent, cronContainers(ctx, userContext)); msg != "" {
		web.FlashRedirect(a, w, r, "error", msg, "/cronjobs/editor")
		return
	}

	if writeErr := writeCronFile(userContext, crontabContent, true); writeErr != nil {
		web.FlashRedirect(a, w, r, "error", "Error saving cron job. Please try again.", "/cronjobs/editor")
		return
	}
	ipAddress := reqip.ClientIP(r)
	_ = logger.RecordUserAction(a.Config, currentUsername, "edited cron file", ipAddress)

	if hasCronJobs(strings.Split(crontabContent, "\n")) {
		restartOrActivateCron(ctx, userContext)
	} else {
		stopIdleCron(ctx, userContext)
	}

	web.FlashRedirect(a, w, r, "success", "Crons file saved successfully!", "/cronjobs/editor")
}

func handleEditCronjob(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	_ = r.ParseForm()
	schedule := r.Form.Get("schedule")
	command := r.Form.Get("command")
	container := r.Form.Get("container")
	comment := r.Form.Get("comment")

	originalSchedule := r.Form.Get("original_schedule")
	originalCommand := r.Form.Get("original_command")
	originalContainer := r.Form.Get("original_container")
	originalComment := r.Form.Get("original_comment")

	if schedule == "" || command == "" || container == "" {
		web.FlashRedirect(a, w, r, "error", "Missing one or more required fields.", "/cronjobs")
		return
	}
	if originalSchedule == "" || originalCommand == "" || originalContainer == "" || originalComment == "" {
		web.FlashRedirect(a, w, r, "error", "Missing original cron job fields.", "/cronjobs")
		return
	}
	if msg := checkCronJobFields(schedule, command, container, comment); msg != "" {
		web.FlashRedirect(a, w, r, "error", msg, "/cronjobs")
		return
	}
	if !containerAllowed(ctx, userContext, container) {
		web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "Container %(container)s isn't one of your containers.", "container", container), "/cronjobs")
		return
	}

	baseDir, baseErr := filepath.Abs("/home/" + userContext)
	resolvedPath, resolveErr := filepath.Abs(cronFilePath(userContext))
	if baseErr != nil || resolveErr != nil || !strings.HasPrefix(resolvedPath, baseDir) {
		web.FlashRedirect(a, w, r, "error", "Invalid cron file path.", "/cronjobs")
		return
	}

	content, readErr := tenantfs.ReadFile(resolvedPath)
	if readErr != nil {
		web.FlashRedirect(a, w, r, "error", "Error saving cron job. Please try again.", "/cronjobs")
		return
	}

	updatedComment := comment
	if updatedComment == "" {
		updatedComment = originalComment
	}
	// a disabled job stays disabled after an edit
	newContent, updated := rewriteCronJob(string(content), func(j *CronJob) (bool, bool) {
		if !sameCronJob(*j, originalComment, originalSchedule, originalContainer, originalCommand) {
			return false, true
		}
		*j = CronJob{Comment: updatedComment, Schedule: normalizeSchedule(schedule), Container: container, Command: command, NoOverlap: r.Form.Get("no_overlap") != "", Disabled: j.Disabled}
		return true, true
	})

	if !updated {
		web.FlashRedirect(a, w, r, "error", "Cron job not found.", "/cronjobs")
		return
	}
	if msg := CheckCronsPolicy(newContent); msg != "" {
		web.FlashRedirect(a, w, r, "error", msg, "/cronjobs")
		return
	}

	if writeErr := saveCrons(userContext, newContent); writeErr != nil {
		web.FlashRedirect(a, w, r, "error", "Error saving cron job. Please try again.", "/cronjobs")
		return
	}

	ipAddress := reqip.ClientIP(r)
	_ = logger.RecordUserAction(a.Config, currentUsername, "edited cron job", ipAddress)
	restartOrActivateCron(ctx, userContext)

	web.FlashRedirect(a, w, r, "success", "Cron job was successfully edited.", "/cronjobs")
}

func handleDeleteCronjob(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	_ = r.ParseForm()
	command := r.Form.Get("command")
	schedule := r.Form.Get("schedule")
	container := r.Form.Get("container")
	comment := r.Form.Get("comment")

	if schedule == "" || command == "" || container == "" || comment == "" {
		web.FlashRedirect(a, w, r, "error", "Missing one or more required fields (schedule, command, container).", "/cronjobs")
		return
	}

	path := cronFilePath(userContext)
	content, readErr := tenantfs.ReadFile(path)
	if readErr != nil {
		web.FlashRedirect(a, w, r, "error", "Error deleting cron job.", "/cronjobs")
		return
	}
	newContent, _ := rewriteCronJob(string(content), func(j *CronJob) (bool, bool) {
		return sameCronJob(*j, comment, schedule, container, command), false
	})
	newLines := strings.Split(newContent, "\n")

	if writeErr := saveCrons(userContext, newContent); writeErr != nil {
		web.FlashRedirect(a, w, r, "error", "Error deleting cron job.", "/cronjobs")
		return
	}

	ipAddress := reqip.ClientIP(r)
	_ = logger.RecordUserAction(a.Config, currentUsername, "deleted a cron job", ipAddress)

	if hasCronJobs(newLines) {
		restartOrActivateCron(ctx, userContext)
	} else {
		stopIdleCron(ctx, userContext)
	}

	web.FlashRedirect(a, w, r, "success", "Cron job was successfully deleted.", "/cronjobs")
}
