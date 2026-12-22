package docker

import (
	"context"
	"fmt"
	"strings"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

// ComposeContainer is a small start/stop/status/restart helper other modules use directly on the shared services (redis, memcached, mysql, postgres, phpmyadmin, valkey) rather than through the docker-compose.yml edit/save flow the rest of this package uses, exported here since internal/app can't import this package - "restart" is fire-and-forget, so this reports whether it launched, not whether it finished.
func ComposeContainer(ctx context.Context, userContext, name, action string) bool {
	switch action {
	case "stop":
		return StartOrStopContainer(ctx, userContext, name, "deactivate", "").Success
	case "start", "restart":
		if action == "start" && alreadyRunning(ctx, userContext, name) {
			return true
		}
		var sub []string
		switch action {
		case "start":
			// --no-deps: without it compose also ran up for the dependencies and recreated any whose config had changed,
			// a php ini save restarted MariaDB in the middle of another site's backup dump (exit 137)
			sub = []string{"up", "-d", "--no-deps"}
		case "restart":
			sub = []string{"restart"}
		}
		argv := podmanmanager.PodmanComposeArgv(append([]string{"-f", homePath(userContext, "docker-compose.yml")}, append(sub, name)...)...)

		if action == "restart" {
			// fire-and-forget: use context.Background() rather than ctx, since the request context is canceled as soon as the HTTP response is written and would otherwise kill the process mid-restart
			cmd := podmanmanager.Command(context.Background(), userContext, argv)
			if err := cmd.Start(); err != nil {
				return false
			}
			go func() {
				_ = cmd.Wait() // reap, avoid a zombie process
				syncVarnish(context.Background(), userContext, name)
			}()
			return true
		}

		cmd := podmanmanager.Command(ctx, userContext, argv)
		if cmd.Run() != nil {
			return false
		}
		syncVarnish(ctx, userContext, name)
		return true
	case "status":
		return IsServiceRunning(ctx, userContext, name)
	default:
		return false
	}
}

// StartComposeServiceIfNotRunning resolves the "sql"/"ws" meta-names to the actual configured MySQL/webserver service (also syncing the MySQL root password into my.cnf when starting "sql"), then activates it via StartOrStopContainer - but only when it isn't already running. `podman-compose up -d` on an already-running container isn't always a no-op, and needlessly recreating a live database container drops its unix socket for a few seconds, breaking any query issued in that window - see the "postgres socket not found" class of bug this guards against.
func StartComposeServiceIfNotRunning(ctx context.Context, userContext, serviceName string) {
	switch serviceName {
	case "sql":
		serviceName, _ = GetEnvValue(userContext, "MYSQL_TYPE")
		rootPass, _ := GetEnvValue(userContext, "MYSQL_ROOT_PASSWORD")
		_ = syncMyCnfPassword(homePath(userContext, "my.cnf"), rootPass)
	case "ws":
		serviceName, _ = GetEnvValue(userContext, "WEB_SERVER")
	}
	st := GetContainerStatus(ctx, userContext, serviceName)
	if st.State == "running" && st.Health != "starting" {
		return
	}
	if st.State != "running" {
		StartOrStopContainer(ctx, userContext, serviceName, "activate", "")
	}
	waitUntilReady(ctx, userContext, serviceName, serviceReadyTimeout)
}

// serviceReadyTimeout bounds how long a caller waits for a just-started service, a cold mariadb/postgres needs ~20-40s
var serviceReadyTimeout = 90 * time.Second

// waitUntilReady waits for the healthcheck, right after start mariadb says Access denied and postgres has no socket, no healthcheck means running is enough
func waitUntilReady(ctx context.Context, userContext, serviceName string, timeout time.Duration) {
	deadline := time.Now().Add(timeout)
	for {
		st := GetContainerStatus(ctx, userContext, serviceName)
		if st.State == "running" && (st.Health == "healthy" || st.Health == "none") {
			return
		}
		if time.Now().After(deadline) || ctx.Err() != nil {
			return
		}
		if st.State == "running" && st.Health == "starting" {
			// the templates check every 120s, the first check right after start fails, so run it now instead of waiting 2 minutes
			runHealthcheck(ctx, userContext, serviceName)
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(2 * time.Second):
		}
	}
}

// runHealthcheck runs a container's healthcheck once, podman keeps the result as its health status; swapped in tests
var runHealthcheck = func(ctx context.Context, userContext, container string) {
	cctx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	_ = podmanmanager.Command(cctx, userContext, podmanmanager.PodmanArgv(userContext, "healthcheck", "run", container)).Run()
}

// syncMyCnfPassword sets the password= lines in my.cnf, done in Go because the value comes from the account's .env and must never be read as a sed script
func syncMyCnfPassword(path, password string) error {
	if strings.ContainsAny(password, "\r\n") {
		return fmt.Errorf("invalid password")
	}
	content, err := tenantfs.ReadFile(path)
	if err != nil {
		return err
	}
	lines := strings.Split(string(content), "\n")
	changed := false
	for i, line := range lines {
		if strings.HasPrefix(line, "password=") && line != "password="+password {
			lines[i] = "password=" + password
			changed = true
		}
	}
	if !changed {
		return nil
	}
	return tenantfs.WriteFile(path, []byte(strings.Join(lines, "\n")), 0o600)
}
