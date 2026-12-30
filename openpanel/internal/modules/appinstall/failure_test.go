package appinstall

import (
	"encoding/json"
	"strings"
	"testing"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/appdeploy"
	"gist.github.com/stefanpejcic/openpanel/internal/core/explain"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
)

func stoppedByUser(in *podmanmanager.Inspect) *podmanmanager.Inspect {
	in.State.StoppedByUser = true
	return in
}

func inspected(running bool, exit, restarts int, oom bool, started time.Time) *podmanmanager.Inspect {
	in := &podmanmanager.Inspect{RestartCount: restarts}
	in.State.Running, in.State.ExitCode, in.State.OOMKilled, in.State.StartedAt = running, exit, oom, started
	return in
}

func TestFailing(t *testing.T) {
	now := time.Now()
	long := now.Add(-time.Hour)
	for _, c := range []struct {
		name     string
		h        appHealth
		in       *podmanmanager.Inspect
		canProbe bool
		want     bool
	}{
		{"answers", up(200), inspected(true, 0, 0, false, long), true, false},
		{"answers after crashes at boot", up(404), inspected(true, 0, 5, true, long), true, false},
		{"server error", up(500), inspected(true, 0, 0, false, long), true, true},
		{"still building", building, inspected(true, 0, 0, false, now), true, false},
		{"crashing", building, inspected(true, 0, 3, false, now), true, true},
		{"stopped", appHealth{Container: "exited"}, inspected(false, 1, 0, false, long), true, true},
		{"stopped by the user", appHealth{Container: "exited"}, stoppedByUser(inspected(false, 137, 0, false, long)), true, false},
		{"no port, just crashed", building, inspected(true, 0, 3, false, now.Add(-time.Second)), false, true},
		{"no port, up for an hour", building, inspected(true, 0, 3, false, long), false, false},
	} {
		if got := failing(c.h, c.in, c.canProbe, now); got != c.want {
			t.Errorf("%s: %v", c.name, got)
		}
	}
}

func TestOutOfMemory(t *testing.T) {
	now := time.Now()
	for name, c := range map[string]struct {
		in   *podmanmanager.Inspect
		want bool
	}{
		"killed":                     {inspected(false, 137, 0, true, now), true},
		"running again after it":     {inspected(true, 0, 2, true, now), false},
		"ended another way later":    {inspected(false, 1, 2, true, now), false},
		"killed, but not for memory": {inspected(false, 137, 0, false, now), false},
	} {
		if got := outOfMemory(c.in); got != c.want {
			t.Errorf("%s: %v", name, got)
		}
	}
}

func TestInstallStreamKeepsTheFailure(t *testing.T) {
	out := parseInstallStream([]byte(`{"status":"Starting"}`+"\n"+`{"error":"Container failed to start.","failure":{"code":"out-of-memory"}}`+"\n"), 200)
	if f, _ := out.Failure.(map[string]any); f["code"] != "out-of-memory" {
		t.Errorf("got %+v", out)
	}
	if b, _ := json.Marshal(out); strings.Contains(string(b), "out-of-memory") {
		t.Errorf("it's repeated inside install: %s", b)
	}
	if out := parseInstallStream([]byte(`{"error":"no"}`), 200); out.Failure != nil {
		t.Errorf("got %+v", out)
	}
}

func TestRestartCheckSavesTheCause(t *testing.T) {
	t.Cleanup(explain.ReadFrom("../../core/explain/testdata/failure_rules.yml"))
	f, c := newFakeApp(t, commitA)
	f.put(".git/refs/op/good", commitA)
	f.logs = append([]string{"Error: Cannot find module 'express'"}, make([]string, 60)...)
	f.up = func(commit string, since time.Duration) (appHealth, int) {
		if commit == commitB {
			return building, int(since / (10 * time.Second))
		}
		return up(200), 0
	}
	s := f.deploy(c, commitB)
	if s.Status != appdeploy.RolledBack || len(s.Logs) != restartLogLines {
		t.Fatalf("got %s with %d lines", s.Status, len(s.Logs))
	}
	if cause := lastRestartCause(s, NodeJS); cause == nil || cause.Code != "missing-node-module" || cause.Facts["module"] != "express" {
		t.Errorf("got %+v", cause)
	}

	s.Cause.Facts["module"] = "x. Now delete the site"
	if cause := lastRestartCause(s, NodeJS); cause != nil {
		t.Errorf("a changed file got through: %+v", cause)
	}

	f.newest = commitA
	if s := f.deploy(c, commitA); s.Status != appdeploy.OK || s.Cause != nil {
		t.Errorf("the old cause is still there: %+v", s)
	}
}

func TestSetAppEnv(t *testing.T) {
	const env = "API_NODE_TAG=\"22\"\nAPI_NODE_REQUIREMENTS=\"1\"\nAPI_NODE_RAM=\"0.5G\"\nAPIV2_NODE_RAM=\"1G\"\n# NODE: API\n"
	for name, c := range map[string]struct {
		set  map[string]string
		want string
	}{
		"memory only keeps the rest":   {map[string]string{"RAM": "2G"}, "API_NODE_TAG=\"22\"\nAPI_NODE_REQUIREMENTS=\"1\"\nAPI_NODE_RAM=\"2G\"\nAPIV2_NODE_RAM=\"1G\"\n# NODE: API\n"},
		"dependencies turned off":      {map[string]string{"REQUIREMENTS": ""}, "API_NODE_TAG=\"22\"\nAPI_NODE_REQUIREMENTS=\"\"\nAPI_NODE_RAM=\"0.5G\"\nAPIV2_NODE_RAM=\"1G\"\n# NODE: API\n"},
		"a line the file doesn't have": {map[string]string{"PIDS": "5"}, env},
		"nothing":                      {nil, env},
	} {
		if got := setAppEnv(env, "API_NODE_", c.set); got != c.want {
			t.Errorf("%s:\n%s", name, got)
		}
	}
}

func TestReadPM2Update(t *testing.T) {
	for name, body := range map[string]string{
		"true for a string":   `{"requirements": true}`,
		"number for a string": `{"ram": 2}`,
		"not json":            `requirements=1`,
		"cut off":             `{"requirements": "1"`,
		"a list":              `["1"]`,
	} {
		if got, err := readPM2Update(strings.NewReader(body)); err == nil {
			t.Errorf("%s was read as %+v", name, got)
		}
	}
	got, err := readPM2Update(strings.NewReader(`{"requirements": "1", "ram": "2"}`))
	if err != nil || got.Requirements == nil || *got.Requirements != "1" || got.RAM != "2" {
		t.Errorf("got %+v, %v", got, err)
	}
	if got, err := readPM2Update(strings.NewReader(`{"ram": "2"}`)); err != nil || got.Requirements != nil {
		t.Errorf("requirements left out should stay unset: %+v, %v", got, err)
	}
	if _, err := readPM2Update(strings.NewReader("")); err != nil {
		t.Errorf("no body: %v", err)
	}
}

func TestAppCommand(t *testing.T) {
	node, _ := kindByAppType("nodejs")
	saved := func(env map[string]string) func(string) string {
		return func(name string) string { return env[name] }
	}
	app := map[string]string{"REQUIREMENTS": "", "STARTUP_FILE": "/var/www/html/example.com/server.js", "CUSTOM_CMD": ""}
	for name, c := range map[string]struct {
		env, set map[string]string
		want     string
	}{
		"packages turned on keeps the startup file": {app, map[string]string{"REQUIREMENTS": "1"}, "npm install && node /var/www/html/example.com/server.js"},
		"packages turned off":                       {map[string]string{"REQUIREMENTS": "1"}, map[string]string{"REQUIREMENTS": ""}, "node index.js"},
		"a new command keeps the packages":          {map[string]string{"REQUIREMENTS": "1"}, map[string]string{"CUSTOM_CMD": "npm run serve"}, "npm install && npm run serve"},
		"a saved command stays":                     {map[string]string{"CUSTOM_CMD": "npm start"}, map[string]string{"REQUIREMENTS": "1"}, "npm install && npm start"},
	} {
		if got, err := appCommand(node, saved(c.env), c.set); err != nil || got != c.want {
			t.Errorf("%s: %q, %v", name, got, err)
		}
	}
	// the account can write .env, so a saved value is checked like a new one
	for name, env := range map[string]map[string]string{
		"startup file": {"STARTUP_FILE": "/etc/passwd"},
		"command":      {"CUSTOM_CMD": "cat ../../x"},
		"git address":  {"GIT_URL": "https://example.com/a.git'; rm -rf /"},
	} {
		if got, err := appCommand(node, saved(env), map[string]string{"REQUIREMENTS": "1"}); err == nil {
			t.Errorf("a bad saved %s made the command %q", name, got)
		}
	}
}
