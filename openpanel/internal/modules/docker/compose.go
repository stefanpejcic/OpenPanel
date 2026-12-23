package docker

import (
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"

	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gopkg.in/yaml.v3"
)

// homeDirOverride lets tests point "/home/<context>/..." paths at a temp directory instead of the real (root-owned) /home; never set in production
var homeDirOverride string

// homePath builds /home/<context>/<rel>, the per-user home directory convention used throughout this package. In tests, homeDirOverride stands in for the whole "/home/<context>" directory.
func homePath(userContext string, rel ...string) string {
	if homeDirOverride != "" {
		return filepath.Join(append([]string{homeDirOverride}, rel...)...)
	}
	parts := append([]string{"/home", userContext}, rel...)
	return filepath.Join(parts...)
}

// LoadCompose reads and parses /home/<context>/docker-compose.yml, or returns an empty map if it doesn't exist
func LoadCompose(userContext string) (map[string]any, error) {
	path := homePath(userContext, "docker-compose.yml")
	data, err := tenantfs.ReadFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			return map[string]any{}, nil
		}
		return nil, err
	}
	var m map[string]any
	if err := yaml.Unmarshal(data, &m); err != nil {
		return nil, err
	}
	if m == nil {
		m = map[string]any{}
	}
	return m, nil
}

// SaveCompose writes data back to /home/<context>/docker-compose.yml. The write is atomic (temp file in the same directory + rename) so a concurrent LoadCompose never observes a truncated or partially-written file.
func SaveCompose(userContext string, data map[string]any) error {
	path := homePath(userContext, "docker-compose.yml")
	out, err := yaml.Marshal(data)
	if err != nil {
		return err
	}

	tmp, err := tenantfs.CreateTemp(filepath.Dir(path), ".docker-compose.yml.tmp-*")
	if err != nil {
		return err
	}
	tmpPath := tmp.Name()
	defer tenantfs.Remove(tmpPath) // no-op once the rename below succeeds

	if _, err := tmp.Write(out); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	if err := tenantfs.Chmod(tmpPath, 0o644); err != nil {
		return err
	}
	return tenantfs.Rename(tmpPath, path)
}

// servicesOf reads composeData["services"] as a map[string]map[string]any, tolerating a missing or wrong-typed key by returning an empty map
func servicesOf(composeData map[string]any) map[string]map[string]any {
	result := map[string]map[string]any{}
	raw, _ := composeData["services"].(map[string]any)
	for k, v := range raw {
		if m, ok := v.(map[string]any); ok {
			result[k] = m
		}
	}
	return result
}

// GetAvailableVolumes returns the top-level volume names declared in the compose file
func GetAvailableVolumes(composeData map[string]any) []string {
	return mapKeys(composeData, "volumes")
}

// GetAvailableNetworks returns the top-level network names declared in the compose file
func GetAvailableNetworks(composeData map[string]any) []string {
	return mapKeys(composeData, "networks")
}

func mapKeys(composeData map[string]any, key string) []string {
	raw, _ := composeData[key].(map[string]any)
	keys := make([]string, 0, len(raw))
	for k := range raw {
		keys = append(keys, k)
	}
	return keys
}

// LoadEnvFile parses /home/<context>/.env into a key->value map (values with surrounding double quotes stripped)
func LoadEnvFile(userContext string) map[string]string {
	env := map[string]string{}
	data, err := tenantfs.ReadFileSettled(homePath(userContext, ".env"))
	if err != nil {
		return env
	}
	for _, line := range strings.Split(string(data), "\n") {
		if k, v, ok := strings.Cut(line, "="); ok {
			env[strings.TrimSpace(k)] = strings.Trim(strings.TrimSpace(v), `"`)
		}
	}
	return env
}

// SaveEnvFile writes env as the full contents of /home/<context>/.env, updating existing lines in place so comments and order survive, and appending new keys sorted
func SaveEnvFile(userContext string, env map[string]string) error {
	path := homePath(userContext, ".env")
	existing, _ := tenantfs.ReadFile(path)
	line := func(k string) string {
		v := strings.NewReplacer("\r", "", "\n", "").Replace(env[k])
		// backslashes before quotes or a trailing \ escapes the closing quote, NewReplacer does both in one pass
		v = strings.NewReplacer(`\`, `\\`, `"`, `\"`).Replace(v)
		return k + `="` + v + `"`
	}

	var out []string
	written := map[string]bool{}
	if len(existing) > 0 {
		for _, l := range strings.Split(strings.TrimRight(string(existing), "\n"), "\n") {
			k, v, ok := strings.Cut(l, "=")
			key := strings.TrimSpace(k)
			if !ok || strings.HasPrefix(key, "#") {
				out = append(out, l)
				continue
			}
			if _, keep := env[key]; !keep || written[key] {
				continue
			}
			written[key] = true
			// leave untouched lines as they were, e.g. unquoted values
			if strings.Trim(strings.TrimSpace(v), `"`) == env[key] {
				out = append(out, l)
			} else {
				out = append(out, line(key))
			}
		}
	}
	var added []string
	for k := range env {
		if !written[k] && !strings.HasPrefix(k, "#") {
			added = append(added, k)
		}
	}
	sort.Strings(added)
	for _, k := range added {
		out = append(out, line(k))
	}
	return tenantfs.WriteFile(path, []byte(strings.Join(out, "\n")+"\n"), 0o644)
}

// GetEnvValue looks up a single KEY=value from /home/<context>/.env. The bool return distinguishes "key not found" from "key present with an empty value" - "" is a valid value.
func GetEnvValue(userContext, variableName string) (string, bool) {
	variableName = strings.ToUpper(variableName)
	data, err := tenantfs.ReadFileSettled(homePath(userContext, ".env"))
	if err != nil {
		return "", false
	}
	for _, line := range strings.Split(string(data), "\n") {
		if k, v, ok := strings.Cut(line, "="); ok && strings.TrimSpace(k) == variableName {
			return strings.Trim(strings.TrimSpace(v), `'"`), true
		}
	}
	return "", false
}

// restrictedEnvKeys are .env keys SetEnvValue refuses to modify.
var restrictedEnvKeys = map[string]bool{
	"USERNAME": true, "USER_ID": true, "CONTEXT": true,
	"TOTAL_CPU": true, "TOTAL_RAM": true, "HOSTNAME": true, "OS": true,
}

var envKeyRE = regexp.MustCompile(`^[A-Z_][A-Z0-9_]*$`)

// ValidEnvValue reports whether v can sit inside KEY="v" without ending the quote or the line
func ValidEnvValue(v string) bool {
	return !strings.ContainsAny(v, "\r\n\"\\\x00")
}

// SetEnvValue updates (or appends) one KEY=value line in /home/<context>/.env, preserving every other line's exact formatting. Returns a non-empty error message for a restricted key, or "" on success.
func SetEnvValue(userContext, variableName, newValue string) string {
	variableName = strings.ToUpper(variableName)
	if restrictedEnvKeys[variableName] {
		return "restricted"
	}
	if !envKeyRE.MatchString(variableName) || !ValidEnvValue(newValue) {
		return "invalid characters"
	}

	path := homePath(userContext, ".env")
	var lines []string
	if data, err := tenantfs.ReadFile(path); err == nil {
		lines = strings.Split(string(data), "\n")
		if len(lines) > 0 && lines[len(lines)-1] == "" {
			lines = lines[:len(lines)-1]
		}
	}

	updated := false
	for i, line := range lines {
		if trimmed := strings.TrimSpace(line); trimmed != "" && !strings.HasPrefix(trimmed, "#") {
			if k, _, ok := strings.Cut(trimmed, "="); ok && strings.TrimSpace(k) == variableName {
				lines[i] = variableName + `="` + newValue + `"`
				updated = true
				break
			}
		}
	}
	if !updated {
		lines = append(lines, variableName+`="`+newValue+`"`)
	}

	if err := tenantfs.WriteFile(path, []byte(strings.Join(lines, "\n")+"\n"), 0o644); err != nil {
		return err.Error()
	}
	return ""
}

var validServiceNameRE = regexp.MustCompile(`^[a-z][a-z0-9]{2,}$`)

// IsValidServiceName reports whether name starts with a-z, contains only a-z0-9, and is at least 3 characters
func IsValidServiceName(name string) bool {
	return validServiceNameRE.MatchString(name)
}

var ramRE = regexp.MustCompile(`^\d+(\.\d+)?[gGmM]$`)

// IsValidCPULimit reports whether cpu parses as a positive number.
func IsValidCPULimit(cpu string) bool {
	val, err := strconv.ParseFloat(cpu, 64)
	return err == nil && val > 0
}

// IsValidRAMLimit reports whether ram is a positive number followed by 'M' or 'G'
func IsValidRAMLimit(ram string) bool {
	return ramRE.MatchString(ram)
}

// IsValidPIDsLimit reports whether pids parses as a positive integer. Unlike CPU/RAM, 0 isn't accepted here - the add/edit container form requires an explicit positive value (see validateServiceForm).
func IsValidPIDsLimit(pids string) bool {
	val, err := strconv.Atoi(pids)
	return err == nil && val > 0
}

var envKeyReplacer = strings.NewReplacer("-", "_", ".", "_")

// ServiceKeyPrefix uppercases serviceName and replaces '-' and '.' with '_', producing the env-var prefix used for that service's settings
func ServiceKeyPrefix(serviceName string) string {
	return envKeyReplacer.Replace(strings.ToUpper(serviceName))
}

// ParseEnvVars turns each "key: value" or "KEY=value" line from the form's freeform environment textarea into both a compose-file `${SERVICE_KEY}` placeholder and a `SERVICE_KEY=value` .env entry
func ParseEnvVars(rawLines []string, serviceKeyPrefix string) (environmentVars map[string]string, newEnvVars map[string]string) {
	environmentVars = map[string]string{}
	newEnvVars = map[string]string{}
	for _, line := range rawLines {
		// split on whichever of : or = comes first, so URL=https://x and TZ: Europe/Berlin both work like they do in the form
		i := strings.IndexAny(line, ":=")
		if i < 0 {
			continue
		}
		key := strings.TrimSpace(line[:i])
		value := strings.TrimSpace(line[i+1:])
		if key == "" {
			continue
		}
		envKey := serviceKeyPrefix + "_" + strings.ToUpper(key)
		environmentVars[key] = "${" + envKey + "}"
		newEnvVars[envKey] = value
	}
	return environmentVars, newEnvVars
}

// UpdateEnvFileWithVars merges newEnvVars into the existing .env file, if there's anything to merge
func UpdateEnvFileWithVars(userContext string, newEnvVars map[string]string) {
	if len(newEnvVars) == 0 {
		return
	}
	current := LoadEnvFile(userContext)
	for k, v := range newEnvVars {
		current[k] = v
	}
	_ = SaveEnvFile(userContext, current)
}

// VolumeEntry is one (name, mount, readonly) form row.
type VolumeEntry struct {
	Name     string
	Mount    string
	ReadOnly bool
}

// ComposeVolumeString renders a VolumeEntry as a compose-file volume string, e.g. "name:/mount" or "name:/mount:ro"
func (v VolumeEntry) ComposeVolumeString() string {
	s := v.Name + ":" + v.Mount
	if v.ReadOnly {
		s += ":ro"
	}
	return s
}

// ParseVolumeEntries zips the three parallel form-array fields (volume_name[], volume_mount[], volume_readonly[]) into compose-file volume strings, optionally appending the podman-socket bind mount
func ParseVolumeEntries(names, mounts, readonlyFlags []string, addSocket bool) []string {
	var entries []string
	for i := 0; i < len(names); i++ {
		name := strings.TrimSpace(names[i])
		var mount string
		if i < len(mounts) {
			mount = strings.TrimSpace(mounts[i])
		}
		if name == "" || mount == "" {
			continue
		}
		readonly := i < len(readonlyFlags) && readonlyFlags[i] == "on"
		entries = append(entries, VolumeEntry{Name: name, Mount: mount, ReadOnly: readonly}.ComposeVolumeString())
	}

	const dockerSockEntry = "/run/user/${USER_ID}/podman/podman.sock:/var/run/docker.sock:ro"
	if addSocket && !containsString(entries, dockerSockEntry) {
		entries = append(entries, dockerSockEntry)
	}
	return entries
}

func containsString(list []string, s string) bool {
	for _, v := range list {
		if v == s {
			return true
		}
	}
	return false
}

var envPlaceholderRE = regexp.MustCompile(`^\$\{([A-Z0-9_]+)(:-([^}]+))?\}$`)

// ResolveEnvPlaceholder takes a compose-file value like "${SERVICE_CPU:-1}" and resolves it against the .env map, falling back to the placeholder's own default
func ResolveEnvPlaceholder(value string, env map[string]string) string {
	m := envPlaceholderRE.FindStringSubmatch(value)
	if m == nil {
		return value
	}
	key, def := m[1], m[3]
	if v, ok := env[key]; ok {
		return v
	}
	return def
}

// parseYAMLString parses a small YAML snippet (e.g. a healthcheck block from a form textarea) into a generic value
func parseYAMLString(s string) (any, error) {
	var v any
	if err := yaml.Unmarshal([]byte(s), &v); err != nil {
		return nil, err
	}
	return v, nil
}

// dumpYAML serializes v back to YAML text, used to redisplay a stored healthcheck block in the edit form's textarea
func dumpYAML(v any) string {
	out, err := yaml.Marshal(v)
	if err != nil {
		return ""
	}
	return string(out)
}

// perconaImage is the Percona Server for MySQL image used when a user picks "percona" - drop-in compatible with the "mysql" service, just a different image, not a separate compose service the way mariadb is
const perconaImage = "percona/percona-server:8.0"

// setComposePerconaConfig switches the mysql service between its default (official mysql image, same as mariadb) and Percona Server. Percona's image bakes in a non-root "USER mysql" and mysqld refuses to start as root unless told to, so switching it on needs a "user: root" override (rootless podman maps that straight to the account's own UID, same as mysql/mariadb) plus a "command" passing --user=root and the socket/pid-file path back to the shared /var/run/mysqld every other service expects.
func setComposePerconaConfig(userContext string, percona bool) error {
	composeData, err := LoadCompose(userContext)
	if err != nil {
		return err
	}
	services := servicesOf(composeData)
	svc, ok := services["mysql"]
	if !ok {
		return fmt.Errorf("service %q not found in compose file", "mysql")
	}
	if percona {
		svc["image"] = perconaImage
		svc["user"] = "root"
		svc["command"] = []string{"--user=root", "--socket=/var/run/mysqld/mysqld.sock", "--pid-file=/var/run/mysqld/mysqld.pid"}
		addPerconaConfMount(svc)
	} else {
		svc["image"] = "mysql:${MYSQL_VERSION:-latest}"
		delete(svc, "user")
		delete(svc, "command")
	}
	return SaveCompose(userContext, composeData)
}

const perconaConfMount = "./custom.cnf:/etc/my.cnf.d/custom.cnf"

// addPerconaConfMount gives percona the account's custom.cnf, its image reads only /etc/my.cnf.d and not /etc/mysql/conf.d like mysql and mariadb
func addPerconaConfMount(svc map[string]any) {
	volumes, _ := svc["volumes"].([]any)
	for _, v := range volumes {
		if m, _ := v.(string); strings.Contains(m, ":/etc/my.cnf.d/custom.cnf") {
			return
		}
	}
	svc["volumes"] = append(volumes, perconaConfMount)
}

// databaseFlavor is mysql, mariadb or percona, Percona keeps MYSQL_TYPE=mysql and is only visible in the mysql service's image
func databaseFlavor(userContext, mysqlType string) string {
	if mysqlType != "mysql" {
		return mysqlType
	}
	if composeData, err := LoadCompose(userContext); err == nil {
		if img, _ := servicesOf(composeData)["mysql"]["image"].(string); strings.Contains(strings.ToLower(img), "percona") {
			return "percona"
		}
	}
	return mysqlType
}

// ensureMyCnfClientSocket adds an explicit "socket=" line to my.cnf's [client] section, pointing CLI tools like mysql/mysqldump at the shared /var/run/mysqld/mysqld.sock this compose file bind-mounts into every mysql-adjacent container - needed only for Percona, since mysql/mariadb's Debian-based images already default to that socket path but Percona's RPM-based image defaults to /var/lib/mysql/mysql.sock instead, which breaks import/export without this override.
func ensureMyCnfClientSocket(userContext string) error {
	path := homePath(userContext, "my.cnf")
	data, err := tenantfs.ReadFile(path)
	if err != nil {
		return err
	}
	content := string(data)
	if strings.Contains(content, "socket=") {
		return nil
	}
	content = strings.Replace(content, "[client]", "[client]\nsocket=/var/run/mysqld/mysqld.sock", 1)
	return tenantfs.WriteFile(path, []byte(content), 0o644)
}
