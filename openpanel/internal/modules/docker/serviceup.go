package docker

import (
	"context"
	"errors"
	"log"
	"os/exec"
	"strings"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
)

// podman-compose 1.4.1 compares one hash of the whole compose file: `up <svc>` without --no-deps recreated every
// dependency whenever anything in the file had changed, and `down <svc>` stopped them all. An app that depends on
// mariadb took the account's database down on every stop and restart (another site's dump died with exit 137).

// ServiceUp starts the dependencies of service that aren't running, one by one, then runs `up -d --no-deps` for
// service alone, --force-recreate when recreate is set. The output is what compose printed for service.
func ServiceUp(ctx context.Context, userContext, service string, recreate, pull bool) ([]byte, error) {
	// detached from the request: a client that leaves between the remove and the create would leave the app without a container
	ctx = context.WithoutCancel(ctx)
	for _, dep := range serviceDeps(userContext, service) {
		if GetContainerStatus(ctx, userContext, dep).State != "running" {
			StartOrStopContainer(ctx, userContext, dep, "activate", "")
		}
	}
	argv, dir, ok := podmanmanager.BuildComposeUpDownCommand(userContext, service, "activate")
	if !ok {
		return nil, errors.New("invalid service name")
	}
	if !recreate && !pull && alreadyRunning(ctx, userContext, service) {
		return nil, nil
	}
	if recreate {
		argv = insertAfter(argv, "up", "--force-recreate")
	}
	pullMissing(ctx, userContext, service, pull)
	argv = podmanmanager.WithEnvFile(userContext, argv)
	unlock := lockCompose(userContext)
	if !recreate && !pull && alreadyRunning(ctx, userContext, service) {
		unlock()
		return nil, nil
	}
	// counted from here, waiting for the pull and the lock must not use up the time of the start itself
	ctx, cancel := context.WithTimeout(ctx, restartTimeout)
	defer cancel()
	var out []byte
	var err error
	if recreate {
		out, err = recreateContainer(ctx, userContext, service, dir, argv)
	} else {
		out, err = composeUp(ctx, userContext, dir, argv)
	}
	unlock()
	if err == nil {
		go hurryHealth(userContext, service)
	}
	return out, err
}

// recreateContainer runs an `up --force-recreate` and retries what podman gets wrong while it swaps the containers, call it with the account's compose lock held
func recreateContainer(ctx context.Context, userContext, service, dir string, argv []string) ([]byte, error) {
	out, err := composeUp(ctx, userContext, dir, argv)
	// a container that keeps crashing can be started again by its restart policy between compose's stop and rm, about one time in five
	for i := 0; i < 2 && err != nil && strings.Contains(string(out), "is already in use by"); i++ {
		removeContainer(ctx, userContext, service)
		out, err = composeUp(ctx, userContext, dir, argv)
	}
	// the old container's port can stay taken for a few seconds, the new one is then created but not started
	for i := 0; i < 5 && err != nil && strings.Contains(string(out), "address already in use"); i++ {
		time.Sleep(portRetryWait)
		out, err = startContainer(ctx, userContext, service)
	}
	return out, err
}

// portRetryWait is shorter in tests
var portRetryWait = 2 * time.Second

// composeUp, removeContainer and startContainer are swapped out in tests
var composeUp = func(ctx context.Context, userContext, dir string, argv []string) ([]byte, error) {
	cmd := exec.CommandContext(ctx, argv[0], argv[1:]...)
	cmd.Dir = dir
	cmd.Env = podmanmanager.PodmanEnv(userContext)
	return cmd.CombinedOutput()
}

var removeContainer = func(ctx context.Context, userContext, name string) {
	_ = podmanmanager.Command(ctx, userContext, podmanmanager.PodmanArgv(userContext, "rm", "-f", name)).Run()
}

var startContainer = func(ctx context.Context, userContext, name string) ([]byte, error) {
	return podmanmanager.Command(ctx, userContext, podmanmanager.PodmanArgv(userContext, "start", name)).CombinedOutput()
}

// ServiceDown stops and removes service's container and nothing else
func ServiceDown(ctx context.Context, userContext, service string) ([]byte, error) {
	res := StartOrStopContainer(ctx, userContext, service, "deactivate", "")
	if !res.Success {
		return []byte(res.Message), errors.New(res.Message)
	}
	return nil, nil
}

// serviceDeps lists the services service depends on in the account's compose file, the list or the map form
func serviceDeps(userContext, service string) []string {
	data, err := LoadCompose(userContext)
	if err != nil {
		return nil
	}
	svc, _ := servicesRaw(data)[service].(map[string]any)
	var deps []string
	switch d := svc["depends_on"].(type) {
	case []any:
		for _, v := range d {
			if s, ok := v.(string); ok && podmanmanager.ValidName(s) {
				deps = append(deps, s)
			}
		}
	case map[string]any:
		for k := range d {
			if podmanmanager.ValidName(k) {
				deps = append(deps, k)
			}
		}
	}
	return deps
}

// pullTimeout bounds a pull made before a start, the start itself still pulls whatever this one couldn't
const pullTimeout = 15 * time.Minute

// ComposeImage is the image a service of the account's compose file runs, empty when it can't be told
func ComposeImage(ctx context.Context, userContext, service string) string {
	cfg, err := podmanmanager.LoadComposeConfig(ctx, userContext)
	if err != nil {
		return ""
	}
	svc, _ := servicesRaw(cfg)[service].(map[string]any)
	image, _ := svc["image"].(string)
	if strings.ContainsAny(image, "${} ") || strings.HasPrefix(image, "-") {
		return ""
	}
	return image
}

// pullMissing pulls service's image before the account's compose lock is taken, always when force is set, otherwise
// only when it isn't there yet: compose pulled it with the lock held and every other start, stop and install of the
// account waited for the download (90s for elasticsearch, a Node.js install timed out behind it)
func pullMissing(ctx context.Context, userContext, service string, force bool) {
	image := ComposeImage(ctx, userContext, service)
	if image == "" {
		return
	}
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), pullTimeout)
	defer cancel()
	if !force && podmanmanager.Command(ctx, userContext, podmanmanager.PodmanArgv(userContext, "image", "exists", image)).Run() == nil {
		return
	}
	if out, err := podmanmanager.Command(ctx, userContext, podmanmanager.PodmanArgv(userContext, "pull", "-q", image)).CombinedOutput(); err != nil {
		log.Printf("DOCKER - pull of %s for %s/%s failed: %v %s", image, userContext, service, err, lastLines(string(out), 2))
	}
}

// alreadyRunning is true for a container that is up. A start leaves it alone: podman-compose 1.4.1 recreates a
// running service on `up` whenever anything in the compose file changed, so "make sure the database runs" restarted
// MariaDB in the middle of another site's backup dump (exit 137). Recreating is RestartContainer's job.
var alreadyRunning = func(ctx context.Context, userContext, service string) bool {
	return GetContainerStatus(ctx, userContext, service).State == "running"
}
