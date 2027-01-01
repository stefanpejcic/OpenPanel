package docker

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"log"
	"os/exec"
	"strings"
	"sync"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

// ContainerStatus holds a container's (state, health) pair. State is one of: created, restarting, running, removing, paused, exited, dead, or "not_found" if inspect failed (container doesn't exist, socket unreachable, etc.)
type ContainerStatus struct {
	State   string
	Health  string
	Started time.Time
}

// GetContainerStatus inspects a container and returns its state and health.
func GetContainerStatus(ctx context.Context, userContext, serviceName string) ContainerStatus {
	in, err := podmanmanager.InspectContainer(ctx, userContext, serviceName)
	if err != nil || in.State.Status == "" {
		return ContainerStatus{State: "not_found", Health: "none"}
	}
	st := ContainerStatus{State: in.State.Status, Health: "none"}
	// a stopped container keeps its last health result, "healthy" there would send callers off to query a dead socket
	if st.State == "running" {
		st.Health = in.HealthStatus()
		if !in.State.StartedAt.IsZero() && in.State.StartedAt.Unix() > 0 {
			st.Started = time.Unix(in.State.StartedAt.Unix(), 0)
		}
		st.Health = settleHealth(st.Health, st.Started, time.Now())
	}
	return st
}

// bootGrace is how long after a start a failed healthcheck still means the service is starting
const bootGrace = 2 * time.Minute

// settleHealth turns "unhealthy" into "starting" right after a start. Podman gives up after 3 failed checks, and with hurryHealth
// that's 9 seconds: elasticsearch and opensearch need longer to open their port, they showed Unhealthy and nobody ran the
// check again until podman's own one a minute later
func settleHealth(health string, started, now time.Time) string {
	if health == "unhealthy" && !started.IsZero() && now.Sub(started) < bootGrace {
		return "starting"
	}
	return health
}

// IsServiceRunning reports whether a running container's name matches serviceName, same as `podman ps --filter name=`
func IsServiceRunning(ctx context.Context, userContext, serviceName string) bool {
	return len(podmanmanager.MatchNames(listRunning(ctx, userContext), serviceName)) > 0
}

func listRunning(ctx context.Context, userContext string) []string {
	names, _ := podmanmanager.ContainerNames(ctx, userContext, false)
	return names
}

// waitForServiceRunningAttempts/waitForServiceRunningInterval bound how long WaitForServiceRunning polls before giving up
const (
	waitForServiceRunningAttempts = 15
	waitForServiceRunningInterval = 2 * time.Second
)

// WaitForServiceRunning polls until the service runs or the time is up, an image pull or a slow entrypoint can take a few seconds
func WaitForServiceRunning(ctx context.Context, userContext, serviceName string) bool {
	if IsServiceRunning(ctx, userContext, serviceName) {
		return true
	}
	for attempt := 0; attempt < waitForServiceRunningAttempts; attempt++ {
		time.Sleep(waitForServiceRunningInterval)
		if IsServiceRunning(ctx, userContext, serviceName) {
			return true
		}
	}
	return false
}

// composeLocks runs one compose up or down per account at a time: several app installs of an account now run at once
// and podman-compose started twice in the same project at the same moment can trip over the shared network and dependencies
var composeLocks sync.Map

func lockCompose(userContext string) func() {
	m, _ := composeLocks.LoadOrStore(userContext, &sync.Mutex{})
	mu := m.(*sync.Mutex)
	mu.Lock()
	return mu.Unlock
}

// StartStopResult is the outcome of a start/stop/restart operation.
type StartStopResult struct {
	Success bool
	Message string
}

// StartOrStopContainer starts, stops, or restarts a compose service. flag may be "" (wait for completion), "detached" (fire-and-forget), or "pull" (only meaningful with action="activate": adds --pull).
func StartOrStopContainer(ctx context.Context, userContext, containerName, action, flag string) StartStopResult {
	argv, dir, ok := podmanmanager.BuildComposeUpDownCommand(userContext, containerName, action)
	if !ok {
		return StartStopResult{Success: false, Message: fmt.Sprintf("Invalid action: %s", action)}
	}
	if action == "activate" && flag != "pull" && alreadyRunning(ctx, userContext, containerName) {
		return StartStopResult{Success: true, Message: fmt.Sprintf("Container '%s' is already running.", containerName)}
	}
	// the image is pulled before the lock, an explicit pull too

	if flag == "detached" {
		// not CommandContext, the request ends before compose up does and would kill it
		argv = podmanmanager.WithEnvFile(userContext, argv)
		cmd := exec.Command(argv[0], argv[1:]...)
		cmd.Dir = dir
		cmd.Env = podmanmanager.PodmanEnv(userContext)
		go func() {
			if action == "activate" {
				pullMissing(context.Background(), userContext, containerName, flag == "pull")
			}
			unlock := lockCompose(userContext)
			defer unlock()
			// another start may have run while this one waited for the lock, its container is new and must stay
			if action == "activate" && flag != "pull" && alreadyRunning(context.Background(), userContext, containerName) {
				return
			}
			var stderr bytes.Buffer
			cmd.Stderr = &stderr
			err := cmd.Run()
			if err != nil && action == "activate" && strings.Contains(stderr.String(), "KeyError") {
				_ = removeStopped(context.Background(), userContext, containerName)
				again := exec.Command(argv[0], argv[1:]...)
				again.Dir, again.Env = dir, cmd.Env
				err = again.Run()
			}
			if err != nil {
				log.Printf("DOCKER - %s of %s for %s failed: %v", action, containerName, userContext, err)
			}
			if action == "activate" {
				fixSearchEngineOwnership(context.Background(), userContext, containerName)
				syncVarnish(context.Background(), userContext, containerName)
				hurryHealth(userContext, containerName)
			}
		}()
		return StartStopResult{Success: true, Message: fmt.Sprintf("Container '%s' %s in background.", containerName, action)}
	}

	argv = podmanmanager.WithEnvFile(userContext, argv)
	cmd := exec.CommandContext(ctx, argv[0], argv[1:]...)
	cmd.Dir = dir
	cmd.Env = podmanmanager.PodmanEnv(userContext)

	var stdout, stderr bytes.Buffer
	cmd.Stdout = &stdout
	cmd.Stderr = &stderr
	if action == "activate" {
		pullMissing(ctx, userContext, containerName, flag == "pull")
	}
	unlock := lockCompose(userContext)
	// two requests that found it stopped both queued here: the second up recreated the container the first had just
	// started (the compose file changed in between), so look again once the lock is ours
	if action == "activate" && flag != "pull" && alreadyRunning(ctx, userContext, containerName) {
		unlock()
		return StartStopResult{Success: true, Message: fmt.Sprintf("Container '%s' is already running.", containerName)}
	}
	err := cmd.Run()
	// a container that was just stopped can hold its port for a few seconds more (its rootlessport is still exiting),
	// a start right after a stop failed with "address already in use"
	for i := 0; i < 5 && err != nil && action == "activate"; i++ {
		switch {
		case strings.Contains(stderr.String(), "address already in use"):
			time.Sleep(2 * time.Second)
		case i == 0 && strings.Contains(stderr.String(), "KeyError"):
			// podman-compose 1.3.0 crashes on up of a stopped varnish, sentinel leaves one like that
			_ = removeStopped(ctx, userContext, containerName)
		default:
			i = 5
			continue
		}
		stdout.Reset()
		stderr.Reset()
		cmd = exec.CommandContext(ctx, argv[0], argv[1:]...)
		cmd.Dir = dir
		cmd.Env = podmanmanager.PodmanEnv(userContext)
		cmd.Stdout = &stdout
		cmd.Stderr = &stderr
		err = cmd.Run()
	}
	if action == "deactivate" && removeStopped(ctx, userContext, containerName) == nil {
		// compose can't stop a service that's no longer in the file, removing its container is enough
		err = nil
	}
	unlock()
	if err != nil {
		if _, ok := err.(*exec.ExitError); ok {
			if detail := strings.TrimSpace(stderr.String()); detail != "" {
				return StartStopResult{Success: false, Message: detail}
			}
			return StartStopResult{Success: false, Message: "Command failed with error. Please try again."}
		}
		return StartStopResult{Success: false, Message: "Unexpected error. Contact Administrator."}
	}

	if action == "activate" {
		fixSearchEngineOwnership(ctx, userContext, containerName)
		syncVarnish(ctx, userContext, containerName)
		go hurryHealth(userContext, containerName)
	}

	msg := stdout.String()
	if msg == "" {
		msg = fmt.Sprintf("Container '%s' %sd successfully.", containerName, action)
	}
	return StartStopResult{Success: true, Message: msg}
}

// searchEngineFix maps a search-engine service's container name to the ownership (in the container's own uid/gid namespace, matching its image's baked-in default user) its dedicated data/config/logs volumes need to end up under
var searchEngineFix = map[string]struct {
	uid, gid int
	volumes  []string
}{
	"elasticsearch": {1000, 0, []string{"es_data", "es_config", "es_logs"}},
	"opensearch":    {1000, 1000, []string{"opensearch_data", "opensearch_config", "opensearch_logs"}},
}

// idMapEntry is one [ContainerID, ContainerID+Size) -> HostID range from `podman info`'s Host.IDMappings.{UID,GID}Map - translates a tenant's user-namespace ids to real host ids
type idMapEntry struct {
	ContainerID int `json:"container_id"`
	HostID      int `json:"host_id"`
	Size        int `json:"size"`
}

// mapToHostID translates a container-namespace id to its real host id using entries from `podman info`'s IDMappings, or ok=false if id falls outside every mapped range
func mapToHostID(entries []idMapEntry, id int) (hostID int, ok bool) {
	for _, e := range entries {
		if id >= e.ContainerID && id < e.ContainerID+e.Size {
			return e.HostID + (id - e.ContainerID), true
		}
	}
	return 0, false
}

// fixSearchEngineOwnership chowns the elasticsearch/opensearch volumes from the host, the shared image store can't shift their uid per account and they crash-loop without it
func fixSearchEngineOwnership(ctx context.Context, userContext, containerName string) {
	fix, ok := searchEngineFix[containerName]
	if !ok {
		return
	}

	var idMappings struct {
		UIDMap []idMapEntry
		GIDMap []idMapEntry
	}
	infoArgv := podmanmanager.PodmanArgv(userContext, "info", "--format", "{{json .Host.IDMappings}}")
	infoOut, err := podmanmanager.Command(ctx, userContext, infoArgv).Output()
	if err != nil || json.Unmarshal(infoOut, &idMappings) != nil {
		return
	}
	hostUID, ok := mapToHostID(idMappings.UIDMap, fix.uid)
	if !ok {
		return
	}
	hostGID, ok := mapToHostID(idMappings.GIDMap, fix.gid)
	if !ok {
		return
	}
	for _, volume := range fix.volumes {
		volArgv := podmanmanager.PodmanArgv(userContext, "volume", "inspect", userContext+"_"+volume, "--format", "{{.Mountpoint}}")
		mountOut, mountErr := podmanmanager.Command(ctx, userContext, volArgv).Output()
		if mountErr != nil {
			continue
		}
		mountpoint := strings.TrimSpace(string(mountOut))
		if mountpoint == "" {
			continue
		}
		// the mountpoint comes from podman but everything under it is the account's
		_ = tenantfs.ChownR(mountpoint, hostUID, hostGID)
	}
}

func insertAfter(argv []string, after, insert string) []string {
	for i, a := range argv {
		if a == after {
			result := make([]string, 0, len(argv)+1)
			result = append(result, argv[:i+1]...)
			result = append(result, insert)
			result = append(result, argv[i+1:]...)
			return result
		}
	}
	return argv
}

// allowedVolumes is the set of data volumes deleteDockerVolume is allowed to remove
func allowedVolumes(userContext string) map[string]bool {
	return map[string]bool{
		userContext + "_mysql_data": true,
		userContext + "_pg_data":    true,
	}
}

// deleteDockerVolume only ever removes one of the two data volumes it itself owns, never an arbitrary name
func deleteDockerVolume(ctx context.Context, userContext, volumeName string) bool {
	if !allowedVolumes(userContext)[volumeName] {
		return false
	}
	argv := podmanmanager.PodmanArgv(userContext, "volume", "rm", volumeName)
	cmd := podmanmanager.Command(ctx, userContext, argv)
	return cmd.Run() == nil
}

// removeImage force-removes a container image by name, ignoring errors.
func removeImage(ctx context.Context, userContext, imageName string) {
	argv := podmanmanager.PodmanArgv(userContext, "rmi", "-f", imageName)
	cmd := podmanmanager.Command(ctx, userContext, argv)
	_ = cmd.Run()
}

// removeStopped removes just this container, one that others depend on can't be removed and stays stopped, swapped in tests
var removeStopped = func(ctx context.Context, userContext, containerName string) error {
	return podmanmanager.Command(ctx, userContext, podmanmanager.PodmanArgv(userContext, "rm", "-f", "--ignore", containerName)).Run()
}

// ForceRemoveContainer uses plain podman rm -f, podman-compose down would also remove the containers it depends on
func ForceRemoveContainer(ctx context.Context, userContext, containerName string) {
	argv := podmanmanager.PodmanArgv(userContext, "rm", "-f", containerName)
	_ = podmanmanager.Command(ctx, userContext, argv).Run()
}

// hurryHealth runs a just-started container's healthcheck every few seconds until it passes, for at most 2 minutes:
// the templates check every 5 minutes, so the services page would say Starting for 5 minutes after every start
func hurryHealth(userContext, containerName string) {
	ctx, cancel := context.WithTimeout(context.Background(), bootGrace)
	defer cancel()
	for ctx.Err() == nil {
		st := GetContainerStatus(ctx, userContext, containerName)
		if st.State != "running" || st.Health != "starting" {
			return
		}
		runHealthcheck(ctx, userContext, containerName)
		select {
		case <-ctx.Done():
		case <-time.After(3 * time.Second):
		}
	}
}
