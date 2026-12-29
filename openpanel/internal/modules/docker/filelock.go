package docker

import "sync"

// accountFileLocks has one lock per account and file. Several installs of an account run at once, and a change that starts
// from an old copy of docker-compose.yml or .env removes what another request has written since
var accountFileLocks sync.Map

func lockAccountFile(userContext, name string) func() {
	m, _ := accountFileLocks.LoadOrStore(userContext+"/"+name, &sync.Mutex{})
	mu := m.(*sync.Mutex)
	mu.Lock()
	return mu.Unlock
}

// LockComposeFile is held from reading docker-compose.yml to writing it, never while a container starts.
// When both files are needed the compose file is locked first
func LockComposeFile(userContext string) func() {
	return lockAccountFile(userContext, "docker-compose.yml")
}

// LockEnvFile is LockComposeFile for .env, SetEnvValue and the other helpers here take it themselves
func LockEnvFile(userContext string) func() {
	return lockAccountFile(userContext, ".env")
}

// UpdateCompose loads the compose file as it is now, lets change edit it and saves it. Nothing is saved when change returns an error
func UpdateCompose(userContext string, change func(composeData map[string]any) error) error {
	defer LockComposeFile(userContext)()
	composeData, err := LoadCompose(userContext)
	if err != nil {
		return err
	}
	if err := change(composeData); err != nil {
		return err
	}
	return SaveCompose(userContext, composeData)
}

// ReplaceEnvKeys drops every .env key that starts with prefix and adds set, the rest of the file stays as it is now
func ReplaceEnvKeys(userContext, prefix string, set map[string]string) error {
	defer LockEnvFile(userContext)()
	env := LoadEnvFile(userContext)
	for k := range env {
		if len(k) >= len(prefix) && k[:len(prefix)] == prefix {
			delete(env, k)
		}
	}
	for k, v := range set {
		env[k] = v
	}
	return SaveEnvFile(userContext, env)
}
