package appinstall

import (
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
)

func filesRepo(t *testing.T, files map[string]string) string {
	t.Helper()
	dir := t.TempDir()
	for name, body := range files {
		if err := os.WriteFile(filepath.Join(dir, name), []byte(body), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	return dir
}

func TestDetectForKind(t *testing.T) {
	next := `{"scripts":{"build":"next build","start":"next start"},"dependencies":{"next":"15"}}`
	csproj := `<Project><PropertyGroup><TargetFramework>net8.0</TargetFramework></PropertyGroup></Project>`
	tests := []struct {
		name      string
		kind      Kind
		files     map[string]string
		framework string
		cmd, file string
		install   bool
	}{
		{"next builds on every start", NodeJS, map[string]string{"package.json": next}, "next", "npm run build && HOST=0.0.0.0 PORT=3000 npm start", "", true},
		{"node file without package.json", NodeJS, map[string]string{"server.js": ""}, "nodejs", "", "/var/www/html/server.js", false},
		{"static files", NodeJS, map[string]string{"index.html": ""}, "static", "npx -y serve -l 3000 .", "", false},
		{"django with a package.json", Python, map[string]string{"package.json": next, "manage.py": "", "requirements.txt": "django"}, "django", "python manage.py migrate --noinput && python manage.py runserver 0.0.0.0:8000", "", true},
		{"python file only", Python, map[string]string{"main.py": ""}, "python", "", "/var/www/html/main.py", false},
		{"ruby without Gemfile skips bundle", Ruby, map[string]string{"app.rb": ""}, "ruby", "", "/var/www/html/app.rb", false},
		{"rack", Ruby, map[string]string{"Gemfile": "", "config.ru": ""}, "rack", "bundle exec rackup -o 0.0.0.0 -p 3000", "", true},
		{"maven with a main file", Java, map[string]string{"pom.xml": "<project/>", "Main.java": ""}, "maven", "", "/var/www/html/Main.java", true},
		{"dotnet", DotNet, map[string]string{"Shop.csproj": csproj}, "aspnetcore", "dotnet out/Shop.dll", "", true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			plan, err := detectForKind(filesRepo(t, tt.files), tt.kind)
			if err != nil {
				t.Fatal(err)
			}
			if plan.Framework != tt.framework || plan.StartCmd != tt.cmd || plan.StartupFile != tt.file || plan.Install != tt.install || plan.AppType != tt.kind.AppType {
				t.Errorf("got %+v", plan)
			}
			if strings.Contains(strings.Join(plan.Notes, " "), "commit changed") {
				t.Errorf("note about commits, but there is no .git: %v", plan.Notes)
			}
		})
	}

	for _, tt := range []struct {
		name  string
		kind  Kind
		files map[string]string
		want  string
	}{
		{"wrong form", Python, map[string]string{"package.json": next}, "NodeJS"},
		{"nothing to run", Ruby, map[string]string{"README.md": ""}, "Nothing to start"},
		{"static files on the python form", Python, map[string]string{"index.html": ""}, "Nothing to start"},
	} {
		t.Run(tt.name, func(t *testing.T) {
			if _, err := detectForKind(filesRepo(t, tt.files), tt.kind); err == nil || !strings.Contains(err.Error(), tt.want) {
				t.Errorf("err = %v, want %q", err, tt.want)
			}
		})
	}

	// the entry name comes from the repo and ends up in a shell command
	plan, err := detectForKind(filesRepo(t, map[string]string{"package.json": `{"main":"a\";id;\".js"}`}), NodeJS)
	if err != nil || plan.StartCmd != "" {
		t.Errorf("unsafe entry kept: %+v, %v", plan, err)
	}
}

func TestInstallFormGitGuard(t *testing.T) {
	mgr := i18n.NewManager(t.TempDir(), nil)
	for _, kind := range []Kind{NodeJS, Python, Ruby, Java, DotNet} {
		for _, git := range []bool{true, false} {
			layout := baseLayout(mgr, "/"+kind.AppType+"/install")
			layout.UserAllowed["git"] = git
			w := httptest.NewRecorder()
			if err := installPage.Render(w, 200, InstallPageData{LayoutData: layout, Kind: kind, Display: displayFor(kind),
				Domains: []appctx.Domain{{DomainID: 1, DomainURL: "example.com", Docroot: "/var/www/html/example.com"}}}); err != nil {
				t.Fatal(err)
			}
			body := w.Body.String()
			for _, mark := range []string{`id="github_source"`, `id="git_repo_url"`, "js/git-repo-picker.js", `name="github_repo"`} {
				if strings.Contains(body, mark) != git {
					t.Errorf("%s, git allowed %v: %s shown = %v", kind.AppType, git, mark, !git)
				}
			}
		}
	}
}
