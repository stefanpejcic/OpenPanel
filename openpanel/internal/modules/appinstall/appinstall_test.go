package appinstall

import (
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/core/appdeploy"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/websites"
	"gopkg.in/yaml.v3"
)

func TestComposeServiceIndent(t *testing.T) {
	cases := map[string]struct {
		lines []string
		want  int
	}{
		"fresh vendored file, 2-space services": {
			lines: []string{"\n", "  openlitespeed:\n", "    image: x\n"},
			want:  2,
		},
		"post-SaveCompose file, 4-space services": {
			lines: []string{"    openlitespeed:\n", "        image: x\n"},
			want:  4,
		},
		"blank lines before the first service key are skipped": {
			lines: []string{"\n", "\n", "  openlitespeed:\n"},
			want:  2,
		},
		"no service lines falls back to the vendored default": {
			lines: []string{"\n"},
			want:  vendoredComposeServiceIndent,
		},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			if got := composeServiceIndent(tc.lines); got != tc.want {
				t.Errorf("composeServiceIndent(%q) = %d, want %d", tc.lines, got, tc.want)
			}
		})
	}
}

func TestIndentComposeService(t *testing.T) {
	template := "  myapp:\n    image: node\n    ports:\n      - 3000\n"

	t.Run("matches a fresh 2-space file: no extra indent added", func(t *testing.T) {
		got := indentComposeService(template, 2)
		if got != template {
			t.Errorf("got:\n%s\nwant unchanged:\n%s", got, template)
		}
	})

	t.Run("matches a post-SaveCompose 4-space file: shifted by 2", func(t *testing.T) {
		got := indentComposeService(template, 4)
		want := "    myapp:\n      image: node\n      ports:\n        - 3000\n"
		if got != want {
			t.Errorf("got:\n%s\nwant:\n%s", got, want)
		}
	})
}

// reproduces the live bug: a vendored 2-space compose file got a new service unconditionally pushed to 4 spaces, sitting deeper than its siblings - invalid YAML, which broke every fresh install. Assert the merged result actually parses with both services as siblings.
func TestComposeServiceInsertProducesValidYAML(t *testing.T) {
	existing := "services:\n\n  openlitespeed:\n    image: openlitespeed\n    networks:\n      - www\n"
	composeLines := strings.SplitAfter(existing, "\n")

	insertPosition := -1
	for i, line := range composeLines {
		if strings.HasPrefix(line, "services:") {
			insertPosition = i + 1
			break
		}
	}
	if insertPosition == -1 {
		t.Fatal("services: not found in fixture")
	}

	newService := "  myapp:\n    image: node:25.9.0\n    ports:\n      - \"3000\"\n"
	indented := indentComposeService(newService, composeServiceIndent(composeLines[insertPosition:]))

	newLines := make([]string, 0, len(composeLines)+1)
	newLines = append(newLines, composeLines[:insertPosition]...)
	newLines = append(newLines, "\n"+indented+"\n")
	newLines = append(newLines, composeLines[insertPosition:]...)
	merged := strings.Join(newLines, "")

	var parsed map[string]any
	if err := yaml.Unmarshal([]byte(merged), &parsed); err != nil {
		t.Fatalf("merged compose file is not valid YAML: %v\n%s", err, merged)
	}
	services, _ := parsed["services"].(map[string]any)
	if _, ok := services["openlitespeed"]; !ok {
		t.Errorf("expected existing service preserved, got services: %v", services)
	}
	if _, ok := services["myapp"]; !ok {
		t.Errorf("expected new service inserted as a sibling, got services: %v", services)
	}
}

func TestIsValidServiceName(t *testing.T) {
	cases := map[string]bool{
		"myapp": true, "My_App-1": true, "": false, "with space": false, "slash/here": false,
	}
	for in, want := range cases {
		if got := isValidServiceName(in); got != want {
			t.Errorf("isValidServiceName(%q) = %v, want %v", in, got, want)
		}
	}
}

func TestIsValidSubdirectory(t *testing.T) {
	cases := map[string]bool{
		"": true, "app": true, "sub/dir": true, "../etc": false, "/abs": false,
	}
	for in, want := range cases {
		if got := cmsapp.IsValidSubdirectory(in); got != want {
			t.Errorf("isValidSubdirectory(%q) = %v, want %v", in, got, want)
		}
	}
}

func TestIsValidVersion(t *testing.T) {
	cases := map[string]bool{
		"3.10": true, "18": true, "1.2.3": true, "latest": false, "3.x": false, "": false,
	}
	for in, want := range cases {
		if got := isValidVersion(in); got != want {
			t.Errorf("isValidVersion(%q) = %v, want %v", in, got, want)
		}
	}
}

func TestIsValidStartupFile(t *testing.T) {
	cases := map[string]bool{
		"/var/www/html/app.py":        true,
		"/var/www/html/sub/index.js":  true,
		"/var/www/html/app.exe":       false,
		"/etc/passwd":                 false,
		"/var/www/html/../etc/app.py": false,
	}
	for in, want := range cases {
		if got := isValidStartupFile(in); got != want {
			t.Errorf("isValidStartupFile(%q) = %v, want %v", in, got, want)
		}
	}
}

func TestIsValidCustomCommand(t *testing.T) {
	cases := map[string]bool{
		"gunicorn app:app": true, "../evil": false, "line1\nline2": false,
	}
	for in, want := range cases {
		if got := isValidCustomCommand(in); got != want {
			t.Errorf("isValidCustomCommand(%q) = %v, want %v", in, got, want)
		}
	}
}

func TestGetValidatedFloat(t *testing.T) {
	if v := getValidatedFloat("2.5", "1.0"); v != 2.5 {
		t.Errorf("got %v, want 2.5", v)
	}
	if v := getValidatedFloat("-1", "1.0"); v != 1.0 {
		t.Errorf("got %v, want 1.0 (default on invalid)", v)
	}
	if v := getValidatedFloat("not-a-number", "0.5"); v != 0.5 {
		t.Errorf("got %v, want 0.5 (default on invalid)", v)
	}
}

func TestGetValidatedInt(t *testing.T) {
	if v := getValidatedInt("250", "100"); v != 250 {
		t.Errorf("got %v, want 250", v)
	}
	if v := getValidatedInt("-1", "100"); v != 100 {
		t.Errorf("got %v, want 100 (default on invalid)", v)
	}
	if v := getValidatedInt("not-a-number", "50"); v != 50 {
		t.Errorf("got %v, want 50 (default on invalid)", v)
	}
}

func TestBuildAppRunCommand(t *testing.T) {
	cases := []struct {
		kind                                               Kind
		requirements, customCmd, startupFile, gitURL, want string
	}{
		{Python, "1", "", "", "", "pip install -r requirements.txt && python app.py"},
		{Python, "", "", "app/main.py", "", "python app/main.py"},
		{Python, "", "gunicorn app:app", "main.py", "", "gunicorn app:app"},
		{NodeJS, "1", "", "", "", "npm install && node index.js"},
		{NodeJS, "", "", "server.js", "", "node server.js"},
		{
			NodeJS, "1", "", "", "https://github.com/user/repo.git",
			"(command -v git >/dev/null 2>&1 || (apt-get update -qq && apt-get install -y -qq git)) && " +
				"(test -e .git || git init -q) && " +
				"(git remote set-url origin 'https://github.com/user/repo.git' 2>/dev/null || git remote add origin 'https://github.com/user/repo.git') && " +
				appdeploy.StartCheck + " && " +
				"npm install && node index.js",
		},
		{Ruby, "1", "", "", "", "bundle install && ruby app.rb"},
		{Ruby, "", "", "server.rb", "", "ruby server.rb"},
		{Java, "1", "", "", "", websites.MavenInstallCmd + " && java Main.java"},
		{Java, "", "", "App.java", "", "java App.java"},
		{DotNet, "1", "", "/var/www/html/example.com/out/Hello.dll", "", "dotnet publish -c Release -o out && dotnet /var/www/html/example.com/out/Hello.dll"},
		{DotNet, "", "", "", "", "dotnet App.dll"},
	}
	for _, c := range cases {
		if got := buildAppRunCommand(c.kind, c.requirements, c.customCmd, c.startupFile, c.gitURL); got != c.want {
			t.Errorf("buildAppRunCommand(%q,%q,%q,%q,%q) = %q, want %q", c.kind.PyOrNode, c.requirements, c.customCmd, c.startupFile, c.gitURL, got, c.want)
		}
	}
}

func TestIsValidGitURL(t *testing.T) {
	cases := map[string]bool{
		"":                                    true,
		"https://github.com/user/repo.git":    true,
		"https://token@github.com/user/r.git": true,
		"http://github.com/user/repo.git":     false,
		"git@github.com:user/repo.git":        false,
		"https://evil.com/x'; rm -rf /":       false,
		"https://has space.com/repo.git":      false,
	}
	for in, want := range cases {
		if got := isValidGitURL(in); got != want {
			t.Errorf("isValidGitURL(%q) = %v, want %v", in, got, want)
		}
	}
}

func TestNormalizeRequirements(t *testing.T) {
	cases := map[string]string{
		"1": "1", "on": "1", "true": "1", "yes": "1", "TRUE": "1",
		"": "", "0": "", "off": "", "no": "",
	}
	for in, want := range cases {
		if got := normalizeRequirements(in); got != want {
			t.Errorf("normalizeRequirements(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestFormatPyFloat(t *testing.T) {
	cases := map[float64]string{1.0: "1.0", 0.5: "0.5", 2.25: "2.25"}
	for in, want := range cases {
		if got := formatPyFloat(in); got != want {
			t.Errorf("formatPyFloat(%v) = %q, want %q", in, got, want)
		}
	}
}

func TestFlashAndRedirectAppXHRErrorIsNotASuccess(t *testing.T) {
	r := httptest.NewRequest(http.MethodPost, "/pm2/stop/app", nil)
	r.Header.Set("X-Requested-With", "XMLHttpRequest")
	w := httptest.NewRecorder()

	// the xhr error branch returns before touching the session, so no app is needed
	flashAndRedirectApp(nil, w, r, "error", "Failed to stop container 'app'", "/website?domain=x")

	if w.Code < 400 {
		t.Fatalf("status = %d, want an error status so the button doesn't report success", w.Code)
	}
	if !strings.Contains(w.Body.String(), "Failed to stop container") {
		t.Fatalf("body = %q, want the error message", w.Body.String())
	}
}

// the Maven step lands inside the compose template's sh -c "...", where compose would expand a $ and a quote would end the string
func TestMavenInstallCmdFitsComposeCommand(t *testing.T) {
	if strings.ContainsAny(websites.MavenInstallCmd, "$\"`\\\n") {
		t.Errorf("MavenInstallCmd has a character that breaks sh -c \"...\" in docker-compose.yml: %q", websites.MavenInstallCmd)
	}
	if !strings.Contains(websites.MavenInstallCmd, "mvn install") || !strings.Contains(websites.MavenInstallCmd, "./mvnw install") {
		t.Errorf("MavenInstallCmd should run ./mvnw or mvn install: %q", websites.MavenInstallCmd)
	}
}

// https://github.com/stefanpejcic/OpenPanel/issues/1522
func TestStartCommandFollowsTheGitURL(t *testing.T) {
	if _, err := exec.LookPath("git"); err != nil {
		t.Skip("no git")
	}
	sh := func(dir, script string) string {
		t.Helper()
		cmd := exec.Command("sh", "-c", script)
		cmd.Dir = dir
		cmd.Env = append(os.Environ(), "GIT_CONFIG_GLOBAL=/dev/null", "GIT_AUTHOR_NAME=t", "GIT_AUTHOR_EMAIL=t@example.com", "GIT_COMMITTER_NAME=t", "GIT_COMMITTER_EMAIL=t@example.com")
		out, err := cmd.CombinedOutput()
		if err != nil {
			t.Fatalf("%s: %v %s", script, err, out)
		}
		return strings.TrimSpace(string(out))
	}
	repo := func(name string) string {
		dir := t.TempDir()
		sh(dir, "git init -q && echo "+name+" > app.txt && git add . && git commit -qm "+name)
		return dir
	}
	site, first, second := repo("site"), repo("first"), repo("second")
	app := filepath.Join(site, "app")
	if err := os.Mkdir(app, 0o755); err != nil {
		t.Fatal(err)
	}
	for _, r := range []struct{ url, want string }{{first, "first"}, {second, "second"}, {second, "second"}} {
		sh(app, gitBootstrapCmd(r.url)+"true")
		if got := sh(app, "cat app.txt"); got != r.want {
			t.Errorf("the app runs %q, want %q", got, r.want)
		}
	}
	// the site around the app has its own repo
	if got := sh(site, "cat app.txt; git remote"); got != "site" {
		t.Errorf("the site's own repo was changed: %q", got)
	}
}
