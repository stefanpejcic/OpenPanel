package appinstall

import (
	"context"
	"crypto/rand"
	"database/sql"
	"errors"
	"log"
	"strings"
	"sync"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/appdeploy"
	"gist.github.com/stefanpejcic/openpanel/internal/core/explain"
	"gist.github.com/stefanpejcic/openpanel/internal/core/handover"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
)

// an app with a git repo starts from its newest commit, so a restart is a deploy: this watches it come up and goes back to the last working commit when it doesn't

const (
	restartCheckEvery = 5 * time.Second
	// installing and building happen before the app answers, so it gets a while
	restartCheckMax = 15 * time.Minute
	// a crash or two in the first seconds is often a database that isn't up yet
	restartCrashGrace = 20 * time.Second
	restartCrashes    = 2
	// how many checks in a row settle it
	restartGoodChecks  = 2
	restartErrorChecks = 6
	restartGoneChecks  = 6
	// an app without a port can't be asked, it's fine if it hasn't crashed by then
	restartNoPortWait = 2 * time.Minute
	restartLogLines   = 30
)

// restartOps is what the check needs from podman, tests put their own in
type restartOps struct {
	probe    func(ctx context.Context) appHealth
	crashes  func(ctx context.Context) int
	recreate func(ctx context.Context) ([]byte, error)
	logs     func(ctx context.Context) []string
	oom      func(ctx context.Context) bool
	now      func() time.Time
	sleep    func(time.Duration)
}

type restartCheck struct {
	dir   appdeploy.Dir
	state appdeploy.State
	kind  string
	// canProbe is false for an app that can't be asked over HTTP
	canProbe bool
	lock     *sync.Mutex
	ops      restartOps
}

var restartLocks sync.Map

// restartLock keeps stop and delete from crossing a rollback that is recreating the same container
func restartLock(userContext, service string) *sync.Mutex {
	l, _ := restartLocks.LoadOrStore(userContext+"/"+service, &sync.Mutex{})
	return l.(*sync.Mutex)
}

// appFolder is the folder of an app with a git repo, ok is false for every other app
func appFolder(userContext, service string, kind Kind) (appdeploy.Dir, bool) {
	prefix := strings.ToUpper(service) + "_" + kind.PyOrNode + "_"
	if url, _ := docker.GetEnvValue(userContext, prefix+"GIT_URL"); strings.Trim(url, `"`) == "" {
		return appdeploy.Dir{}, false
	}
	workdir, _ := docker.GetEnvValue(userContext, prefix+"WORKDIR")
	return appdeploy.Folder(userContext, strings.Trim(workdir, `"`))
}

// beginRestartCheck is called before an app starts or restarts: it notes the running commit as good if the app answers and gives a commit that failed earlier another try. nil for an app without a git repo.
func beginRestartCheck(ctx context.Context, a *appctx.App, userContext, service, siteName string, kind Kind) *restartCheck {
	dir, ok := appFolder(userContext, service, kind)
	if !ok {
		return nil
	}
	port := sitePort(ctx, a, siteName)
	upgradeStartCommand(userContext, service)
	c := &restartCheck{
		dir: dir, kind: kind.AppType, canProbe: port > 0 && probeCommand(kind.AppType, port) != nil, lock: restartLock(userContext, service),
		ops: restartOps{
			probe:   func(ctx context.Context) appHealth { return probeApp(ctx, userContext, service, kind.AppType, port) },
			crashes: func(ctx context.Context) int { return containerRestarts(ctx, userContext, service) },
			recreate: func(ctx context.Context) ([]byte, error) {
				out, err := docker.ServiceUp(ctx, userContext, service, true, false)
				if err == nil {
					refreshProxyUpstreams(ctx, userContext)
				}
				return out, err
			},
			logs:  func(ctx context.Context) []string { return recentLogs(ctx, userContext, service, explain.LogLines) },
			oom:   func(ctx context.Context) bool { return killedForMemory(ctx, userContext, service) },
			now:   time.Now,
			sleep: time.Sleep,
		},
	}
	c.begin(ctx)
	return c
}

// sitePort is the port an app listens on, 0 when none was recorded
func sitePort(ctx context.Context, a *appctx.App, siteName string) int {
	var ports sql.NullInt64
	_ = a.DB.QueryRowContext(ctx, "SELECT ports FROM sites WHERE site_name = ?", siteName).Scan(&ports)
	return int(ports.Int64)
}

// beginStartCheck is beginRestartCheck for a start, which leaves an app that already runs alone: forgetting its failed commit would bring that one back on the next reboot
func beginStartCheck(ctx context.Context, a *appctx.App, userContext, service, siteName string, kind Kind) *restartCheck {
	if serviceState(ctx, userContext, service) == "running" {
		return nil
	}
	return beginRestartCheck(ctx, a, userContext, service, siteName, kind)
}

// serviceState is swapped out in tests
var serviceState = func(ctx context.Context, userContext, service string) string {
	return docker.GetContainerStatus(ctx, userContext, service).State
}

func (c *restartCheck) begin(ctx context.Context) {
	c.lock.Lock()
	defer c.lock.Unlock()
	if c.canProbe {
		if h := c.ops.probe(ctx); h.Listening && h.HTTPStatus < 500 {
			if err := c.dir.SetLastGood(c.dir.Head()); err != nil {
				log.Printf("APPS - could not note the working commit: %v", err)
			}
		}
	}
	c.dir.ClearBad()
	c.state = appdeploy.State{ID: rand.Text(), Status: appdeploy.Checking, LastGood: c.dir.LastGood(), StartedAt: c.ops.now()}
	c.save()
}

func (c *restartCheck) save() {
	if err := c.dir.Save(c.state); err != nil {
		log.Printf("APPS - could not save how a restart went: %v", err)
	}
}

// watch runs the check in the background
func (c *restartCheck) watch() {
	if c == nil {
		return
	}
	handover.Go(func() {
		ctx, cancel := context.WithTimeout(context.Background(), 3*restartCheckMax)
		defer cancel()
		c.run(ctx)
	})
}

// failedToStart is for a restart podman refused, there is nothing to watch
func (c *restartCheck) failedToStart() {
	if c == nil {
		return
	}
	c.state.Reason = appdeploy.StartFailed
	c.finish(appdeploy.Failed)
}

func (c *restartCheck) finish(status string) {
	if !c.current() {
		return
	}
	now := c.ops.now()
	c.state.Status, c.state.FinishedAt = status, &now
	c.save()
}

// current is false once another restart, a stop or a delete took over, also one handled by another panel process
func (c *restartCheck) current() bool {
	s, ok := c.dir.Load()
	return ok && s.ID == c.state.ID
}

var errSuperseded = errors.New("no longer watched")

func (c *restartCheck) run(ctx context.Context) {
	reason, httpStatus, err := c.wait(ctx)
	if err != nil {
		return
	}
	c.state.Commit = c.dir.Head()
	if reason == "" {
		if c.canProbe {
			_ = c.dir.SetLastGood(c.state.Commit)
			c.state.LastGood = c.state.Commit
		}
		c.finish(appdeploy.OK)
		return
	}
	logs := c.ops.logs(ctx)
	c.state.Reason, c.state.HTTPStatus, c.state.Logs = reason, httpStatus, lastLines(logs, restartLogLines)
	if f := explain.Explain(c.kind, strings.Join(logs, "\n"), c.ops.oom(ctx)); f != nil {
		c.state.Cause = &appdeploy.Cause{Code: f.Code, Facts: f.Facts}
	}
	if c.state.LastGood == "" || c.state.Commit == "" || c.state.Commit == c.state.LastGood {
		c.finish(appdeploy.Failed)
		return
	}

	if !c.goBack(ctx) {
		return
	}
	switch again, _, err := c.wait(ctx); {
	case err != nil:
	case again == "" && c.dir.Head() == c.state.LastGood:
		c.finish(appdeploy.RolledBack)
	default:
		// both fail, so the commit isn't what's wrong and the newest one gets its turn back
		c.dir.ClearBad()
		c.finish(appdeploy.RollbackFailed)
	}
}

// goBack recreates the container on the last working commit, false when that's no longer wanted or didn't work
func (c *restartCheck) goBack(ctx context.Context) bool {
	c.lock.Lock()
	defer c.lock.Unlock()
	if !c.current() {
		return false
	}
	if err := c.dir.MarkBad(c.state.Commit); err != nil {
		log.Printf("APPS - could not go back to the working commit: %v", err)
		c.finish(appdeploy.Failed)
		return false
	}
	c.state.Status = appdeploy.RollingBack
	c.save()
	if out, err := c.ops.recreate(ctx); err != nil {
		log.Printf("APPS - going back to the working commit failed: %v %s", err, strings.TrimSpace(string(out)))
		c.dir.ClearBad()
		c.finish(appdeploy.RollbackFailed)
		return false
	}
	return true
}

// wait blocks until the app answers or clearly won't, reason is "" when it works. An error means nobody wants to know anymore.
func (c *restartCheck) wait(ctx context.Context) (reason string, httpStatus int, err error) {
	start := c.ops.now()
	var good, failing, gone, seen int
	for {
		c.ops.sleep(restartCheckEvery)
		if ctx.Err() != nil || !c.current() {
			return "", 0, errSuperseded
		}
		elapsed := c.ops.now().Sub(start)
		h := c.ops.probe(ctx)
		crashes := c.ops.crashes(ctx)
		again := crashes > seen
		seen = crashes
		switch {
		case again && crashes >= restartCrashes && elapsed >= restartCrashGrace:
			return appdeploy.Crashed, 0, nil
		case h.Container != "running":
			good, failing = 0, 0
			// between two crashes it's down for a moment, longer than that means it was stopped
			if gone++; gone >= restartGoneChecks {
				c.dir.Forget()
				return "", 0, errSuperseded
			}
			continue
		case !c.canProbe:
			if elapsed >= restartNoPortWait {
				return "", 0, nil
			}
		case h.Listening && h.HTTPStatus < 500:
			failing = 0
			if again {
				good = 0
			}
			if good++; good >= restartGoodChecks {
				return "", 0, nil
			}
		case h.Listening:
			good = 0
			if failing++; failing >= restartErrorChecks {
				return appdeploy.ServerError, h.HTTPStatus, nil
			}
		default:
			good, failing = 0, 0
		}
		gone = 0
		if elapsed >= restartCheckMax {
			return appdeploy.NoAnswer, 0, nil
		}
	}
}

// endRestartCheck runs fn, a stop or a delete, with any check on the app called off, so it can't start the app again
func endRestartCheck(userContext, service string, kind Kind, fn func()) {
	l := restartLock(userContext, service)
	l.Lock()
	defer l.Unlock()
	if dir, ok := appFolder(userContext, service, kind); ok {
		dir.Forget()
	}
	fn()
}

// containerRestarts is how often podman started the container again after it exited
var containerRestarts = func(ctx context.Context, userContext, container string) int {
	in, err := podmanmanager.InspectContainer(ctx, userContext, container)
	if err != nil {
		return 0
	}
	return in.RestartCount
}

// oldGitStart is what the start command had before it could skip a commit
const oldGitStart = "git fetch --depth 1 origin HEAD && git reset --hard FETCH_HEAD && "

// upgradeStartCommand gives an app installed by an older panel the current start command
func upgradeStartCommand(userContext, service string) {
	defer docker.LockComposeFile(userContext)()
	compose, err := docker.LoadCompose(userContext)
	if err != nil {
		return
	}
	services, _ := compose["services"].(map[string]any)
	svc, _ := services[service].(map[string]any)
	command, _ := svc["command"].(string)
	if strings.Count(command, oldGitStart) != 1 {
		return
	}
	svc["command"] = strings.Replace(command, oldGitStart, appdeploy.StartCheck+" && ", 1)
	if err := docker.SaveCompose(userContext, compose); err != nil {
		log.Printf("APPS - could not update the start command of %s/%s: %v", userContext, service, err)
	}
}

// restartMessage says in a sentence how a restart went, for the API
func restartMessage(s appdeploy.State) string {
	why := map[string]string{
		appdeploy.Crashed:     "it kept crashing",
		appdeploy.ServerError: "it only answered with server errors",
		appdeploy.NoAnswer:    "it didn't answer within 15 minutes",
		appdeploy.StartFailed: "its container could not be started",
	}[s.Reason]
	switch s.Status {
	case appdeploy.Checking:
		return "Checking whether the app comes up after its restart."
	case appdeploy.OK:
		return "The app came up after its last restart."
	case appdeploy.RollingBack:
		return "Commit " + s.Short() + " didn't work (" + why + "), going back to " + s.ShortGood() + "."
	case appdeploy.RolledBack:
		return "Commit " + s.Short() + " didn't work (" + why + "), so the app runs " + s.ShortGood() + " again. Push a fix and restart, or restart to try the same commit again."
	case appdeploy.RollbackFailed:
		return "Commit " + s.Short() + " didn't work (" + why + "), and neither does " + s.ShortGood() + " now, so the cause is probably not in the commit. Read the logs."
	case appdeploy.Failed:
		return "The app didn't come up after its last restart: " + why + ". Read the logs."
	}
	return ""
}
