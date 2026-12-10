package docker

import (
	"context"
	"fmt"
	"log"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
)

// compose labels that remember which domain proxies to a custom container, so delete can undo it
const (
	domainLabel = "openpanel.domain"
	portLabel   = "openpanel.port"
)

// set by appinstall, it owns the vhost proxy editing and already imports this package
var (
	AttachDomainProxy    func(ctx context.Context, userContext, domain, service string, port int) error
	RemoveServiceProxies func(ctx context.Context, userContext string, names ...string) []string
)

// proxyNetwork is the network the webservers sit on, a proxied container has to join it
const proxyNetwork = "www"

var newVolumeNameRE = regexp.MustCompile(`^[a-z][a-z0-9_]{2,63}$`)

// serviceDomain reads the domain and port a service is proxied from, if any
func serviceDomain(svc map[string]any) (string, int) {
	labels, _ := svc["labels"].(map[string]any)
	domain := toStr(labels[domainLabel])
	port, _ := strconv.Atoi(toStr(labels[portLabel]))
	return domain, port
}

func setServiceDomain(svc map[string]any, domain string, port int) {
	labels, _ := svc["labels"].(map[string]any)
	if labels == nil {
		labels = map[string]any{}
	}
	labels[domainLabel] = domain
	labels[portLabel] = strconv.Itoa(port)
	svc["labels"] = labels
}

// validateContainerDomain makes sure the domain is the user's and nothing else already answers on its root
func validateContainerDomain(ctx context.Context, a *appctx.App, userID int, composeData map[string]any, domain, portStr string) (int, error) {
	port, err := strconv.Atoi(portStr)
	if err != nil || port < 1 || port > 65535 {
		return 0, fmt.Errorf("Enter the port the app listens on inside the container, between 1 and 65535.")
	}
	if strings.ContainsAny(domain, "/ \t\r\n") || !a.CheckDomainBelongsToUser(ctx, userID, domain) {
		return 0, fmt.Errorf("Choose one of your domains.")
	}
	if AttachDomainProxy == nil {
		return 0, fmt.Errorf("Domain proxying is not available.")
	}
	for name, raw := range servicesRaw(composeData) {
		svc, _ := raw.(map[string]any)
		if d, _ := serviceDomain(svc); d == domain {
			return 0, fmt.Errorf("Domain %s is already used by container %s.", domain, name)
		}
	}
	var appType string
	if a.DB.QueryRowContext(ctx, "SELECT type FROM sites WHERE site_name = ? AND type IN ('NodeJS','Python','Ruby','Java','DotNet','Docker')", domain).Scan(&appType) == nil {
		return 0, fmt.Errorf("Domain %s already has a %s application at its root, remove it first or choose another domain.", domain, appType)
	}
	var subdirSites int
	if a.DB.QueryRowContext(ctx, "SELECT COUNT(*) FROM sites WHERE site_name LIKE ?", domain+"/%").Scan(&subdirSites) == nil && subdirSites > 0 {
		return 0, fmt.Errorf("Domain %s has %d site(s) in subdirectories that would stop working, choose another domain.", domain, subdirSites)
	}
	return port, nil
}

// checkNewVolumes rejects new volume names compose or podman would choke on, paths are left alone like before
func checkNewVolumes(available, names []string) error {
	for _, n := range names {
		n = strings.TrimSpace(n)
		if n == "" || containsString(available, n) || strings.Contains(n, "/") {
			continue
		}
		if !newVolumeNameRE.MatchString(n) {
			return fmt.Errorf("Volume name %q is not valid. Use 3 to 64 lowercase letters, digits or _, starting with a letter.", n)
		}
	}
	return nil
}

const podmanSocketVolume = "/run/user/${USER_ID}/podman/podman.sock"

// hostPathDenied are entries in the account's home the panel itself reads and trusts, so they can't be mounted into a container
var hostPathDenied = map[string]bool{
	"features.txt": true, "docker-compose.yml": true,
	// the root panel reads or walks these, a container that could rewrite them could steer it
	"docker-data": true, "crons.ini": true, "backup.env": true, "backup_restores.json": true, "backup_files": true,
}

// checkHostPaths only lets bind mounts point inside the account's home (./folder), anything already in the compose file stays allowed so editing a template service still works
func checkHostPaths(composeData map[string]any, names []string, userContext, service string) error {
	existing := existingVolumeSources(composeData)
	ownExisting := map[string]bool{}
	if service != "" {
		ownExisting = serviceVolumeSources(composeData, service)
	}
	home := homePath(userContext)
	for _, n := range names {
		n = strings.TrimSpace(n)
		isPath := strings.ContainsAny(n, "/\\") || strings.HasPrefix(n, ".") || strings.HasPrefix(n, "~")
		// the backup service mounting ./crons.ini doesn't make it fine for any other container
		if isPath && deniedHostPath(n, userContext) && !ownExisting[n] {
			return fmt.Errorf("Volume %q is not allowed. Use a named volume or a folder inside your account like ./data.", n)
		}
		if n == "" || !isPath || existing[n] || n == podmanSocketVolume {
			continue
		}
		if !safeRelativeHostPath(n) {
			return fmt.Errorf("Volume %q is not allowed. Use a named volume or a folder inside your account like ./data.", n)
		}
		if bindSourceEscapes(home, strings.TrimPrefix(n, "./")) {
			return fmt.Errorf("Volume %q resolves outside your account through a symlink. Use a real folder inside your account.", n)
		}
		if other := nestedBindSource(composeData, names, n, service); other != "" {
			return fmt.Errorf("Volume %q can't sit inside or contain %q, which another container mounts. Use a separate folder.", n, other)
		}
	}
	return nil
}

// nestedBindSource finds another mount that n sits inside or contains, since whoever writes the outer folder can swap the inner one for a symlink
func nestedBindSource(composeData map[string]any, names []string, n, service string) string {
	mine := relBindPath(n)
	if mine == "" {
		return ""
	}
	others := map[string]bool{}
	services, _ := composeData["services"].(map[string]any)
	for name := range services {
		if name == service {
			continue
		}
		for src := range serviceVolumeSources(composeData, name) {
			others[src] = true
		}
	}
	for _, o := range names {
		if strings.TrimSpace(o) != n {
			others[strings.TrimSpace(o)] = true
		}
	}
	for o := range others {
		theirs := relBindPath(o)
		if theirs == "" || theirs == mine {
			continue
		}
		if strings.HasPrefix(theirs, mine+"/") || strings.HasPrefix(mine, theirs+"/") {
			return o
		}
	}
	return ""
}

// relBindPath turns a ./x bind source into its cleaned relative path, "" for named volumes and absolute paths
func relBindPath(n string) string {
	rest, ok := strings.CutPrefix(strings.TrimSpace(n), "./")
	if !ok {
		return ""
	}
	c := path.Clean(rest)
	if c == "." || strings.HasPrefix(c, "..") {
		return ""
	}
	return c
}

// bindSourceEscapes reports whether the relative bind source rel, resolved under the account home, leaves
// the home through a symlink. checkHostPaths only validates the path string, but podman follows a symlink
// at mount time, so a "./data" that is really a link to / would still escape without this.
func bindSourceEscapes(homeDir, rel string) bool {
	cur := homeDir
	for _, part := range strings.Split(rel, "/") {
		if part == "" || part == "." {
			continue
		}
		cur = filepath.Join(cur, part)
		fi, err := os.Lstat(cur)
		if err != nil {
			return false // nothing exists here yet, so there's no symlink to follow out
		}
		if fi.Mode()&os.ModeSymlink != 0 {
			target, err := filepath.EvalSymlinks(cur)
			if err != nil {
				return true
			}
			if r, err := filepath.Rel(homeDir, target); err != nil || r == ".." || strings.HasPrefix(r, ".."+string(filepath.Separator)) {
				return true
			}
		}
	}
	return false
}

func safeRelativeHostPath(n string) bool {
	rest, ok := strings.CutPrefix(n, "./")
	if !ok || strings.ContainsAny(rest, ":$~\\") {
		return false
	}
	cleaned := path.Clean(rest)
	if cleaned == "." || cleaned == ".." || strings.HasPrefix(cleaned, "../") || strings.HasPrefix(cleaned, "/") {
		return false
	}
	first, _, _ := strings.Cut(cleaned, "/")
	return !strings.HasPrefix(first, ".") && !hostPathDenied[first]
}

// existingVolumeSources collects the source side of every service's volumes already in the compose file
func existingVolumeSources(composeData map[string]any) map[string]bool {
	return serviceVolumeSources(composeData, "")
}

// deniedHostPath reports whether a bind source points at something in hostPathDenied, written as ./x or as the absolute /home/<context>/x
func deniedHostPath(n, userContext string) bool {
	rest, ok := strings.CutPrefix(n, "./")
	if !ok {
		cleaned := path.Clean(n)
		for _, home := range []string{"/home/${CONTEXT}/", "/home/$CONTEXT/", "/home/" + userContext + "/"} {
			if r, found := strings.CutPrefix(cleaned, home); found {
				rest, ok = r, true
				break
			}
		}
		if !ok {
			return false
		}
	}
	first, _, _ := strings.Cut(path.Clean(rest), "/")
	return hostPathDenied[first]
}

// serviceVolumeSources collects bind sources of one service, or of every service when service is empty
func serviceVolumeSources(composeData map[string]any, service string) map[string]bool {
	out := map[string]bool{}
	services, _ := composeData["services"].(map[string]any)
	for name, raw := range services {
		if service != "" && name != service {
			continue
		}
		svc, _ := raw.(map[string]any)
		vols, _ := svc["volumes"].([]any)
		for _, v := range vols {
			switch e := v.(type) {
			case string:
				src, _, _ := strings.Cut(e, ":")
				out[src] = true
			case map[string]any:
				if src, ok := e["source"].(string); ok {
					out[src] = true
				}
			}
		}
	}
	return out
}

// declareNewVolumes adds the named volumes the compose file doesn't have yet
func declareNewVolumes(composeData map[string]any, names []string, service string) {
	volumes, _ := composeData["volumes"].(map[string]any)
	if volumes == nil {
		volumes = map[string]any{}
	}
	for _, n := range names {
		n = strings.TrimSpace(n)
		if _, ok := volumes[n]; ok || !newVolumeNameRE.MatchString(n) {
			continue
		}
		volumes[n] = map[string]any{"driver": "local", "labels": map[string]any{
			"description": "Created for container " + service + ".", "purpose": "storage",
		}}
	}
	composeData["volumes"] = volumes
}

// containerSiteType is the sites.type for a domain proxied to a custom container, /sites links it to the container edit page
const containerSiteType = "Docker"

// registerContainerSite lists the domain on /sites, best effort since the proxy already works without it
func registerContainerSite(ctx context.Context, a *appctx.App, userID int, domain, service, image string, port int) {
	version := "latest"
	if i := strings.LastIndex(image, ":"); i > strings.LastIndex(image, "/") {
		version = image[i+1:]
	}
	_, err := a.DB.ExecContext(ctx, `INSERT INTO sites (site_name, domain_id, version, type, container, ports)
		SELECT ?, domain_id, ?, ?, ?, ? FROM domains WHERE domain_url = ? AND user_id = ?`,
		domain, version, containerSiteType, service, port, domain, userID)
	if err != nil {
		log.Printf("DOCKER - could not add %s to sites: %v", domain, err)
	}
}

func unregisterContainerSite(ctx context.Context, a *appctx.App, userID int, service string) {
	_, _ = a.DB.ExecContext(ctx, `DELETE FROM sites WHERE type = ? AND container = ?
		AND domain_id IN (SELECT domain_id FROM domains WHERE user_id = ?)`, containerSiteType, service, userID)
}

// ServiceDomain is the domain a compose service is proxied to, empty if none
func ServiceDomain(svc map[string]any) string {
	d, _ := serviceDomain(svc)
	return d
}
