package appinstall

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

// scanVolume builds an account html volume under a temp home and returns its _data dir
func scanVolume(t *testing.T, files map[string]string) string {
	t.Helper()
	home := t.TempDir()
	t.Cleanup(tenantfs.SetHomeRootForTest(home))
	vol := filepath.Join(home, "acct", "docker-data", "volumes", "acct_html_data", "_data")
	if err := os.MkdirAll(vol, 0o755); err != nil {
		t.Fatal(err)
	}
	for name, body := range files {
		p := filepath.Join(vol, name)
		if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(p, []byte(body), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	return vol
}

func noneTaken(string) bool { return false }

func appBySite(apps []FoundApp, site string) *FoundApp {
	for i := range apps {
		if apps[i].Site == site {
			return &apps[i]
		}
	}
	return nil
}

const (
	nextPkg    = `{"name":"shop-front","scripts":{"build":"next build","start":"next start"},"dependencies":{"next":"15"},"engines":{"node":">=20.9"}}`
	expressPkg = `{"name":"api","main":"server.js","dependencies":{"express":"4"}}`
)

func TestFindNodeApps(t *testing.T) {
	vol := scanVolume(t, map[string]string{
		"example.com/package.json":                  expressPkg,
		"example.com/server.js":                     "",
		"example.org/index.html":                    "",
		"example.org/app/package.json":              nextPkg,
		"example.org/app/node_modules/x/index.js":   "",
		"example.org/node_modules/dep/package.json": expressPkg,
		"example.org/.hidden/package.json":          expressPkg,
		"example.org/MyApp/package.json":            expressPkg,
		"example.org/laravel/package.json":          `{"scripts":{"build":"vite build"},"devDependencies":{"vite":"5"}}`,
		"example.org/laravel/artisan":               "",
		"example.org/tracked/package.json":          expressPkg,
		"example.org/empty/package.json":            `{"name":"lib"}`,
		"example.org/deep/inner/package.json":       expressPkg,
		"example.org/blog/package.json":             expressPkg,
		"example.org/blog/index.js":                 "",
	})
	domains := []appctx.Domain{
		{DomainID: 1, DomainURL: "example.com", Docroot: "/var/www/html/example.com"},
		{DomainID: 2, DomainURL: "example.org", Docroot: "/var/www/html/example.org"},
		{DomainID: 3, DomainURL: "blog.example.org", Docroot: "/var/www/html/example.org/blog"},
		{DomainID: 4, DomainURL: "odd.example", Docroot: "/srv/elsewhere"},
	}
	tracked := map[string]string{"example.org/tracked": "nodejs"}

	apps := findNodeApps(vol, domains, tracked, noneTaken)

	wantSites := []string{"blog.example.org", "example.com", "example.org/app", "example.org/empty"}
	var got []string
	for _, a := range apps {
		got = append(got, a.Site)
	}
	if strings.Join(got, ",") != strings.Join(wantSites, ",") {
		t.Fatalf("sites = %v, want %v", got, wantSites)
	}

	root := appBySite(apps, "example.com")
	if root.Framework != "express" || root.StartupFile != "/var/www/html/example.com/server.js" || root.StartCmd != "HOST=0.0.0.0 PORT=3000 node server.js" {
		t.Errorf("root app = %+v", *root)
	}
	if root.DomainID != 1 || root.Subdirectory != "" || root.ServiceName != "example" || root.Name != "api" || root.Blocked != "" {
		t.Errorf("root app = %+v", *root)
	}

	next := appBySite(apps, "example.org/app")
	if next.Framework != "next" || next.Version != "20" || next.Port != 3000 || !next.Install {
		t.Errorf("next app = %+v", *next)
	}
	if next.StartCmd != buildUnlessBuilt("npm run build", ".next/BUILD_ID")+" && HOST=0.0.0.0 PORT=3000 npm start" || !strings.HasPrefix(next.StartCmd, "(([ -e .next/BUILD_ID ] && [ ! -e .op-rebuild ]) || (touch .op-rebuild && rm -f .op-build-failed && npm run build && rm -f .op-rebuild) || ") {
		t.Errorf("next start cmd = %q", next.StartCmd)
	}
	if next.Built || !strings.Contains(strings.Join(next.Notes, " "), "runs on the first start only") {
		t.Errorf("unbuilt next app: built = %v, notes = %v", next.Built, next.Notes)
	}
	if next.Subdirectory != "app" || next.Path != "/var/www/html/example.org/app" || next.ServiceName != "exampleapp" {
		t.Errorf("next app = %+v", *next)
	}
	if !isValidCustomCommand(next.StartCmd) || strings.Contains(strings.Join(next.Notes, " "), "commit changed") {
		t.Errorf("next cmd or notes not fit for the form: %q %v", next.StartCmd, next.Notes)
	}

	if empty := appBySite(apps, "example.org/empty"); empty.Blocked == "" || empty.StartCmd != "" || strings.Contains(empty.Blocked, "\n") {
		t.Errorf("app with nothing to start = %+v", *empty)
	}
	if sub := appBySite(apps, "blog.example.org"); sub.DomainID != 3 || sub.Subdirectory != "" {
		t.Errorf("nested docroot app = %+v", *sub)
	}
}

func TestFindNodeAppsGitFolderBuildsOnce(t *testing.T) {
	vol := scanVolume(t, map[string]string{
		"example.com/package.json": nextPkg,
		"example.com/.git/HEAD":    "ref: refs/heads/main",
	})
	apps := findNodeApps(vol, []appctx.Domain{{DomainID: 1, DomainURL: "example.com", Docroot: "/var/www/html/example.com"}}, nil, noneTaken)
	if len(apps) != 1 || apps[0].StartCmd != buildOnce("npm run build")+" && HOST=0.0.0.0 PORT=3000 npm start" {
		t.Fatalf("apps = %+v", apps)
	}
}

func TestFindNodeAppsBlockedLikeTheInstaller(t *testing.T) {
	vol := scanVolume(t, map[string]string{
		"example.com/package.json":     expressPkg,
		"example.com/server.js":        "",
		"example.org/api/package.json": expressPkg,
		"example.org/api/server.js":    "",
	})
	domains := []appctx.Domain{
		{DomainID: 1, DomainURL: "example.com", Docroot: "/var/www/html/example.com"},
		{DomainID: 2, DomainURL: "example.org", Docroot: "/var/www/html/example.org"},
	}
	tracked := map[string]string{"example.com/blog": "wordpress", "example.org": "python"}
	apps := findNodeApps(vol, domains, tracked, noneTaken)
	if len(apps) != 2 {
		t.Fatalf("apps = %+v", apps)
	}
	for _, a := range apps {
		if a.Blocked == "" || a.StartCmd == "" {
			t.Errorf("%s should be listed but blocked: %+v", a.Site, a)
		}
	}
}

func TestFindNodeAppsServiceNameAvoidsTakenOnes(t *testing.T) {
	vol := scanVolume(t, map[string]string{
		"example.com/package.json": expressPkg,
		"example.com/server.js":    "",
		"example.net/package.json": expressPkg,
		"example.net/server.js":    "",
	})
	domains := []appctx.Domain{
		{DomainID: 1, DomainURL: "example.com", Docroot: "/var/www/html/example.com"},
		{DomainID: 2, DomainURL: "example.net", Docroot: "/var/www/html/example.net"},
	}
	apps := findNodeApps(vol, domains, nil, func(name string) bool { return name == "example" })
	if len(apps) != 2 || apps[0].ServiceName != "example2" || apps[1].ServiceName != "example3" {
		t.Fatalf("service names = %q %q", apps[0].ServiceName, apps[1].ServiceName)
	}
	for _, a := range apps {
		if !deployServiceRE.MatchString(a.ServiceName) {
			t.Errorf("service name %q wouldn't pass the form", a.ServiceName)
		}
	}
}

func TestFindNodeAppsIgnoresSymlinksOutOfTheVolume(t *testing.T) {
	vol := scanVolume(t, map[string]string{"example.com/keep": ""})
	outside := t.TempDir()
	if err := os.WriteFile(filepath.Join(outside, "package.json"), []byte(expressPkg), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(outside, "server.js"), nil, 0o644); err != nil {
		t.Fatal(err)
	}
	// a linked manifest and a linked folder, both pointing outside the account volume
	if err := os.Symlink(filepath.Join(outside, "package.json"), filepath.Join(vol, "example.com", "package.json")); err != nil {
		t.Skip("symlinks not available:", err)
	}
	if err := os.Symlink(outside, filepath.Join(vol, "example.com", "linked")); err != nil {
		t.Fatal(err)
	}
	apps := findNodeApps(vol, []appctx.Domain{{DomainID: 1, DomainURL: "example.com", Docroot: "/var/www/html/example.com"}}, nil, noneTaken)
	if len(apps) != 0 {
		t.Fatalf("followed a symlink out of the volume: %+v", apps)
	}
}

func TestReadSmallSkipsBigFilesInVolumes(t *testing.T) {
	vol := scanVolume(t, map[string]string{"example.com/package.json": strings.Repeat(" ", readSmallLimit+1)})
	if got := readSmall(filepath.Join(vol, "example.com"), "package.json"); got != "" {
		t.Fatalf("read %d bytes of an oversized manifest", len(got))
	}
}

func TestFindNodeAppsUsesAnExistingBuild(t *testing.T) {
	vol := scanVolume(t, map[string]string{
		"example.com/package.json":    nextPkg,
		"example.com/.next/BUILD_ID":  "abc",
		"example.org/package.json":    `{"scripts":{"build":"vite build"},"devDependencies":{"vite":"5"}}`,
		"example.org/dist/index.html": "",
	})
	apps := findNodeApps(vol, []appctx.Domain{
		{DomainID: 1, DomainURL: "example.com", Docroot: "/var/www/html/example.com"},
		{DomainID: 2, DomainURL: "example.org", Docroot: "/var/www/html/example.org"},
	}, nil, noneTaken)
	if len(apps) != 2 {
		t.Fatalf("apps = %+v", apps)
	}
	for _, app := range apps {
		if !app.Built || !strings.Contains(strings.Join(app.Notes, " "), "An existing build was found and will be used.") {
			t.Errorf("%s: built = %v, notes = %v", app.Site, app.Built, app.Notes)
		}
	}
	if vite := appBySite(apps, "example.org"); !strings.HasPrefix(vite.StartCmd, "(([ -e dist ] && [ ! -e .op-rebuild ])") {
		t.Errorf("vite start cmd = %q", vite.StartCmd)
	}
}

func TestBuildUnlessBuiltIsSafeForComposeAndEnv(t *testing.T) {
	for _, framework := range []string{"next", "nuxt", "create-react-app", "sveltekit", "remix", "vite", "node"} {
		cmd := buildUnlessBuilt("npm run build", nodeBuildMarker(framework))
		// same rules as buildOnce, it sits inside double quotes in compose and .env
		if strings.ContainsAny(cmd, "$\"\\`\n") || strings.Contains(cmd, "..") || !isValidCustomCommand(cmd) {
			t.Errorf("%s: unsafe characters in %q", framework, cmd)
		}
		if strings.Count(cmd, "(") != strings.Count(cmd, ")") || !strings.Contains(cmd, rebuildFlag) {
			t.Errorf("%s: bad command %q", framework, cmd)
		}
	}
}

func TestWriteRebuildFlag(t *testing.T) {
	vol := scanVolume(t, map[string]string{"example.com/shop/package.json": nextPkg})
	cmd := buildUnlessBuilt("npm run build", ".next/BUILD_ID") + " && npm start"

	if err := writeRebuildFlag(vol, cmd, "/var/www/html/example.com/shop"); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(vol, "example.com", "shop", rebuildFlag)); err != nil {
		t.Errorf("flag not written: %v", err)
	}

	// a command without the build step would never clear the flag, and paths outside the html volume are refused
	for _, c := range []struct{ cmd, workdir string }{
		{"npm start", "/var/www/html/example.com/shop"},
		{cmd, "/var/www/html"},
		{cmd, "/etc"},
		{cmd, "/var/www/html/example.com/../../../../etc"},
	} {
		if err := writeRebuildFlag(vol, c.cmd, c.workdir); err == nil {
			t.Errorf("writeRebuildFlag(%q, %q) should fail", c.cmd, c.workdir)
		}
	}
}

func TestWriteRebuildFlagGitApp(t *testing.T) {
	vol := scanVolume(t, map[string]string{
		"example.com/package.json":  nextPkg,
		"example.com/.git/op-built": "abc",
	})
	cmd := buildOnce("npm run build") + " && npm start"
	if !CanRebuild(cmd) || CanRebuild("npm start") {
		t.Fatal("CanRebuild got the git command wrong")
	}
	if err := writeRebuildFlag(vol, cmd, "/var/www/html/example.com"); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(vol, "example.com", ".git", "op-built")); !os.IsNotExist(err) {
		t.Errorf("op-built should be gone, stat err = %v", err)
	}
	// a second Rebuild before the app started again finds nothing to remove, that's fine
	if err := writeRebuildFlag(vol, cmd, "/var/www/html/example.com"); err != nil {
		t.Errorf("second rebuild: %v", err)
	}
	if _, err := os.Stat(filepath.Join(vol, "example.com", rebuildFlag)); !os.IsNotExist(err) {
		t.Error("git apps shouldn't get the flag file")
	}
}

func TestFailedBuildHoldsTheContainer(t *testing.T) {
	for name, cmd := range map[string]string{
		"git":   buildOnce("npm run build"),
		"plain": buildUnlessBuilt("npm run build", "dist"),
	} {
		if !strings.HasSuffix(cmd, "|| "+buildFailedHold+")") {
			t.Errorf("%s: a failed build should end in the hold, got %q", name, cmd)
		}
	}
}

func TestBuildFailedIn(t *testing.T) {
	vol := scanVolume(t, map[string]string{
		"example.com/package.json":           nextPkg,
		"example.org/app/package.json":       nextPkg,
		"example.org/app/" + buildFailedFile: "",
	})
	if buildFailedIn(vol, "/var/www/html/example.com") {
		t.Error("app without the note reported as failed")
	}
	if !buildFailedIn(vol, "/var/www/html/example.org/app") {
		t.Error("failed build not reported")
	}
	for _, workdir := range []string{"", "/var/www/html", "/etc", "/var/www/html/example.org/app/../../../etc"} {
		if buildFailedIn(vol, workdir) {
			t.Errorf("buildFailedIn(%q) should be false", workdir)
		}
	}
}

func TestWaitForAppStopsOnAFailedBuild(t *testing.T) {
	oldState, oldFailed := containerStateFn, buildFailedFn
	defer func() { containerStateFn, buildFailedFn = oldState, oldFailed }()
	// what a failed build looks like from outside: the container idles as running and nothing listens
	containerStateFn = func(context.Context, string, string) string { return "created" }
	buildFailedFn = func(string, string, Kind) bool { return true }

	start := time.Now()
	h := waitForApp(context.Background(), "u", "x", "nodejs", 3000, time.Minute)
	if !h.BuildFailed || h.Listening {
		t.Errorf("health = %+v", h)
	}
	if time.Since(start) > 10*time.Second {
		t.Error("kept waiting on a build that already failed")
	}
}
