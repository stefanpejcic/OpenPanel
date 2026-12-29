package appinstall

import (
	"errors"
	"os"
	"strings"

	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
)

var (
	errServiceExists   = errors.New("service already exists")
	errServiceMissing  = errors.New("service not in docker-compose.yml")
	errNoServicesBlock = errors.New("'services:' section not found in docker-compose.yml.")
	errNoVolumesBlock  = errors.New("'volumes:' section not found in docker-compose.yml.")
)

// insertAppService puts a rendered service (and its data volume, when volume isn't empty) into the text of a compose file.
// blocks are the exact pieces it added, removeAppBlocks takes them out again
func insertAppService(compose, serviceName, service, volume string) (updated string, blocks []string, err error) {
	lines := strings.SplitAfter(compose, "\n")
	at := -1
	for i, line := range lines {
		if at == -1 && strings.HasPrefix(line, "services:") {
			at = i + 1
		}
		if strings.Contains(line, serviceName+":") {
			return "", nil, errServiceExists
		}
	}
	if at == -1 {
		return "", nil, errNoServicesBlock
	}
	// anchored on "services:" (not "networks:") so this lands as a child of services: regardless of the file's top-level key order - docker.SaveCompose's YAML round-trip can reorder keys, and anchoring on "networks:" used to silently corrupt the file once that assumption broke. See composeServiceIndent/indentComposeService for why the insert also has to match the file's real indent.
	block := "\n" + indentComposeService(service, composeServiceIndent(lines[at:])) + "\n"
	blocks = append(blocks, block)
	updated = strings.Join(lines[:at], "") + block + strings.Join(lines[at:], "")
	if volume == "" {
		return updated, blocks, nil
	}

	// Kinds with a dedicated data volume (currently only n8n) also need a top-level volumes: entry - the account's compose file only pre-declares the shared html_data/mysql_data/etc. volumes, not a per-app one, so it has to be inserted here alongside the service itself.
	lines = strings.SplitAfter(updated, "\n")
	for i, line := range lines {
		if strings.TrimRight(line, "\n") != "volumes:" {
			continue
		}
		// same reindent as the service block above - a fixed 2-space indent broke the very first n8n install found during manual testing, nesting every subsequent volume (webserver_data, mysql_data, ...) as a child of this one instead of a sibling once docker.SaveCompose had already reformatted the file to 4-space
		block = "\n" + indentComposeService(volume, composeServiceIndent(lines[i+1:]))
		return strings.Join(lines[:i+1], "") + block + strings.Join(lines[i+1:], ""), append(blocks, block), nil
	}
	return "", nil, errNoVolumesBlock
}

// removeAppBlocks is false when the file was reformatted since and a block isn't there as it was written
func removeAppBlocks(compose string, blocks []string) (string, bool) {
	for _, b := range blocks {
		if strings.Count(compose, b) != 1 {
			return "", false
		}
		compose = strings.Replace(compose, b, "", 1)
	}
	return compose, true
}

func composePath(userContext string) string { return "/home/" + userContext + "/docker-compose.yml" }

// addAppService writes a new app into docker-compose.yml, undo takes only that app out again: other installs of the account
// write to the same file while this one starts its container, putting an old copy of the file back removed their apps
func addAppService(userContext, serviceName, service, volume string) (undo func(), err error) {
	defer docker.LockComposeFile(userContext)()
	content, err := tenantfs.ReadFile(composePath(userContext))
	if err != nil {
		return nil, err
	}
	updated, blocks, err := insertAppService(string(content), serviceName, service, volume)
	if err != nil {
		return nil, err
	}
	if err := tenantfs.WriteFile(composePath(userContext), []byte(updated), 0o644); err != nil {
		return nil, err
	}
	return func() {
		if !undoAppBlocks(userContext, blocks) {
			_ = removeAppService(userContext, serviceName, volume != "")
		}
	}, nil
}

func undoAppBlocks(userContext string, blocks []string) bool {
	defer docker.LockComposeFile(userContext)()
	content, err := tenantfs.ReadFile(composePath(userContext))
	if err != nil {
		return false
	}
	updated, ok := removeAppBlocks(string(content), blocks)
	return ok && tenantfs.WriteFile(composePath(userContext), []byte(updated), 0o644) == nil
}

// removeAppService drops an app, and its data volume, from docker-compose.yml. errServiceMissing when it isn't there
func removeAppService(userContext, serviceName string, dataVolume bool) error {
	return docker.UpdateCompose(userContext, func(composeData map[string]any) error {
		services, _ := composeData["services"].(map[string]any)
		if _, ok := services[serviceName]; !ok {
			return errServiceMissing
		}
		delete(services, serviceName)
		if volumes, ok := composeData["volumes"].(map[string]any); ok && dataVolume {
			delete(volumes, serviceName+"_data")
		}
		return nil
	})
}

// appendAppEnv adds the .env lines of a new app
func appendAppEnv(userContext, lines string) error {
	defer docker.LockEnvFile(userContext)()
	f, err := tenantfs.OpenFile("/home/"+userContext+"/.env", os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644)
	if err != nil {
		return err
	}
	_, err = f.WriteString(lines)
	return errors.Join(err, f.Close())
}

// removeAppEnv drops the .env lines of one app
func removeAppEnv(userContext string, kind Kind, serviceNameUp string) error {
	return editEnv(userContext, func(content string) string { return withoutAppEnv(content, kind, serviceNameUp) })
}

func withoutAppEnv(content string, kind Kind, serviceNameUp string) string {
	prefix := serviceNameUp + "_" + kind.PyOrNode + "_"
	comment := "# " + kind.PyOrNode + ": " + serviceNameUp
	lines := strings.Split(content, "\n")
	kept := make([]string, 0, len(lines))
	for _, line := range lines {
		trimmed := strings.TrimSpace(line)
		// the whole comment, "# NODE: APP" is also the start of the one of APP2
		if strings.HasPrefix(trimmed, prefix) || trimmed == comment {
			continue
		}
		kept = append(kept, line)
	}
	return strings.Join(kept, "\n")
}

// editEnv changes the text of .env as it is now
func editEnv(userContext string, change func(string) string) error {
	defer docker.LockEnvFile(userContext)()
	path := "/home/" + userContext + "/.env"
	content, err := tenantfs.ReadFile(path)
	if err != nil {
		return err
	}
	return tenantfs.WriteFile(path, []byte(change(string(content))), 0o644)
}
