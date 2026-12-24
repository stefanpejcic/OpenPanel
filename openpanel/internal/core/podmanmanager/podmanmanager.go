// Package podmanmanager builds the right `podman`/`podman-compose` argv and environment for a hosting account's own rootless podman socket, versus the root/default context's own podman. CLI only, no REST client yet.
package podmanmanager

import (
	"context"
	"fmt"
	"io"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"syscall"
	"time"

	"gopkg.in/yaml.v3"

	"gist.github.com/stefanpejcic/openpanel/internal/core/fsagent"
)

// isRootContext reports whether userContext means "talk to the local/root podman directly" instead of a per-user rootless one
func isRootContext(userContext string) bool {
	switch userContext {
	case "", "default", "root":
		return true
	default:
		return false
	}
}

// IsRootContext is isRootContext for callers that must refuse the root podman, like the web terminal
func IsRootContext(userContext string) bool {
	return isRootContext(userContext)
}

// GetUID returns the owning UID of /home/<context>, used to find that user's rootless podman socket
func GetUID(userContext string) (int, error) {
	info, err := os.Stat("/home/" + userContext)
	if err != nil {
		return 0, err
	}
	stat, ok := info.Sys().(*syscall.Stat_t)
	if !ok {
		return 0, fmt.Errorf("could not read UID for /home/%s", userContext)
	}
	return int(stat.Uid), nil
}

// PodmanUserSocket returns the unix:// URL for <context>'s rootless podman socket - the /hostfs prefix matters since this binary runs in a container with the host rootfs bind-mounted there
func PodmanUserSocket(userContext string) string {
	if fsagent.Enabled() && !isRootContext(userContext) {
		// the panel can't open /run/user/<uid>, its own proxy goes through the account's agent
		if p, err := fsagent.PodmanProxy(userContext); err == nil {
			return "unix://" + p
		}
		return "unix:///hostfs/run/user/nonexistent/podman/podman.sock"
	}
	uid, err := GetUID(userContext)
	if err != nil || uid == 0 {
		// never fall back to root's own socket
		return "unix:///hostfs/run/user/nonexistent/podman/podman.sock"
	}
	return fmt.Sprintf("unix:///hostfs/run/user/%d/podman/podman.sock", uid)
}

// PodmanEnv returns the process environment with CONTAINER_HOST set for per-user contexts and stripped for the local/root context
func PodmanEnv(userContext string) []string {
	env := os.Environ()
	filtered := make([]string, 0, len(env)+1)
	for _, kv := range env {
		if !strings.HasPrefix(kv, "CONTAINER_HOST=") {
			filtered = append(filtered, kv)
		}
	}
	if !isRootContext(userContext) {
		filtered = append(filtered, "CONTAINER_HOST="+PodmanUserSocket(userContext))
	}
	return filtered
}

// PodmanArgv returns argv for a `podman` CLI call against <context>'s instance - root/default hits the local socket directly, per-user goes through --remote + CONTAINER_HOST
func PodmanArgv(userContext string, args ...string) []string {
	if isRootContext(userContext) {
		return append([]string{"podman"}, args...)
	}
	return append([]string{"podman", "--remote"}, args...)
}

// PodmanComposeArgv never uses --remote, podman-compose puts it in the wrong place, CONTAINER_HOST does the job
func PodmanComposeArgv(args ...string) []string {
	return append([]string{"podman-compose"}, args...)
}

// WithEnvFile gives a podman-compose argv the account's .env as a copy the panel can read, anything else comes back as it was
func WithEnvFile(userContext string, argv []string) []string {
	logComposeChange(userContext, argv)
	if len(argv) == 0 || argv[0] != "podman-compose" || !fsagent.Enabled() || isRootContext(userContext) {
		return argv
	}
	env, err := envCopy(userContext)
	if err != nil {
		return argv
	}
	return append([]string{argv[0], "--env-file", env}, argv[1:]...)
}

// envCopy puts the account's .env, read through its agent, in the panel's own dir, podman-compose can't open the account's 640 file
func envCopy(userContext string) (string, error) {
	data, err := fsagent.For(userContext).ReadFile("/home/" + userContext + "/.env")
	// the panel rewrites .env in place, a read between its truncate and write is empty and compose would start without it
	for i := 0; i < 10 && err == nil && len(data) == 0; i++ {
		time.Sleep(20 * time.Millisecond)
		data, err = fsagent.For(userContext).ReadFile("/home/" + userContext + "/.env")
	}
	if err != nil {
		return "", err
	}
	if err := os.MkdirAll(fsagent.ProxyDir, 0o700); err != nil {
		return "", err
	}
	// backup.env is root's 600 file, the system agent reads it; the backup service's env_file is
	// ${BACKUP_ENV_FILE:-./backup.env}, so podman-compose here takes the copy and root's compose the file itself
	if p, ok := backupEnvCopy(userContext); ok {
		if len(data) > 0 && data[len(data)-1] != '\n' {
			data = append(data, '\n')
		}
		data = append(data, []byte("BACKUP_ENV_FILE="+p+"\n")...)
	}
	tmp, err := os.CreateTemp(fsagent.ProxyDir, userContext+".env-*")
	if err != nil {
		return "", err
	}
	_, werr := tmp.Write(data)
	if cerr := tmp.Close(); werr == nil {
		werr = cerr
	}
	dst := filepath.Join(fsagent.ProxyDir, userContext+".env")
	if werr == nil {
		werr = os.Rename(tmp.Name(), dst)
	}
	if werr != nil {
		os.Remove(tmp.Name())
		return "", werr
	}
	return dst, nil
}

// backupEnvCopy writes the account's backup.env to the panel's own dir, 600, false when there's none to copy
func backupEnvCopy(userContext string) (string, bool) {
	src := "/home/" + userContext + "/backup.env"
	c, _ := fsagent.ForSystemPath(src)
	if c == nil {
		return "", false
	}
	data, err := c.ReadFile(src)
	if err != nil {
		return "", false
	}
	tmp, err := os.CreateTemp(fsagent.ProxyDir, userContext+".backup.env-*")
	if err != nil {
		return "", false
	}
	_, werr := tmp.Write(data)
	if cerr := tmp.Close(); werr == nil {
		werr = cerr
	}
	dst := filepath.Join(fsagent.ProxyDir, userContext+".backup.env")
	if werr == nil {
		werr = os.Rename(tmp.Name(), dst)
	}
	if werr != nil {
		os.Remove(tmp.Name())
		return "", false
	}
	return dst, true
}

// Command builds an *exec.Cmd for argv (from PodmanArgv/PodmanComposeArgv) with userContext's environment already applied
func Command(ctx context.Context, userContext string, argv []string) *exec.Cmd {
	argv = WithEnvFile(userContext, argv)
	cmd := exec.CommandContext(ctx, argv[0], argv[1:]...)
	cmd.Env = PodmanEnv(userContext)
	return cmd
}

// LoadComposeConfig runs `podman-compose config` for <context> and returns the merged compose file, parsing its default YAML output since it has no --format flag like docker-compose does
func LoadComposeConfig(ctx context.Context, userContext string) (map[string]any, error) {
	cfg, err := composeConfig(ctx, userContext)
	if err != nil {
		return nil, err
	}
	// callers filter the services in place, so everyone gets their own copy
	result, _ := copyYAML(cfg).(map[string]any)
	return result, nil
}

func copyYAML(v any) any {
	switch t := v.(type) {
	case map[string]any:
		if t == nil {
			return t
		}
		out := make(map[string]any, len(t))
		for k, e := range t {
			out[k] = copyYAML(e)
		}
		return out
	case map[any]any:
		out := make(map[any]any, len(t))
		for k, e := range t {
			out[k] = copyYAML(e)
		}
		return out
	case []any:
		out := make([]any, len(t))
		for i, e := range t {
			out[i] = copyYAML(e)
		}
		return out
	}
	return v
}

// BuildWPCLIBaseCommand returns the `podman exec ... php ... /usr/local/bin/wp` argv prefix shared by all WP-CLI calls; run it via Command(ctx, userContext, argv) to reach the right socket
func BuildWPCLIBaseCommand(userContext, phpContainer string) []string {
	return PodmanArgv(userContext, "exec", phpContainer,
		"php",
		"-d", "memory_limit=-1",
		"-d", "open_basedir=none",
		"-d", "disable_functions=",
		"-d", "display_errors=0",
		"-d", "error_log=/dev/null",
		"/usr/local/bin/wp",
	)
}

// BuildComposeUpDownCommand returns the up or stop command and its folder, --no-deps since podman-compose crashes on ${VAR:-default} in depends_on
func BuildComposeUpDownCommand(userContext, containerName, action string) (argv []string, dir string, ok bool) {
	dir = "/home/" + userContext
	if !ValidName(containerName) {
		return nil, dir, false
	}
	switch action {
	case "activate":
		return PodmanComposeArgv("up", "-d", "--no-deps", containerName), dir, true
	case "deactivate":
		// not down, it also takes whatever the service depends on (varnish -> webserver -> php-fpm)
		return PodmanComposeArgv("stop", containerName), dir, true
	default:
		return nil, dir, false
	}
}

// composeConfigTTL is a backstop, the cache is normally dropped as soon as docker-compose.yml or .env changes
const composeConfigTTL = 10 * time.Minute

type composeConfigEntry struct {
	stamp string
	at    time.Time
	cfg   map[string]any
}

var (
	composeConfigMu    sync.Mutex
	composeConfigCache = map[string]composeConfigEntry{}
)

// statHome stats a file in a home through the account's agent, the panel can't walk into a home itself
func statHome(p string) (os.FileInfo, error) {
	if c := fsagent.ForPath(p); c != nil {
		return c.Stat(p)
	}
	return os.Stat(p)
}

// composeFilesStamp changes whenever the compose file or the .env it reads does
func composeFilesStamp(userContext string) string {
	stamp := ""
	for _, name := range []string{"docker-compose.yml", ".env"} {
		if info, err := statHome("/home/" + userContext + "/" + name); err == nil {
			stamp += fmt.Sprintf("%d:%d;", info.ModTime().UnixNano(), info.Size())
		} else {
			stamp += "-;"
		}
	}
	return stamp
}

// composeConfig caches `podman-compose config`, it's a python process that takes ~0.5s and the containers, logs, cron and process pages all need it
func composeConfig(ctx context.Context, userContext string) (map[string]any, error) {
	stamp := composeFilesStamp(userContext)
	composeConfigMu.Lock()
	e, ok := composeConfigCache[userContext]
	composeConfigMu.Unlock()
	if ok && e.stamp == stamp && time.Since(e.at) < composeConfigTTL {
		return e.cfg, nil
	}
	argv := PodmanComposeArgv("-f", "/home/"+userContext+"/docker-compose.yml", "config")
	var out []byte
	var err error
	// tried again, another request may be in the middle of writing the file
	for i := range 3 {
		if i > 0 {
			select {
			case <-ctx.Done():
				return nil, err
			case <-time.After(300 * time.Millisecond):
			}
			stamp = composeFilesStamp(userContext)
		}
		if out, err = Command(ctx, userContext, argv).Output(); err == nil {
			break
		}
	}
	if err != nil {
		return nil, err
	}
	var cfg map[string]any
	if err := yaml.Unmarshal(out, &cfg); err != nil {
		return nil, err
	}
	composeConfigMu.Lock()
	composeConfigCache[userContext] = composeConfigEntry{stamp: stamp, at: time.Now(), cfg: cfg}
	composeConfigMu.Unlock()
	return cfg, nil
}

// CopyIn streams src into dst inside the account's container, src should be an already opened no-follow handle, `podman cp` would re-resolve a path the account can swap for a symlink
func CopyIn(ctx context.Context, userContext string, src io.Reader, container, dst string) error {
	argv := PodmanArgv(userContext, "exec", "-i", container, "sh", "-c", `cat > "$1"`, "sh", dst)
	cmd := Command(ctx, userContext, argv)
	cmd.Stdin = src
	if out, err := cmd.CombinedOutput(); err != nil {
		return fmt.Errorf("%v: %s", err, strings.TrimSpace(string(out)))
	}
	return nil
}

var validNameRE = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$`)

// ValidName reports whether a service or container name is plain, a leading - would be read as a podman or podman-compose option
func ValidName(name string) bool {
	return validNameRE.MatchString(name)
}

// composeChanges are the subcommands that stop, create or remove containers
var composeChanges = map[string]bool{"up": true, "down": true, "stop": true, "restart": true, "rm": true, "kill": true}

// logComposeChange logs a compose run that changes containers, with the services it names: with podman-compose
// recreating whatever it considers changed, the log is how to tell which request took a database down
func logComposeChange(userContext string, argv []string) {
	if len(argv) < 2 || argv[0] != "podman-compose" {
		return
	}
	for i := 1; i < len(argv); i++ {
		switch a := argv[i]; {
		case a == "-f" || a == "--file" || a == "--env-file" || a == "-p" || a == "--project-name":
			i++
		case strings.HasPrefix(a, "-"):
		default:
			if composeChanges[a] {
				log.Printf("COMPOSE - %s: %s", userContext, strings.Join(argv[i:], " "))
			}
			return
		}
	}
}
