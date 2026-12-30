package appinstall

import (
	"context"
	"errors"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/git"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// fileOnlyPlan is for repos without a manifest, the first file that usually starts such an app
func fileOnlyPlan(appType, dir string, port int, candidates []string) *StackPlan {
	for _, c := range candidates {
		if has(dir, c) {
			return &StackPlan{AppType: appType, Framework: appType, Port: port, StartupFile: "/var/www/html/" + c}
		}
	}
	return nil
}

// detectForKind is detectStackInDir for a form whose app type is already chosen, so a Django repo with a package.json still counts as Python
func detectForKind(dir string, kind Kind) (*StackPlan, error) {
	var plan *StackPlan
	switch kind.AppType {
	case NodeJS.AppType:
		if has(dir, "package.json") {
			p, err := detectNode(dir)
			if err != nil {
				return nil, plainError(err)
			}
			plan = withPlainBuild(p)
		} else {
			plan = fileOnlyPlan(kind.AppType, dir, deployNodePort, nodeEntryCandidates)
		}
	case Python.AppType:
		if has(dir, "manage.py") || has(dir, "requirements.txt") || has(dir, "pyproject.toml") {
			plan = detectPython(dir)
		} else {
			plan = fileOnlyPlan(kind.AppType, dir, deployPythonPort, pythonEntryCandidates)
		}
	case Ruby.AppType:
		if has(dir, "Gemfile") {
			plan = detectRuby(dir)
		} else {
			plan = fileOnlyPlan(kind.AppType, dir, deployRubyPort, rubyEntryCandidates)
		}
	case Java.AppType:
		plan = fileOnlyPlan(kind.AppType, dir, deployJavaPort, javaEntryCandidates)
		if has(dir, "pom.xml") {
			maven := detectJava(dir)
			if maven.StartCmd == "" && plan != nil {
				maven.StartupFile = plan.StartupFile
			}
			plan = maven
		}
	case DotNet.AppType:
		if rootCsproj(dir) != "" {
			plan = detectDotNet(dir)
		}
	}
	other, otherErr := detectStackInDir(dir)
	if plan == nil && kind.AppType == NodeJS.AppType && otherErr == nil && other.Framework == "static" {
		plan = other
	}
	if plan == nil {
		if otherErr == nil && other.AppType != kind.AppType {
			if k, ok := kindByAppType(other.AppType); ok && other.Framework != "static" {
				return nil, errors.New("This looks like a " + k.label() + " application, use that install form for it.")
			}
		}
		return nil, errors.New("Nothing to start was found at the top of this repository, fill in the startup file or command by hand.")
	}
	// it goes into a double quoted sh -c in the compose file
	if strings.ContainsAny(plan.StartCmd, "\"'\\`$") {
		plan.StartCmd = ""
	}
	return plan, nil
}

// plainError drops the "unsupported stack" line errors.Join puts first
func plainError(err error) error {
	msg := err.Error()
	return errors.New(msg[strings.LastIndexByte(msg, '\n')+1:])
}

// withPlainBuild builds on every start: the Git page copies the files without .git, so buildOnce has no commit to compare
func withPlainBuild(plan *StackPlan) *StackPlan {
	const build = "npm run build"
	if !strings.Contains(plan.StartCmd, buildOnce(build)) {
		return plan
	}
	plan.StartCmd = strings.Replace(plan.StartCmd, buildOnce(build), build, 1)
	for i, note := range plan.Notes {
		if strings.HasPrefix(note, build+" only runs") {
			plan.Notes[i] = build + " runs on every start."
		}
	}
	return plan
}

// repoFiles is git.AccountFiles, or a fake in tests
type repoFiles interface {
	List(ctx context.Context, dir string) ([]git.RepoEntry, error)
	Read(ctx context.Context, name string) ([]byte, error)
}

// files the detection only looks for, and files it reads
var (
	detectNames = slices.Concat([]string{"package-lock.json", "npm-shrinkwrap.json", "Gemfile", "config.ru", "index.html", "Dockerfile", "docker-compose.yml", "compose.yml"},
		nodeEntryCandidates, rubyEntryCandidates, javaEntryCandidates)
	detectReads = slices.Concat([]string{"package.json", "requirements.txt", "pyproject.toml", "pom.xml"}, pythonEntryCandidates)
)

// fetchForDetect puts the few files the detection needs into a temp dir the caller removes, the ones it only looks for stay empty
func fetchForDetect(ctx context.Context, src repoFiles) (string, error) {
	entries, err := src.List(ctx, "")
	if err != nil {
		return "", err
	}
	dir, err := os.MkdirTemp("", "opdeploy-*")
	if err != nil {
		return "", err
	}
	var (
		wg       sync.WaitGroup
		mu       sync.Mutex
		firstErr error
		csproj   bool
	)
	fail := func(err error) {
		mu.Lock()
		defer mu.Unlock()
		if firstErr == nil {
			firstErr = err
		}
	}
	put := func(name string, data []byte) {
		if err := os.WriteFile(filepath.Join(dir, name), data, 0o600); err != nil {
			fail(err)
		}
	}
	gemfile := slices.ContainsFunc(entries, func(e git.RepoEntry) bool { return e.Name == "Gemfile" })
	for _, e := range entries {
		if e.Type == "dir" {
			// only Rails is recognised by a file in a folder
			if gemfile && (e.Name == "bin" || e.Name == "config") {
				wg.Go(func() {
					sub, err := src.List(ctx, e.Name)
					if err != nil {
						fail(err)
						return
					}
					for _, s := range sub {
						if s.Name == "rails" || s.Name == "application.rb" {
							if err := os.MkdirAll(filepath.Join(dir, e.Name), 0o700); err != nil {
								fail(err)
								return
							}
							put(filepath.Join(e.Name, s.Name), nil)
						}
					}
				})
			}
			continue
		}
		read := slices.Contains(detectReads, e.Name)
		if !csproj && strings.HasSuffix(e.Name, ".csproj") && filepath.Base(e.Name) == e.Name {
			csproj, read = true, true
		}
		switch {
		case read && e.Size <= maxDetectFile:
			wg.Go(func() {
				data, err := src.Read(ctx, e.Name)
				if err != nil {
					fail(err)
					return
				}
				put(e.Name, data)
			})
		case read || slices.Contains(detectNames, e.Name):
			put(e.Name, nil)
		}
	}
	wg.Wait()
	if firstErr != nil {
		_ = tenantfs.RemoveAll(dir)
		return "", firstErr
	}
	return dir, nil
}

// HandleDetectGithubApp tells the install form how to run a repository picked from a connected account
func HandleDetectGithubApp(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	_, _, userContext, err := auth.Injected(a, r)
	if err != nil || userContext == "" {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": "internal error"})
		return
	}
	kind, ok := kindByAppType(r.FormValue("app_type"))
	if !ok {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "Invalid app type.")})
		return
	}
	branch := strings.TrimSpace(r.FormValue("branch"))
	if !git.ValidBranch(branch) {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "Invalid branch name.")})
		return
	}
	dir := ""
	src, err := git.OpenAccountRepo(userContext, r.FormValue("account"), strings.TrimSpace(r.FormValue("github_repo")), branch)
	if err == nil {
		dir, err = fetchForDetect(r.Context(), src)
	}
	if err != nil {
		web.WriteJSON(w, http.StatusOK, map[string]string{"error": web.Tr(a, r, "Could not read repository: %(error)s", "error", err.Error())})
		return
	}
	defer tenantfs.RemoveAll(dir)
	plan, err := detectForKind(dir, kind)
	if err != nil {
		web.WriteJSON(w, http.StatusOK, map[string]string{"error": web.Tr(a, r, err.Error())})
		return
	}
	web.WriteJSON(w, http.StatusOK, plan)
}
