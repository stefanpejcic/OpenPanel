package docker

import (
	"context"
	"errors"
	"strings"
	"testing"
)

// A canceled request (client gone halfway) must not stop the restart halfway
func TestRestartContainerOutlivesRequest(t *testing.T) {
	var calls []string
	var ctxErrs []error
	orig := composeUp
	composeUp = func(ctx context.Context, userContext, dir string, argv []string) ([]byte, error) {
		calls = append(calls, strings.Join(argv, " "))
		ctxErrs = append(ctxErrs, ctx.Err())
		if _, ok := ctx.Deadline(); !ok {
			t.Error("restart commands should have a deadline")
		}
		return nil, nil
	}
	t.Cleanup(func() { composeUp = orig })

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

// Restart on the Containers page hits the same name collision as an app's restart
func TestRestartContainerRemovesACrashLoopingContainer(t *testing.T) {
	up, remove := composeUp, removeContainer
	t.Cleanup(func() { composeUp, removeContainer = up, remove })
	var ups, removes int
	composeUp = func(context.Context, string, string, []string) ([]byte, error) {
		if ups++; ups == 1 {
			return []byte(`the container name "shop" is already in use by 8c29ad38`), errors.New("exit status 125")
		}
		return nil, nil
	}
	removeContainer = func(context.Context, string, string) { removes++ }
	if res := RestartContainer(context.Background(), ".."+t.TempDir(), "shop"); !res.Success || ups != 2 || removes != 1 {
		t.Errorf("%d ups, %d removes, %+v", ups, removes, res)
	}
}

func TestRecreateContainerWaitsForThePort(t *testing.T) {
	up, start, wait := composeUp, startContainer, portRetryWait
	t.Cleanup(func() { composeUp, startContainer, portRetryWait = up, start, wait })
	portRetryWait = 0
	busy := []byte("listen tcp 127.0.0.1:3000: bind: address already in use")
	composeUp = func(context.Context, string, string, []string) ([]byte, error) {
		return busy, errors.New("exit status 126")
	}
	starts := 0
	startContainer = func(context.Context, string, string) ([]byte, error) {
		if starts++; starts < 3 {
			return busy, errors.New("exit status 126")
		}
		return nil, nil
	}
	if _, err := recreateContainer(context.Background(), "nobody", "shop", "", nil); err != nil || starts != 3 {
		t.Errorf("%d starts, %v", starts, err)
	}
}
