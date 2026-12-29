package docker

import (
	"context"
	"os/exec"
	"strings"
	"testing"
)

// A canceled request (client gone halfway) must not stop the restart halfway
func TestRestartContainerOutlivesRequest(t *testing.T) {
	var calls []string
	var ctxErrs []error
	orig := restartCommand
	restartCommand = func(ctx context.Context, userContext string, argv []string) *exec.Cmd {
		calls = append(calls, strings.Join(argv, " "))
		ctxErrs = append(ctxErrs, ctx.Err())
		if _, ok := ctx.Deadline(); !ok {
			t.Error("restart commands should have a deadline")
		}
		return exec.CommandContext(ctx, "true")
	}
	t.Cleanup(func() { restartCommand = orig })

	reqCtx, cancel := context.WithCancel(context.Background())
	cancel()
	// the commands run in /home/<context>, point that at a temp dir
	res := RestartContainer(reqCtx, ".."+t.TempDir(), "flaskapp")
	if !res.Success {
		t.Fatalf("restart failed: %+v", res)
	}
	// no down and no deps, restarting varnish must leave the webserver and php running
	if len(calls) != 1 || calls[0] != "podman-compose up --force-recreate -d --no-deps flaskapp" {
		t.Fatalf("unexpected commands: %v", calls)
	}
	for i, err := range ctxErrs {
		if err != nil {
			t.Errorf("command %d (%s) got a canceled context: %v", i, calls[i], err)
		}
	}
}
