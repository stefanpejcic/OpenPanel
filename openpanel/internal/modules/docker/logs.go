package docker

import (
	"context"
	"errors"
	"net/http"
	"os/exec"
	"strconv"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
)

// FetchContainerLog runs `podman logs` for the given service, cached 60s, and returns (body, httpStatus).
func FetchContainerLog(ctx context.Context, a *appctx.App, userContext, serviceName string, tail int) (string, int) {
	type result struct {
		Body   string
		Status int
	}
	key := "_fetch_container_log:" + userContext + ":" + serviceName + ":" + strconv.Itoa(tail)
	var failed result
	r, err := cache.Memoize(ctx, a.Cache, key, 60*time.Second, func() (result, error) {
		body, status := readRecentLogs(tail, func(since time.Duration) (string, int) {
			args := []string{"logs"}
			if since > 0 {
				args = append(args, "--since", strconv.FormatInt(int64(since.Seconds()), 10)+"s")
			}
			return runPodmanLogs(ctx, userContext, append(args, "--tail", strconv.Itoa(tail), serviceName)...)
		})
		if status != http.StatusOK {
			// returning an error keeps a failed read out of the cache, it used to stick for a minute
			failed = result{Body: body, Status: status}
			return result{}, errLogFetch
		}
		return result{Body: body, Status: status}, nil
	})
	if err != nil {
		return failed.Body, failed.Status
	}
	return r.Body, r.Status
}

// logWindows are tried in order, podman reads a container's whole journal even for the last lines and a busy one takes over 10 seconds
var logWindows = []time.Duration{time.Hour, 6 * time.Hour, 0}

// readRecentLogs widens the window until there are tail lines, 0 is the whole log
func readRecentLogs(tail int, read func(since time.Duration) (string, int)) (string, int) {
	partial := ""
	for _, since := range logWindows {
		if since > 0 && tail <= 0 {
			continue
		}
		body, status := read(since)
		if status != http.StatusOK {
			// the newest lines are better than an error when only the longer read fails
			if partial != "" {
				return partial, http.StatusOK
			}
			return body, status
		}
		if since == 0 || strings.Count(body, "\n") >= tail {
			return body, status
		}
		partial = body
	}
	return partial, http.StatusOK
}

var errLogFetch = errors.New("podman logs failed")

// FetchContainerLogSince is uncached and skips lines older than since, podman keeps logs from before a restart
func FetchContainerLogSince(ctx context.Context, userContext, serviceName string, tail int, since time.Duration) (string, int) {
	return runPodmanLogs(ctx, userContext, "logs", "--since", strconv.FormatInt(int64(since.Seconds()), 10)+"s", "--tail", strconv.Itoa(tail), serviceName)
}

func runPodmanLogs(ctx context.Context, userContext string, args ...string) (string, int) {
	argv := podmanmanager.PodmanArgv(userContext, args...)
	cmdCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	out, err := podmanmanager.Command(cmdCtx, userContext, argv).CombinedOutput()
	if err != nil {
		if _, ok := err.(*exec.ExitError); ok {
			// an unknown service is the caller's mistake, not a server error
			if strings.Contains(string(out), "no such container") {
				return "Error: " + string(out), http.StatusNotFound
			}
			return "Error: " + string(out), http.StatusInternalServerError
		}
		return "Unhandled error: " + err.Error(), http.StatusInternalServerError
	}
	return string(out), http.StatusOK
}

func handleContainerLogs(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	containerName := r.PathValue("container_name")
	if containerName != "" && !podmanmanager.ValidName(containerName) {
		http.Error(w, "invalid service name", http.StatusBadRequest)
		return
	}

	userID, _ := auth.UserID(r)
	injected, err := a.InjectData(ctx, userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	userContext, _ := injected["context"].(string)

	if containerName != "" {
		lines := 100
		if v := r.URL.Query().Get("lines"); v != "" {
			if n, err := strconv.Atoi(v); err == nil {
				lines = n
			}
		}
		body, status := FetchContainerLog(ctx, a, userContext, containerName, lines)
		w.Header().Set("Content-Type", "text/plain")
		w.WriteHeader(status)
		_, _ = w.Write([]byte(body))
		return
	}

	var serviceNames []string
	composeData, err := podmanmanager.LoadComposeConfig(ctx, userContext)
	if err == nil {
		if services, ok := composeData["services"].(map[string]any); ok {
			for name := range services {
				serviceNames = append(serviceNames, name)
			}
		}
	}

	if r.URL.Query().Get("output") == "json" {
		writeJSON(w, serviceNames)
		return
	}

	renderLogsPage(a, w, r, serviceNames)
}
