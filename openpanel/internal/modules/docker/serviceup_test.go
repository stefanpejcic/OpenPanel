package docker

import (
	"context"
	"errors"
	"os/exec"
	"strings"
	"testing"
)

const nameInUse = `Error: creating container storage: the container name "shop" is already in use by 8c29ad38`

// fakeCompose makes the first failures compose runs print message and fail, during runs at the start of each one
func fakeCompose(t *testing.T, message string, failures int, during func()) (ups, removes *int) {
	ups, removes = new(int), new(int)
	orig := restartCommand
	t.Cleanup(func() { restartCommand = orig })
	restartCommand = func(ctx context.Context, _ string, argv []string) *exec.Cmd {
		if argv[0] != "podman-compose" {
			if !strings.HasSuffix(strings.Join(argv, " "), "rm -f shop") {
				t.Errorf("unexpected command %v", argv)
			}
			*removes++
			return exec.CommandContext(ctx, "true")
		}
		if during != nil {
			during()
		}
		if *ups++; *ups <= failures {
			return exec.CommandContext(ctx, "sh", "-c", `echo "$1"; exit 125`, "sh", message)
		}
		return exec.CommandContext(ctx, "true")
	}
	return ups, removes
}

func TestRecreateRemovesACrashLoopingContainer(t *testing.T) {
	home := ".." + t.TempDir()
	recreate := map[string]func() bool{
		"ServiceUp": func() bool {
			_, err := ServiceUp(context.Background(), home, "shop", true, false)
			return err == nil
		},
		"RestartContainer": func() bool { return RestartContainer(context.Background(), home, "shop").Success },
	}
	for name, run := range recreate {
		for _, c := range []struct {
			what, message          string
			failures, ups, removes int
			ok                     bool
		}{
			{"one collision", nameInUse, 1, 2, 1, true},
			{"it keeps failing", nameInUse, 9, 3, 2, false},
			{"another error", "no such image", 9, 1, 0, false},
		} {
			ups, removes := fakeCompose(t, c.message, c.failures, nil)
			if ok := run(); ok != c.ok || *ups != c.ups || *removes != c.removes {
				t.Errorf("%s, %s: ok %v, %d ups, %d removes", name, c.what, ok, *ups, *removes)
			}
		}
	}
}

func TestStartNeverRemovesAContainer(t *testing.T) {
	ups, removes := fakeCompose(t, nameInUse, 9, nil)
	if _, err := ServiceUp(context.Background(), ".."+t.TempDir(), "shop", false, false); err == nil || *ups != 1 || *removes != 0 {
		t.Errorf("err %v, %d ups, %d removes", err, *ups, *removes)
	}
}

func TestServiceUpOutlivesRequest(t *testing.T) {
	ctx, leave := context.WithCancel(context.Background())
	// the client leaves while compose is between rm and create, the retry has to run too
	ups, removes := fakeCompose(t, nameInUse, 1, leave)
	if _, err := ServiceUp(ctx, ".."+t.TempDir(), "shop", true, false); err != nil || *ups != 2 || *removes != 1 {
		t.Errorf("left halfway: err %v, %d ups, %d removes", err, *ups, *removes)
	}

	// it already left, the running container isn't touched
	ups, _ = fakeCompose(t, "", 0, nil)
	if _, err := ServiceUp(ctx, ".."+t.TempDir(), "shop", true, false); !errors.Is(err, context.Canceled) || *ups != 0 {
		t.Errorf("left before: err %v, %d ups", err, *ups)
	}
}
