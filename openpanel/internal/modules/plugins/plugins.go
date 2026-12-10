// Package plugins serves the folders in /etc/openpanel/openpanel/plugins: their pages inside the panel layout, their static files and the actions they run in the user's own containers.
package plugins

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// PageData is what a plugin template gets, the usual layout plus the plugin and the page being shown
type PageData struct {
	web.LayoutData
	Plugin *web.Plugin
	Page   web.PluginPage
}

// outputMax caps what an action may print, the rest is cut off
const outputMax = 1 << 20

// staticCSP keeps a plugin's svg or html from running as its own page if someone opens it directly
const staticCSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox"

// Register wires one plugin's routes, gated on its name like a module
func Register(mux *http.ServeMux, a *appctx.App, p *web.Plugin) {
	gate := auth.RequireLogin(a, p.Name)
	root := "/plugins/" + p.Name
	mux.Handle("GET "+root, gate(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { servePage(a, w, r, p, p.Pages[0]) })))
	mux.Handle("GET "+root+"/{page}", gate(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		pg, ok := p.PageBySlug(r.PathValue("page"))
		if !ok || pg.Slug == p.Pages[0].Slug {
			http.NotFound(w, r)
			return
		}
		servePage(a, w, r, p, pg)
	})))
	mux.Handle("GET "+root+"/static/{path...}", gate(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		serveFile(w, r, filepath.Join(p.Dir, "static"), r.PathValue("path"))
	})))
	// the sidebar shows the icon to users who could only upgrade into the plugin too
	mux.Handle("GET "+root+"/icon.svg", auth.RequireLogin(a)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		serveFile(w, r, filepath.Join(p.Dir, "static"), "icon.svg")
	})))
	mux.Handle("POST "+root+"/action/{action}", gate(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { runAction(a, w, r, p) })))
}

func servePage(a *appctx.App, w http.ResponseWriter, r *http.Request, p *web.Plugin, pg web.PluginPage) {
	layout, _, err := web.BuildLayoutData(a, w, r, pg.Label)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	_ = web.RenderPluginPage(w, http.StatusOK, PageData{LayoutData: layout, Plugin: p, Page: pg}, p, pg.Slug)
}

// serveFile serves rel from dir, never a folder or anything outside it
func serveFile(w http.ResponseWriter, r *http.Request, dir, rel string) {
	if !fs.ValidPath(rel) || rel == "." {
		http.NotFound(w, r)
		return
	}
	f, err := os.DirFS(dir).Open(rel)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil || info.IsDir() {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Security-Policy", staticCSP)
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cache-Control", "private, max-age=3600")
	rs, ok := f.(io.ReadSeeker)
	if !ok {
		http.NotFound(w, r)
		return
	}
	http.ServeContent(w, r, info.Name(), info.ModTime(), rs)
}

type actionResult struct {
	OK       bool   `json:"ok"`
	ExitCode int    `json:"exit_code"`
	Output   string `json:"output"`
	JSON     any    `json:"json,omitempty"`
	Error    string `json:"error,omitempty"`
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

// runAction runs one actions.json entry with podman exec in the user's own container, never in the panel or on the host
func runAction(a *appctx.App, w http.ResponseWriter, r *http.Request, p *web.Plugin) {
	name := r.PathValue("action")
	action, ok := p.Actions[name]
	if !ok {
		writeJSON(w, http.StatusNotFound, actionResult{Error: "Unknown action."})
		return
	}
	_, username, userContext, err := auth.Injected(a, r)
	if err != nil || username == "" {
		writeJSON(w, http.StatusInternalServerError, actionResult{Error: "internal error"})
		return
	}
	// the root podman holds every account's and the server's own containers
	if podmanmanager.IsRootContext(userContext) {
		writeJSON(w, http.StatusForbidden, actionResult{Error: "Plugin actions are not available on this account."})
		return
	}
	if err := r.ParseForm(); err != nil {
		writeJSON(w, http.StatusBadRequest, actionResult{Error: "Bad request."})
		return
	}
	cmd, workdir, err := action.Args(r.PostForm, username)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, actionResult{Error: err.Error()})
		return
	}
	service := resolveService(userContext, action.Service)
	if !podmanmanager.ValidName(service) || !docker.IsOwnComposeService(r.Context(), userContext, service) {
		writeJSON(w, http.StatusConflict, actionResult{Error: fmt.Sprintf("Service %s is not running on this account.", service)})
		return
	}

	res := execAction(r.Context(), userContext, service, workdir, cmd, action)
	_ = logger.RecordUserAction(a.Config, username, fmt.Sprintf("ran plugin %s action %s", p.Name, name), reqip.ClientIP(r))
	writeJSON(w, http.StatusOK, res)
}

// envValue reads the account's .env, swapped in tests
var envValue = docker.GetEnvValue

// resolveService turns {php}, {webserver} and {mysql} into the container the account uses now
func resolveService(userContext, service string) string {
	env := func(k string) string { v, _ := envValue(userContext, k); return v }
	switch service {
	case "{php}":
		if v := env("DEFAULT_PHP_VERSION"); v != "" {
			return "php-fpm-" + v
		}
		return ""
	case "{webserver}":
		return env("WEB_SERVER")
	case "{mysql}":
		if v := env("MYSQL_TYPE"); v != "" {
			return v
		}
		return "mysql"
	}
	return service
}

// execRun is swapped in tests
var execRun = func(c *exec.Cmd) error { return c.Run() }

func execAction(ctx context.Context, userContext, service, workdir string, cmd []string, action web.PluginAction) actionResult {
	ctx, cancel := context.WithTimeout(ctx, action.TimeoutDuration())
	defer cancel()
	args := []string{"exec"}
	if workdir != "" {
		args = append(args, "-w", workdir)
	}
	args = append(append(args, service), cmd...)
	c := podmanmanager.Command(ctx, userContext, podmanmanager.PodmanArgv(userContext, args...))
	var out capped
	c.Stdout, c.Stderr = &out, &out
	err := execRun(c)
	res := actionResult{Output: out.String()}
	var exitErr *exec.ExitError
	switch {
	case err == nil:
		res.OK = true
	case errors.As(err, &exitErr):
		res.ExitCode = exitErr.ExitCode()
	default:
		res.ExitCode = -1
	}
	if ctx.Err() == context.DeadlineExceeded {
		res.OK, res.Error = false, fmt.Sprintf("Stopped after %d seconds.", action.Timeout)
	}
	if trimmed := bytes.TrimSpace(out.Bytes()); res.OK && len(trimmed) > 0 && (trimmed[0] == '{' || trimmed[0] == '[') {
		var v any
		if json.Unmarshal(trimmed, &v) == nil {
			res.JSON = v
		}
	}
	if !res.OK && res.Error == "" {
		log.Printf("PLUGIN - %s in %s exited %d", strings.Join(cmd, " "), service, res.ExitCode)
	}
	return res
}

// capped keeps the first outputMax bytes and drops the rest
type capped struct{ bytes.Buffer }

func (c *capped) Write(b []byte) (int, error) {
	if room := outputMax - c.Len(); room > 0 {
		c.Buffer.Write(b[:min(len(b), room)])
	}
	return len(b), nil
}
