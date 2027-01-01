package crons

import (
	"context"
	"slices"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
)

// cron without jobs exits at once and its restart policy starts it again, forever
func TestCronIsNotStartedWithoutJobs(t *testing.T) {
	s, r, st, c, f := cronStatus, cronRunning, cronStartStop, cronCompose, readCronFile
	t.Cleanup(func() { cronStatus, cronRunning, cronStartStop, cronCompose, readCronFile = s, r, st, c, f })

	own := OwnService
	t.Cleanup(func() { OwnService = own })
	OwnService = func(string) bool { return true }
	var did []string
	file, state := "", "running"
	readCronFile = func(string) ([]byte, error) { return []byte(file), nil }
	cronStatus = func(context.Context, string, string) docker.ContainerStatus {
		return docker.ContainerStatus{State: state}
	}
	cronRunning = func(context.Context, string, string) bool { return state == "running" }
	cronStartStop = func(_ context.Context, _, _, action, _ string) docker.StartStopResult {
		did = append(did, action)
		state = map[string]string{"activate": "running", "deactivate": "not_found"}[action]
		return docker.StartStopResult{Success: true}
	}
	cronCompose = func(_ context.Context, _, _, action string) bool {
		did = append(did, action)
		return true
	}
	check := func(what string, want ...string) {
		t.Helper()
		if !slices.Equal(did, want) {
			t.Errorf("%s: did %v, want %v", what, did, want)
		}
		did = nil
	}
	const job, off = "[job-exec \"a\"]\nschedule = @daily\n", "#[job-exec \"a\"]\n#schedule = @daily\n"

	file = job
	Reload(context.Background(), "u")
	check("a job, cron runs", "restart")

	file = ""
	Reload(context.Background(), "u")
	check("last job deleted", "deactivate")
	Reload(context.Background(), "u")
	check("nothing to stop")

	file, state = off, "restarting"
	Reload(context.Background(), "u")
	check("only a disabled job, cron keeps restarting", "deactivate")

	file, state = job, "not_found"
	startCron("u")
	check("first job", "activate")

	// the server runs the jobs, there's no container to touch
	OwnService = func(string) bool { return false }
	file = ""
	stopIdleCron(context.Background(), "u")
	file = job
	restartOrActivateCron(context.Background(), "u")
	check("no cron container")
	OwnService = func(string) bool { return true }

	// the job is deleted while cron starts
	file, state = "", "not_found"
	startCron("u")
	check("deleted while starting", "activate", "deactivate")
}
