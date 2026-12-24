package appinstall

import (
	"context"
	"net/http"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/appdeploy"
	"gist.github.com/stefanpejcic/openpanel/internal/core/explain"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// failure is why an app didn't build or start, next to the log and never instead of it
type failure struct {
	Code    string         `json:"code"`
	Message string         `json:"message"`
	Hints   []explain.Hint `json:"hints"`
}

// newFailure puts a finding in the caller's language with the hints for this app, nil for no finding
func newFailure(a *appctx.App, r *http.Request, f *explain.Finding, app explain.App) *failure {
	if f == nil {
		return nil
	}
	app.Allowed = func(feature string) bool { return auth.CanUseFeature(a, r, feature) }
	hints := f.Hints(app)
	for i := range hints {
		hints[i].Label = web.Tr(a, r, hints[i].Label)
	}
	return &failure{Code: f.Code, Message: web.Tr(a, r, f.Message, f.KV()...), Hints: hints}
}

// installedApp is what the hints need about an app that has a site
func installedApp(userContext, service, site string, kind Kind) explain.App {
	prefix := strings.ToUpper(service) + "_" + kind.PyOrNode + "_"
	env := func(name string) string {
		v, _ := docker.GetEnvValue(userContext, prefix+name)
		return strings.Trim(v, `"`)
	}
	app := explain.App{Site: site, InstallsDeps: env("REQUIREMENTS") == "1", Keep: map[string]string{}}
	if u := env("GIT_URL"); isValidGitURL(u) {
		app.RepoURL = u
	}
	// the account can edit .env, so only values a deploy would take go into a hint
	if v := env("TAG"); v == "latest" || isValidVersion(v) {
		app.Keep["version"] = v
	}
	if v := strings.TrimSuffix(strings.ToUpper(env("RAM")), "G"); isPositiveNumber(v) {
		app.Keep["mem_limit"] = v
	}
	if v := env("CPU"); isPositiveNumber(v) {
		app.Keep["cpu_limit"] = v
	}
	return app
}

// outOfMemory is true when the container's last run was killed for memory. Podman keeps the flag for as long as the container exists, also through later crashes with another cause, and while it runs again there is no telling which crash set it, so only a container that is down with the exit code of a kill counts.
func outOfMemory(in *podmanmanager.Inspect) bool {
	return in.State.OOMKilled && !in.State.Running && in.State.ExitCode == 137
}

func killedForMemory(ctx context.Context, userContext, container string) bool {
	in, err := podmanmanager.InspectContainer(ctx, userContext, container)
	return err == nil && outOfMemory(in)
}

// failing says if an app needs explaining: not while it answers, a crash or two at boot is normal, and not while it may still be installing or building
func failing(h appHealth, in *podmanmanager.Inspect, canProbe bool, now time.Time) bool {
	switch {
	case h.Listening:
		return h.HTTPStatus >= 500
	case !in.State.Running:
		return true
	case in.RestartCount == 0:
		return false
	case !canProbe:
		// nothing to ask it, so it's fine once it stayed up for a while
		return now.Sub(in.State.StartedAt) < restartNoPortWait
	}
	return true
}

// explainApp says why an app isn't working right now, nil when it works or no rule knows
func explainApp(ctx context.Context, userContext, container string, kind Kind, port int, h appHealth, logs []string) *explain.Finding {
	if h.Listening && h.HTTPStatus < 500 {
		return nil
	}
	in, err := podmanmanager.InspectContainer(ctx, userContext, container)
	if err != nil || !failing(h, in, port > 0 && probeCommand(kind.AppType, port) != nil, time.Now()) {
		return nil
	}
	return explain.Explain(kind.AppType, strings.Join(logs, "\n"), outOfMemory(in))
}

func lastLines(lines []string, n int) []string {
	if len(lines) > n {
		return lines[len(lines)-n:]
	}
	return lines
}

// lastRestartCause is what the last restart check found, saved because going back to the working commit takes the log with it
func lastRestartCause(s appdeploy.State, kind Kind) *explain.Finding {
	if s.Cause == nil || s.Status == appdeploy.OK || s.Status == appdeploy.Checking {
		return nil
	}
	return explain.Restore(kind.AppType, s.Cause.Code, s.Cause.Facts)
}

// handlePM2Failure is asked by the app page once it's shown, so podman doesn't hold the page up
func handlePM2Failure(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	_, userContext, err := injectedContext(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	// by its exact name, with apps api and apiv2 a search could explain the wrong one
	var lookup pm2SiteLookup
	err = a.DB.QueryRowContext(ctx, `
		SELECT sites.type, sites.site_name, sites.container
		FROM sites
		JOIN domains ON domains.domain_url = SUBSTRING_INDEX(sites.site_name, '/', 1)
		WHERE LOWER(sites.container) = ? AND domains.user_id = ?`, strings.ToLower(r.PathValue("site_name")), userID).Scan(&lookup.Type, &lookup.SiteName, &lookup.Container)
	kind, ok := kindByAppType(lookup.Type)
	if err != nil || !ok {
		web.WriteJSON(w, http.StatusNotFound, map[string]string{"error": web.Tr(a, r, "Application not found")})
		return
	}
	service := strings.ToLower(lookup.Container)
	answer := func(f *explain.Finding) {
		web.WriteJSON(w, http.StatusOK, map[string]*failure{"failure": newFailure(a, r, f, installedApp(userContext, service, lookup.SiteName, kind))})
	}
	if dir, ok := appFolder(userContext, service, kind); ok {
		if last, ok := dir.Load(); ok {
			if cause := lastRestartCause(last, kind); cause != nil || last.Running() {
				answer(cause)
				return
			}
		}
	}
	port := sitePort(ctx, a, lookup.SiteName)
	h := appHealth{Container: containerStateFn(ctx, userContext, service)}
	if port > 0 {
		h = probeApp(ctx, userContext, service, kind.AppType, port)
	}
	if h.Listening && h.HTTPStatus < 500 {
		answer(nil)
		return
	}
	answer(explainApp(ctx, userContext, service, kind, port, h, recentLogs(ctx, userContext, service, explain.LogLines)))
}
