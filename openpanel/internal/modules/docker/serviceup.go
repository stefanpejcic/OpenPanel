package docker

import (
	"context"
	"errors"
	"log"
	"slices"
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
	unlock := lockCompose(userContext)
	if !recreate && !pull && alreadyRunning(ctx, userContext, service) {
		unlock()
		return nil, nil
	}
	// the client left before anything was touched, what runs now stays
	if err := ctx.Err(); err != nil {
		unlock()
		return nil, err
	}
	// from here on it finishes without the client, one that leaves between compose's rm and create would leave no container
	upCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), restartTimeout)
	defer cancel()
	out, err := composeUp(upCtx, userContext, service, dir, argv)
	unlock()
	if err == nil {
		go hurryHealth(userContext, service)
	}
	return out, err
}

// composeUp runs argv, the account's `podman-compose up` for service. When it recreates a container that keeps crashing, the
// restart policy can start that one again between compose's stop and rm, so it's removed and compose runs again
func composeUp(ctx context.Context, userContext, service, dir string, argv []string) ([]byte, error) {
	run := func() ([]byte, error) {
		up := restartCommand(ctx, userContext, argv)
		up.Dir = dir
		return up.CombinedOutput()
	}
	out, err := run()
	for i := 0; i < 2 && err != nil && slices.Contains(argv, "--force-recreate") && strings.Contains(string(out), "is already in use by"); i++ {
		_ = restartCommand(ctx, userContext, podmanmanager.PodmanArgv(userContext, "rm", "-f", service)).Run()
		out, err = run()
	}
	return out, err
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
