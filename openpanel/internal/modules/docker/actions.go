package docker

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os/exec"
	"regexp"
	"strconv"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// getCPUAndRAMForPlanID looks up a hosting plan's CPU/RAM limits, cached 30s.
func getCPUAndRAMForPlanID(a *appctx.App, ctx context.Context, planID int) (int, int) {
	type limits struct{ CPU, RAM int }
	result, _ := cache.Memoize(ctx, a.Cache, fmt.Sprintf("get_cpu_and_ram_for_plan_id:%d", planID), 30*time.Second, func() (limits, error) {
		var cpu, ram sql.NullString
		row := a.DB.QueryRowContext(ctx, "SELECT cpu, ram FROM plans WHERE id = ?", planID)
		if err := row.Scan(&cpu, &ram); err != nil {
			return limits{}, nil //nolint:nilerr // a missing plan yields (0, 0), not an error
		}
		totalCPU := atoiDefault(cpu.String, 0)
		totalRAM := atoiDefault(strings.TrimRight(ram.String, "gG"), 0)
		return limits{CPU: totalCPU, RAM: totalRAM}, nil
	})
	return result.CPU, result.RAM
}

func atoiDefault(s string, def int) int {
	n, err := strconv.Atoi(strings.TrimSpace(s))
	if err != nil {
		return def
	}
	return n
}

// GetRunningContainers lists the names of currently running containers.
func GetRunningContainers(ctx context.Context, userContext string) ([]string, error) {
	return podmanmanager.ContainerNames(ctx, userContext, false)
}

// plain numbers only, these values go into .env as KEY="value" and straight to podman update
var (
	cpuLimitRE  = regexp.MustCompile(`^[0-9]{1,5}(\.[0-9]{1,3})?$`)
	ramLimitRE  = regexp.MustCompile(`^[0-9]{1,6}(\.[0-9]{1,3})?[gG]?$`)
	pidsLimitRE = regexp.MustCompile(`^[0-9]{1,9}$`)
)

// limitValueError says what's wrong with a cpu/ram/pids value, "" when it can be saved, a plan total of 0 means no cap
func limitValueError(action, value string, totalCPU, totalRAM int) string {
	switch action {
	case "cpu":
		if !cpuLimitRE.MatchString(value) {
			return "CPU limit must be 0 or a positive number of cores, like 1 or 0.5."
		}
		if v, _ := strconv.ParseFloat(value, 64); totalCPU > 0 && v > float64(totalCPU) {
			return fmt.Sprintf("CPU limit can't be more than the %d cores on your plan.", totalCPU)
		}
	case "ram":
		if !ramLimitRE.MatchString(value) {
			return "Memory limit must be 0 or a positive number of GB, like 1 or 1.5."
		}
		if v, _ := strconv.ParseFloat(strings.TrimRight(value, "gG"), 64); totalRAM > 0 && v > float64(totalRAM) {
			return fmt.Sprintf("Memory limit can't be more than the %d GB on your plan.", totalRAM)
		}
	case "pids":
		if !pidsLimitRE.MatchString(value) {
			return "PIDs limit must be 0 or a positive whole number."
		}
	default:
		return fmt.Sprintf("Unsupported action: %s.", action)
	}
	return ""
}

// updateContainerRAMOrCPU updates a container's RAM or CPU limit, both in its .env entry and live via `podman update`. action is "ram" or "cpu". Returns (message, success).
func updateContainerRAMOrCPU(a *appctx.App, ctx context.Context, userContext string, planID int, containerName, action, providedValue string) (string, bool) {
	action = strings.ToLower(action)
	if action != "ram" && action != "cpu" {
		return fmt.Sprintf("Unsupported action: %s. Use 'ram' or 'cpu'.", action), false
	}

	envVar := ServiceKeyPrefix(containerName) + "_" + strings.ToUpper(action)

	totalCPU, totalRAM := getCPUAndRAMForPlanID(a, ctx, planID)
	providedValue = strings.TrimSpace(providedValue)
	if msg := limitValueError(action, providedValue, totalCPU, totalRAM); msg != "" {
		return msg, false
	}

	var value string
	if providedValue == "0" {
		if action == "ram" {
			value = strconv.Itoa(totalRAM)
		} else {
			value = strconv.Itoa(totalCPU)
		}
	} else {
		value = providedValue
	}

	if action == "ram" && !strings.HasSuffix(strings.ToUpper(value), "G") {
		value += "G"
	}

	if err := setContainerEnvLimit(userContext, envVar, value); err != "" {
		return err, false
	}

	// `podman update` needs a live cgroup to write to and fails (crun exit 125) against a stopped/exited container - podman inspect succeeds on those too, so it can't tell live from stopped. Skip the live update rather than surfacing that as a failure: the .env value above is already what the next `podman-compose up` will use.
	if IsServiceRunning(ctx, userContext, containerName) {
		flags := []string{"--cpus", value}
		if action == "ram" {
			flags = []string{"--memory-swap", value, "--memory", value}
		}
		if err := podmanUpdate(ctx, userContext, containerName, flags...); err != nil {
			// a container that stopped or is restarting in between has no cgroup left to update, the .env value still applies on its next start
			if _, ok := err.(*exec.ExitError); ok && IsServiceRunning(ctx, userContext, containerName) {
				return "Docker command failed. Try again.", false
			} else if !ok {
				return "Unexpected error. Contact Administrator.", false
			}
		}
		if action == "ram" && sizedAtStart(ctx, userContext, containerName) {
			cmd := podmanmanager.Command(ctx, userContext, podmanmanager.PodmanArgv(userContext, "restart", "-t", "30", containerName))
			cmd.Dir = homePath(userContext)
			if err := cmd.Run(); err != nil {
				return fmt.Sprintf("The RAM limit is saved, but %s could not be restarted to use it. Restart it.", containerName), false
			}
		}
	}

	if providedValue == "0" || providedValue == "0G" {
		return fmt.Sprintf("%s limits for container %s removed and set to max available on the plan.", strings.ToUpper(action), containerName), true
	}
	return fmt.Sprintf("Max %s for container %s set to %s", strings.ToUpper(action), containerName, value), true
}

// updateContainerPIDs updates a container's PIDs (max process count) limit, both in its .env entry and live via `podman update`. Unlike RAM/CPU, PIDs has no plan-level cap to fall back to, so "0" means literally unlimited (podman's --pids-limit -1) rather than "reset to plan max". Returns (message, success).
func updateContainerPIDs(ctx context.Context, userContext, containerName, providedValue string) (string, bool) {
	envVar := ServiceKeyPrefix(containerName) + "_PIDS"
	providedValue = strings.TrimSpace(providedValue)
	if msg := limitValueError("pids", providedValue, 0, 0); msg != "" {
		return msg, false
	}

	if err := setContainerEnvLimit(userContext, envVar, providedValue); err != "" {
		return err, false
	}

	// see the identical comment in updateContainerRAMOrCPU: `podman update` fails against a stopped container, so this must check for running, not merely existing
	if IsServiceRunning(ctx, userContext, containerName) {
		podmanValue := providedValue
		if podmanValue == "0" {
			podmanValue = "-1"
		}
		if err := podmanUpdate(ctx, userContext, containerName, "--pids-limit", podmanValue); err != nil {
			if _, ok := err.(*exec.ExitError); ok {
				return "Docker command failed. Try again.", false
			}
			return "Unexpected error. Contact Administrator.", false
		}
	}

	if providedValue == "0" {
		return fmt.Sprintf("PIDs limit for container %s removed (unlimited).", containerName), true
	}
	return fmt.Sprintf("Max PIDs for container %s set to %s", containerName, providedValue), true
}

// sizedAtStart is true for services that size their cache from the container's RAM limit when they start (varnish, redis, mysql...), accounts created before that keep fixed sizes
func sizedAtStart(ctx context.Context, userContext, containerName string) bool {
	cmd := podmanmanager.Command(ctx, userContext, podmanmanager.PodmanArgv(userContext, "inspect", "--type", "container", "--format", "{{.Config.Entrypoint}} {{.Config.Cmd}}", containerName))
	cmd.Dir = homePath(userContext)
	out, err := cmd.Output()
	return err == nil && strings.Contains(string(out), "/sys/fs/cgroup/memory.max")
}

// podmanUpdate runs `podman update` with flags on containerName
func podmanUpdate(ctx context.Context, userContext, containerName string, flags ...string) error {
	run := func(extra ...string) ([]byte, error) {
		args := append(append(append([]string{"update"}, extra...), flags...), containerName)
		cmd := podmanmanager.Command(ctx, userContext, podmanmanager.PodmanArgv(userContext, args...))
		cmd.Dir = homePath(userContext)
		return cmd.CombinedOutput()
	}
	out, err := run()
	// podman 5.x rejects any update on a container with healthcheck disabled, --no-healthcheck keeps it disabled and works around that
	if err != nil && strings.Contains(string(out), "healthcheck-timeout must be at least") {
		_, err = run("--no-healthcheck")
	}
	return err
}

// setContainerEnvLimit rewrites envVar's value in the user's .env file, returning a non-empty error message on failure, "" on success
func setContainerEnvLimit(userContext, envVar, value string) string {
	// a quote or newline would end the value and let the rest become new .env lines
	if !ValidEnvValue(value) || !envKeyRE.MatchString(envVar) {
		return "Invalid limit value."
	}
	envPath := homePath(userContext, ".env")
	data, err := tenantfs.ReadFile(envPath)
	if err != nil {
		return fmt.Sprintf(".env file not found at %s", envPath)
	}
	lines := strings.Split(string(data), "\n")
	prefix := envVar + "="
	for i, line := range lines {
		if strings.HasPrefix(line, prefix) {
			lines[i] = envVar + `="` + value + `"`
		}
	}
	if err := tenantfs.WriteFile(envPath, []byte(strings.Join(lines, "\n")), 0o644); err != nil {
		return fmt.Sprintf("Failed to update .env: %s", err)
	}
	return ""
}

// restartCommand builds the recreate command, swapped in tests
var restartCommand = podmanmanager.Command

// restartTimeout bounds one restart now that a restart no longer stops when the request does
const restartTimeout = 5 * time.Minute

// RestartContainer recreates a single compose service, so it picks up the current .env and compose file, and leaves the ones it depends on running
func RestartContainer(ctx context.Context, userContext, containerName string) StartStopResult {
	// detached from the request: a client that leaves halfway would otherwise leave the service stopped
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), restartTimeout)
	defer cancel()
	upArgv, dir, ok := podmanmanager.BuildComposeUpDownCommand(userContext, containerName, "activate")
	if !ok {
		return StartStopResult{Success: false, Message: "Invalid service name."}
	}
	up := restartCommand(ctx, userContext, insertAfter(upArgv, "up", "--force-recreate"))
	up.Dir = dir
	// one compose run per account: two recreates of a service at once left its old container running with podman no longer
	// knowing it (the database kept its port and data files, the new one could never start)
	pullMissing(ctx, userContext, containerName, false)
	unlock := lockCompose(userContext)
	out, err := up.CombinedOutput()
	// the old container's port can stay taken for a few seconds after it's gone, the new one is then created but not
	// started ("address already in use"), so start it once the port is free
	for i := 0; i < 5 && err != nil && strings.Contains(string(out), "address already in use"); i++ {
		time.Sleep(2 * time.Second)
		out, err = podmanmanager.Command(ctx, userContext, podmanmanager.PodmanArgv(userContext, "start", containerName)).CombinedOutput()
	}
	unlock()
	if err != nil {
		log.Printf("DOCKER - restart of %s for %s failed: %v %s", containerName, userContext, err, lastLines(string(out), 3))
		return StartStopResult{Success: false, Message: "Command failed with error. Please try again."}
	}

	syncVarnish(ctx, userContext, containerName)
	return StartStopResult{Success: true, Message: fmt.Sprintf("Container '%s' restarted successfully.", containerName)}
}

// restartIfRunning recreates a running service so it picks up an edited compose file and .env, a stopped one gets them on its next start
func restartIfRunning(ctx context.Context, userContext, service string) (bool, StartStopResult) {
	running, err := GetRunningContainers(ctx, userContext)
	if err != nil || !containsString(running, service) {
		return false, StartStopResult{Success: true}
	}
	return true, RestartContainer(ctx, userContext, service)
}

func handleContainersStatus(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r)
	data, err := a.InjectData(r.Context(), userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	username, _ := data["current_username"].(string)
	if username == "" {
		writeJSONError(w, http.StatusUnauthorized, web.Tr(a, r, "User not authenticated"))
		return
	}

	running, err := GetRunningContainers(r.Context(), username)
	if err != nil {
		writeJSONError(w, http.StatusInternalServerError, web.Tr(a, r, "Could not retrieve container status"))
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"running_containers": running})
}

// handleManageContainer mirrors manage_container(). action is one of "start"/"stop"/"restart"/"cpu"/"ram", fixed by the caller - docker.go registers one literal route per action rather than a single "{action}/{container_name}" wildcard, which would create an unresolvable net/http.ServeMux ambiguity against other literal-prefixed /containers/* routes like /containers/image/.
func handleManageContainer(a *appctx.App, w http.ResponseWriter, r *http.Request, action string) {
	containerName := r.PathValue("container_name")
	if !podmanmanager.ValidName(containerName) {
		http.Error(w, "invalid service name", http.StatusBadRequest)
		return
	}
	ctx := r.Context()

	userID, _ := auth.UserID(r)
	injected, err := a.InjectData(ctx, userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	username, _ := injected["current_username"].(string)
	userContext, _ := injected["context"].(string)
	if username == "" {
		writeJSONError(w, http.StatusUnauthorized, web.Tr(a, r, "User not authenticated"))
		return
	}

	if action == "cpu" || action == "ram" {
		_ = r.ParseForm()
		value := r.Form.Get("value")
		planID, _ := injected["hosting_plan"].(int)
		message, success := updateContainerRAMOrCPU(a, ctx, userContext, planID, containerName, action, value)
		if success {
			_ = logger.RecordUserAction(a.Config, username, fmt.Sprintf("updated %s limit for %s to: %s", action, containerName, value), reqip.ClientIP(r))
		}
		web.FlashRedirect(a, w, r, successCategory(success), message, "/containers")
		return
	}

	if action == "pids" {
		_ = r.ParseForm()
		value := r.Form.Get("value")
		message, success := updateContainerPIDs(ctx, userContext, containerName, value)
		if success {
			_ = logger.RecordUserAction(a.Config, username, fmt.Sprintf("updated pids limit for %s to: %s", containerName, value), reqip.ClientIP(r))
		}
		web.FlashRedirect(a, w, r, successCategory(success), message, "/containers")
		return
	}

	var response StartStopResult
	pullRequested := false

	switch action {
	case "restart":
		response = ManageContainer(ctx, userContext, containerName, "restart", "")
	case "start":
		_ = r.ParseForm()
		if r.Form.Get("pull") == "true" {
			pullRequested = true
			response = ManageContainer(ctx, userContext, containerName, "activate", "pull")
		} else {
			response = ManageContainer(ctx, userContext, containerName, "activate", "")
		}
	case "stop":
		response = ManageContainer(ctx, userContext, containerName, "deactivate", "")
	}

	actionType := map[string]string{"start": "activate", "stop": "deactivate", "restart": "restart"}[action]

	if response.Success {
		var logMsg, flashMsg string
		switch {
		case pullRequested:
			logMsg = fmt.Sprintf("pulled image for %s and %sd", containerName, actionType)
			flashMsg = map[string]string{
				"activate":   web.Tr(a, r, "Image pulled and container %(container_name)s activated successfully.", "container_name", containerName),
				"deactivate": web.Tr(a, r, "Image pulled and container %(container_name)s deactivated successfully.", "container_name", containerName),
				"restart":    web.Tr(a, r, "Image pulled and container %(container_name)s restarted successfully.", "container_name", containerName),
			}[actionType]
		case action == "restart":
			logMsg = fmt.Sprintf("restarted %s", containerName)
			flashMsg = web.Tr(a, r, "Container %(container_name)s restarted successfully.", "container_name", containerName)
		default:
			logMsg = fmt.Sprintf("%sd %s", actionType, containerName)
			if actionType == "deactivate" {
				flashMsg = web.Tr(a, r, "Container %(container_name)s deactivated successfully.", "container_name", containerName)
			} else {
				flashMsg = web.Tr(a, r, "Container %(container_name)s activated successfully.", "container_name", containerName)
			}
		}
		_ = logger.RecordUserAction(a.Config, username, logMsg, reqip.ClientIP(r))
		web.FlashRedirect(a, w, r, "success", flashMsg, "/containers")
		return
	}

	msg := web.Tr(a, r, "Error occurred!")
	if response.Message != "" {
		msg = web.Tr(a, r, response.Message)
	}
	web.FlashRedirect(a, w, r, "error", msg, "/containers")
}

func successCategory(success bool) string {
	if success {
		return "success"
	}
	return "error"
}
