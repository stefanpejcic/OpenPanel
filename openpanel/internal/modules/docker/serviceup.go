package docker

import (
	"context"
	"errors"
	"os/exec"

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
	if recreate {
		argv = insertAfter(argv, "up", "--force-recreate")
	}
	if pull {
		argv = insertAfter(argv, "up", "--pull")
	}
	argv = podmanmanager.WithEnvFile(userContext, argv)
	cmd := exec.CommandContext(ctx, argv[0], argv[1:]...)
	cmd.Dir = dir
	cmd.Env = podmanmanager.PodmanEnv(userContext)
	unlock := lockCompose(userContext)
	out, err := cmd.CombinedOutput()
	unlock()
	if err == nil {
		go hurryHealth(userContext, service)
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
