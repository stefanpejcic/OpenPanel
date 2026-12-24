package docker

import (
	"context"
	"errors"
	"testing"
)

func TestServiceUpRemovesACrashLoopingContainer(t *testing.T) {
	up, remove := composeUp, removeContainer
	t.Cleanup(func() { composeUp, removeContainer = up, remove })

	run := func(recreate bool, message string, failures int) (ups, removes int, err error) {
		composeUp = func(context.Context, string, string, []string) ([]byte, error) {
			if ups++; ups <= failures {
				return []byte(message), errors.New("exit status 125")
			}
			return nil, nil
		}
		removeContainer = func(context.Context, string, string) { removes++ }
		_, err = ServiceUp(context.Background(), "nobody", "shop", recreate, false)
		return ups, removes, err
	}
	inUse := `Error: creating container storage: the container name "shop" is already in use by 8c29ad38`

	if ups, removes, err := run(true, inUse, 1); ups != 2 || removes != 1 || err != nil {
		t.Errorf("one collision: %d ups, %d removes, %v", ups, removes, err)
	}
	if ups, removes, err := run(true, inUse, 9); ups != 3 || removes != 2 || err == nil {
		t.Errorf("it keeps failing: %d ups, %d removes, %v", ups, removes, err)
	}
	if ups, removes, err := run(true, "no such image", 9); ups != 1 || removes != 0 || err == nil {
		t.Errorf("another error: %d ups, %d removes, %v", ups, removes, err)
	}
	// a plain start must never remove a container
	if _, removes, _ := run(false, inUse, 9); removes != 0 {
		t.Errorf("a start removed the container %d times", removes)
	}
}

// a page closed halfway must not leave the app without a container
func TestServiceUpOutlivesRequest(t *testing.T) {
	up := composeUp
	t.Cleanup(func() { composeUp = up })
	var ctxErr error
	deadline := false
	composeUp = func(ctx context.Context, _, _ string, _ []string) ([]byte, error) {
		ctxErr = ctx.Err()
		_, deadline = ctx.Deadline()
		return nil, nil
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := ServiceUp(ctx, "nobody", "shop", true, false); err != nil || ctxErr != nil || !deadline {
		t.Errorf("err %v, context %v, deadline %v", err, ctxErr, deadline)
	}
}
