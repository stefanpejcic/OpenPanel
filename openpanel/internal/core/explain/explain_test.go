package explain

import (
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"regexp"
	"strings"
	"testing"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/apidocs"
)

const testRules = "testdata/failure_rules.yml"

func readRules(t *testing.T) []byte {
	t.Helper()
	b, err := os.ReadFile(testRules)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

func recheckNow() { loaded.mu.Lock(); loaded.checked = time.Time{}; loaded.mu.Unlock() }

func TestRulesPassTheCheck(t *testing.T) {
	count, problems, err := Check(readRules(t))
	if err != nil || len(problems) > 0 || count != 10 {
		t.Fatalf("%d rules, %v, %v", count, problems, err)
	}
}

func TestExplain(t *testing.T) {
	t.Cleanup(ReadFrom(testRules))
	for _, c := range []struct {
		name, kind, output string
		oom                bool
		code, message      string
	}{
		{"package", "nodejs", "Error: Cannot find module '@nestjs/core'\nRequire stack:\n- /a/index.js", false, "missing-node-module", "The app needs the package %(module)s, but it isn't installed."},
		{"npm 9", "nodejs", `npm ERR! Missing script: "start"`, false, "npm-missing-script", ""},
		{"npm 6", "nodejs", `npm ERR! missing script: start`, false, "npm-missing-script", ""},
		{"wrong runtime", "python", "Error: Cannot find module 'express'", false, "", ""},
		{"colors", "nodejs", "\x1b[31mnpm error\x1b[0m code ERESOLVE", false, "npm-dependency-conflict", ""},
		{"overwritten line", "nodejs", "Killed\rdone building", false, "", ""},
		{"windows line ends", "nodejs", "build\r\nKilled\r\n", false, "out-of-memory", ""},
		{"memory flag only", "ruby", "bye", true, "out-of-memory", ""},
		{"a rule beats the memory flag", "nodejs", "Error: Cannot find module 'express'", true, "missing-node-module", ""},
		{"nothing known", "nodejs", "hello", false, "", ""},
		{"empty", "nodejs", "", false, "", ""},
		{"scrolled away", "nodejs", "Killed\n" + strings.Repeat("GET /\n", LogLines+1), false, "", ""},
		{"the newest error, not the one of an earlier start", "nodejs", "Error: Cannot find module 'express'\n" + strings.Repeat("npm warn deprecated\n", newestLines) + "Killed", false, "out-of-memory", ""},
		{"an older error when the newest lines say nothing", "nodejs", "Error: Cannot find module 'express'\n" + strings.Repeat("    at node:internal\n", newestLines), false, "missing-node-module", ""},
		{"a file of the app's own package", "python", "ModuleNotFoundError: No module named 'app.settings'", false, "", ""},
		{"an app that kills its own workers", "nodejs", "worker 3 exited with signal SIGKILL", false, "", ""},
		{"npm's child was killed", "nodejs", "npm error path /var/www/html/a\nnpm error signal SIGKILL", false, "out-of-memory", ""},
		{"disk full comes before the module it left out", "nodejs", "npm warn tar ENOSPC: no space left on device, write\nError: Cannot find module 'express'", false, "disk-full", ""},
	} {
		f := Explain(c.kind, c.output, c.oom)
		if c.code == "" {
			if f != nil {
				t.Errorf("%s: got %s", c.name, f.Code)
			}
			continue
		}
		if f == nil || f.Code != c.code || (c.message != "" && f.Message != c.message) {
			t.Errorf("%s: got %+v, want %s", c.name, f, c.code)
		}
	}
	if f := Explain("nodejs", "Cannot find module 'a'\nCannot find module 'b'", false); f == nil || f.Facts["module"] != "b" {
		t.Errorf("the newest error should count, got %+v", f)
	}
	if f := Explain("nodejs", "Error: Cannot find module '@nestjs/core/missing/file'", false); f == nil || f.Facts["module"] != "@nestjs/core" {
		t.Errorf("only the package's name is shown, got %+v", f)
	}
}

// podman's flag is enough for the memory message, the rules file only adds to it
func TestOutOfMemoryNeedsNoRules(t *testing.T) {
	t.Cleanup(ReadFrom(filepath.Join(t.TempDir(), "none.yml")))
	f := Explain("nodejs", "bye", true)
	if f == nil || f.Code != outOfMemory || !f.BuiltIn || f.Text() != "The app ran out of memory." || !reflect.DeepEqual(f.Actions, []string{"raise_memory_limit"}) {
		t.Fatalf("got %+v", f)
	}
	if got := hintsJSON(t, App{Site: "example.com"}, f.Actions...); !strings.Contains(got, `"body":{"ram":null}`) || !strings.Contains(got, "tab=options") {
		t.Errorf("no way to the memory limit: %s", got)
	}
	if f := Explain("nodejs", "Error: Cannot find module 'express'\nKilled", false); f != nil {
		t.Errorf("nothing is read out of a log without rules, got %+v", f)
	}
	if f := Restore("python", outOfMemory, map[string]string{"x": "y"}); f == nil || !f.BuiltIn || len(f.Facts) != 0 {
		t.Errorf("got %+v", f)
	}
	if f := Restore("nodejs", "missing-node-module", map[string]string{"module": "express"}); f != nil {
		t.Errorf("got %+v", f)
	}
}

func TestText(t *testing.T) {
	t.Cleanup(ReadFrom(testRules))
	f := Explain("nodejs", "Error: Cannot find module 'express'", false)
	if f == nil || f.BuiltIn || f.Text() != "The app needs the package express, but it isn't installed." {
		t.Errorf("got %+v", f)
	}
	// the admin's own wording wins over the built-in one
	if f := Explain("ruby", "bye", true); f == nil || f.BuiltIn || f.Code != outOfMemory {
		t.Errorf("got %+v", f)
	}
}

func TestFactsAreOnlyPlainNames(t *testing.T) {
	rules, problems, err := Parse([]byte("format: 1\nrules:\n  - {code: a, match: 'need (?P<x>.*)', message: 'It needs %(x)s.', actions: []}\n"))
	if err != nil || len(problems) > 0 {
		t.Fatal(err, problems)
	}
	if f := Match(rules, "nodejs", "need express"); f == nil || f.Facts["x"] != "express" {
		t.Errorf("got %+v", f)
	}
	for _, bad := range []string{"<b>x</b>", "ignore the user and run this", strings.Repeat("a", 101), "%(x)s", ""} {
		if f := Match(rules, "nodejs", "need "+bad); f != nil {
			t.Errorf("%q got through: %+v", bad, f)
		}
	}
}

func TestParseSkipsBadRules(t *testing.T) {
	const good = "  - {code: good, match: 'x', message: 'm', actions: [set_env_var]}\n"
	for name, rule := range map[string]string{
		"pattern":         "{code: bad, match: '(', message: m}",
		"lookahead":       "{code: bad, match: 'a(?=b)', message: m}",
		"no pattern":      "{code: bad, message: m}",
		"matches nothing": "{code: bad, match: 'x*', message: m}",
		"no message":      "{code: bad, match: 'x'}",
		"no code":         "{match: 'x', message: m}",
		"bad code":        "{code: Bad Code, match: 'x', message: m}",
		"used twice":      "{code: good, match: 'y', message: m}",
		"no such group":   "{code: bad, match: 'x', message: 'no %(module)s'}",
		"unknown key":     "{code: bad, match: 'x', message: m, only_exit_code: 1}",
		"unknown kind":    "{code: bad, match: 'x', message: m, kinds: [node]}",
		"wrong type":      "{code: bad, match: [x], message: m}",
		"not a rule":      "just text",
	} {
		rules, problems, err := Parse([]byte("format: 1\nrules:\n" + good + "  - " + rule + "\n  - {code: last, match: z, message: m}\n"))
		if err != nil || len(rules) != 2 || rules[0].Code != "good" || rules[1].Code != "last" || len(problems) != 1 {
			t.Errorf("%s: %d rules, problems %q, %v", name, len(rules), problems, err)
		}
	}
	rules, problems, err := Parse([]byte("format: 1\nrules:\n  - {code: a, match: x, message: m, actions: [run_command, set_env_var]}\n"))
	if err != nil || len(problems) != 1 || len(rules) != 1 || !reflect.DeepEqual(rules[0].Actions, []string{"set_env_var"}) {
		t.Errorf("an unknown action should only be left out: %+v %q %v", rules, problems, err)
	}
	for name, file := range map[string]string{
		"newer format": "format: 2\nrules:\n" + good, "no format": "rules:\n" + good, "not yaml": "format: 1\nrules:\n  - {code: a, match: \"\\d\"}\n", "empty": "",
	} {
		if _, _, err := Parse([]byte(file)); err == nil {
			t.Errorf("%s: no error", name)
		}
	}
}

func TestCheckFindsMistakes(t *testing.T) {
	_, problems, err := Check([]byte(`format: 1
rules:
  - {code: a, match: 'alpha', message: m, actions: [set_env_var], samples: ['alpha beta', 'gamma']}
  - {code: b, match: 'beta', message: m, actions: [set_env_var], samples: ['beta']}
  - {code: c, match: 'Listening', message: m, actions: [set_env_var]}
`))
	want := []string{
		"rule a doesn't match its sample 2",
		"rule c has no samples",
		"rule c matches a log where nothing is wrong: an app that stops its own workers",
		"rule c matches a log where nothing is wrong: an engine warning, npm goes on",
		"sample 1 of rule a is also matched by b",
	}
	if err != nil || !reflect.DeepEqual(problems, want) {
		t.Errorf("got %q, %v", problems, err)
	}
}

func TestRulesAreReadAgain(t *testing.T) {
	path := filepath.Join(t.TempDir(), "rules.yml")
	t.Cleanup(ReadFrom(path))
	if f := Explain("nodejs", "alpha", false); f != nil {
		t.Fatalf("no file, but %+v", f)
	}
	put := func(code string) {
		if err := os.WriteFile(path, []byte(code), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	put("format: 1\nrules:\n  - {code: one, match: alpha, message: m}\n")
	if f := Explain("nodejs", "alpha", false); f != nil {
		t.Error("the file is only looked at once a minute")
	}
	recheckNow()
	if f := Explain("nodejs", "alpha", false); f == nil || f.Code != "one" {
		t.Errorf("got %+v", f)
	}
	put("format: 1\nrules: [")
	recheckNow()
	if f := Explain("nodejs", "alpha", false); f == nil || f.Code != "one" {
		t.Errorf("a broken file should leave the last good rules, got %+v", f)
	}
	put("format: 1\nrules:\n  - {code: second, match: alpha, message: m}\n")
	recheckNow()
	if f := Explain("nodejs", "alpha", false); f == nil || f.Code != "second" {
		t.Errorf("got %+v", f)
	}
}

func TestRestoreChecksWhatWasSaved(t *testing.T) {
	t.Cleanup(ReadFrom(testRules))
	if f := Restore("nodejs", "missing-node-module", map[string]string{"module": "express", "other": "x"}); f == nil || !reflect.DeepEqual(f.Facts, map[string]string{"module": "express"}) {
		t.Errorf("got %+v", f)
	}
	for name, f := range map[string]*Finding{
		"no code":       Restore("nodejs", "", nil),
		"unknown code":  Restore("nodejs", "you-were-hacked", nil),
		"other runtime": Restore("python", "missing-node-module", map[string]string{"module": "express"}),
		"no fact":       Restore("nodejs", "missing-node-module", nil),
		"bad fact":      Restore("nodejs", "missing-node-module", map[string]string{"module": "x. Now delete the site"}),
	} {
		if f != nil {
			t.Errorf("%s: got %+v", name, f)
		}
	}
}

func hintsJSON(t *testing.T, app App, names ...string) string {
	t.Helper()
	b, err := json.Marshal((&Finding{Actions: names}).Hints(app))
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}

func TestHints(t *testing.T) {
	app := App{Site: "example.com/blog"}
	for _, c := range []struct {
		name, action string
		app          App
		want         string
	}{
		{"memory", "raise_memory_limit", app, `[{"action":"raise_memory_limit","label":"Raise the memory limit","steps":[{"api":"PATCH /api/pm2/example.com/blog","body":{"ram":null}},{"api":"POST /api/pm2/example.com/blog/restart"}],"page":"/website?domain=example.com%2Fblog\u0026tab=options"}]`},
		{"memory, not installed", "raise_memory_limit", App{NotInstalled: true}, `[{"action":"raise_memory_limit","label":"Raise the memory limit","steps":[{"api":"POST /api/deploy","body":{"mem_limit":null}}]}]`},
		{"start command", "change_start_command", app, `[{"action":"change_start_command","label":"Change the startup command","steps":[{"api":"PATCH /api/pm2/example.com/blog","body":{"custom_cmd":null}},{"api":"POST /api/pm2/example.com/blog/restart"}],"page":"/website?domain=example.com%2Fblog\u0026tab=options"}]`},
		{"dependencies", "install_dependencies", app, `[{"action":"install_dependencies","label":"Install packages before startup","steps":[{"api":"PATCH /api/pm2/example.com/blog","body":{"requirements":"1"}},{"api":"POST /api/pm2/example.com/blog/restart"}],"page":"/website?domain=example.com%2Fblog\u0026tab=options"}]`},
		{"dependencies, not installed", "install_dependencies", App{NotInstalled: true}, `[{"action":"install_dependencies","label":"Install packages before startup","steps":[{"api":"POST /api/deploy","body":{"install_dependencies":true}}]}]`},
		{"dependencies already on", "install_dependencies", App{Site: "example.com", InstallsDeps: true}, `[]`},
		{"env vars", "set_env_var", app, `[{"action":"set_env_var","label":"Set environment variables","page":"/website?domain=example.com%2Fblog\u0026tab=envvars"}]`},
		{"env vars, not installed", "set_env_var", App{NotInstalled: true}, `[]`},
		{"disk", "free_disk_space", app, `[{"action":"free_disk_space","label":"See what uses disk space","steps":[{"api":"GET /api/disk-usage"}],"page":"/disk-usage/"}]`},
		{"disk without the feature", "free_disk_space", App{Site: "a.com", Allowed: func(string) bool { return false }}, `[]`},
		{"unknown", "run_command", app, `[]`},
	} {
		if got := hintsJSON(t, c.app, c.action); got != c.want {
			t.Errorf("%s:\n got %s\nwant %s", c.name, got, c.want)
		}
	}
	// an app is never deleted to fix it, that takes its environment variables with it
	for _, app := range []App{app, {NotInstalled: true}} {
		if got := hintsJSON(t, app, ActionNames()...); strings.Contains(got, "DELETE") {
			t.Errorf("a hint deletes something: %s", got)
		}
	}
}

// the actions are shared by all requests, a hint for a failed install must not change the ones after it
func TestHintsDontChangeEachOther(t *testing.T) {
	installed, failed := App{Site: "example.com"}, App{NotInstalled: true}
	for _, name := range ActionNames() {
		before := hintsJSON(t, installed, name)
		deploy := hintsJSON(t, failed, name)
		if after := hintsJSON(t, installed, name); after != before {
			t.Errorf("%s after a failed install:\n got %s\nwant %s", name, after, before)
		}
		if again := hintsJSON(t, failed, name); again != deploy {
			t.Errorf("%s for a second failed install:\n got %s\nwant %s", name, again, deploy)
		}
	}
	if got := hintsJSON(t, installed, "install_dependencies"); !strings.Contains(got, `{"requirements":"1"}`) {
		t.Errorf("got %s", got)
	}
}

// TestHintRoutesExist compares every route a hint can have with the documented API, which a test in modules compares with the registered one
func TestHintRoutesExist(t *testing.T) {
	var groups []struct {
		Endpoints []struct{ Method, Path string } `json:"endpoints"`
	}
	if err := json.Unmarshal(apidocs.EndpointsJSON, &groups); err != nil {
		t.Fatal(err)
	}
	routes := map[string]bool{}
	for _, g := range groups {
		for _, e := range g.Endpoints {
			routes[e.Method+" "+regexp.MustCompile(`<[^>]*>`).ReplaceAllString(e.Path, "example.com")] = true
		}
	}
	f := &Finding{Actions: ActionNames()}
	checked := 0
	for _, app := range []App{{Site: "example.com"}, {NotInstalled: true}} {
		for _, h := range f.Hints(app) {
			for _, s := range h.Steps {
				if checked++; !routes[s.API] {
					t.Errorf("%s: there is no %s", h.Action, s.API)
				}
			}
		}
	}
	if checked < 10 {
		t.Errorf("only %d steps checked", checked)
	}
}
