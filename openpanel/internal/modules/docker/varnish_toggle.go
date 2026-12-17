package docker

import (
	"context"
	"time"
)

// varnishToggleTimeout bounds one enable/disable, which removes and recreates two containers with a retry on either
const varnishToggleTimeout = 90 * time.Second

const varnishService = "varnish"

// StartWebserverVerified brings the webserver back up after a Varnish enable/disable removed it, verifying it's actually running rather than trusting `podman-compose up`'s exit code alone - that command can exit 0 while the webserver still isn't running, since podman-compose's config-hash reconciliation touches every stale-hash service on each invocation and a transient "container name already in use" elsewhere can leave the requested one never created. One retry clears that; only report failure if it's still not up after that.
func StartWebserverVerified(ctx context.Context, userContext, webserver string) StartStopResult {
	result := StartOrStopContainer(ctx, userContext, webserver, "activate", "run")
	if result.Success && WaitForServiceRunning(ctx, userContext, webserver) {
		return result
	}

	ForceRemoveContainer(ctx, userContext, webserver)
	result = StartOrStopContainer(ctx, userContext, webserver, "activate", "run")
	if result.Success && !WaitForServiceRunning(ctx, userContext, webserver) {
		return StartStopResult{Success: false, Message: "container did not reach a running state"}
	}
	return result
}

// EnableVarnish moves the webserver behind varnish and starts it, rolling back on failure - webserverFailed tells which step broke. flag is StartOrStopContainer's, for the varnish container
func EnableVarnish(ctx context.Context, userContext, flag string) (webserverFailed bool, errMsg string) {
	webserver, _ := GetEnvValue(userContext, "WEB_SERVER")
	_ = ToggleProxyHTTPPort(userContext, "on")
	_ = SwapAllWebserversComposePort(userContext, "on")
	rollback := func() {
		_ = SwapAllWebserversComposePort(userContext, "off")
		// varnish may hold the port the webserver gets back
		ForceRemoveContainer(ctx, userContext, varnishService)
		ForceRemoveContainer(ctx, userContext, webserver)
		StartWebserverVerified(ctx, userContext, webserver)
		_ = ToggleProxyHTTPPort(userContext, "off")
	}
	// one that failed to start earlier is still there as "Created"
	ForceRemoveContainer(ctx, userContext, varnishService)
	// not ComposeContainer(webserver, "stop") - see ForceRemoveContainer's doc comment for why "podman-compose down" isn't safe here (it cascades through depends_on and takes php-fpm down with it)
	ForceRemoveContainer(ctx, userContext, webserver)

	// the webserver has to come up BEFORE varnish, not after: varnish's VCL resolves the webserver's container-network hostname at startup, and if that name isn't registered yet the VCL compile fails and it exits ("Backend host could not be resolved", exit code 2). It recovers via restart:unless-stopped once the webserver is up, but a crash-looping container responds slowly to a later `podman rm -f` (~10s stall), long enough to blow past the request and abandon the webserver recreation mid-flight.
	if !StartWebserverVerified(ctx, userContext, webserver).Success {
		rollback()
		return true, "could not bring " + webserver + " back up with the Varnish proxy port"
	}

	// checks the actual running state rather than sniffing the activate command's stdout for "started" - real podman-compose output doesn't reliably contain it (see the identical fix in php/extensions.go). Polls instead of checking once: varnish's entrypoint rewrites its VCL before exec'ing varnishd, and the image may still need pulling on a first run, both can take a few seconds longer than `podman-compose up` takes to return - a single immediate check misreported that as a start failure (issue #1091).
	result := StartOrStopContainer(ctx, userContext, varnishService, "activate", flag)
	if !result.Success || !WaitForServiceRunning(ctx, userContext, varnishService) {
		rollback()
		if result.Success || result.Message == "" {
			result.Message = "container did not reach a running state"
		}
		return false, result.Message
	}
	return false, ""
}

// DisableVarnish removes varnish and gives its port back to the webserver, the result is the webserver's start
func DisableVarnish(ctx context.Context, userContext string) StartStopResult {
	webserver, _ := GetEnvValue(userContext, "WEB_SERVER")
	_ = ToggleProxyHTTPPort(userContext, "off")
	_ = SwapAllWebserversComposePort(userContext, "off")
	// not ComposeContainer(..., "stop") - see ForceRemoveContainer's doc comment
	ForceRemoveContainer(ctx, userContext, webserver)
	ForceRemoveContainer(ctx, userContext, varnishService)
	return StartWebserverVerified(ctx, userContext, webserver)
}

// varnishStep is what a start/stop/restart of the varnish container has to do, as varnish and the webserver share one port
func varnishStep(service, action string, proxyOn bool) string {
	switch {
	case service != varnishService:
		return ""
	case !proxyOn && (action == "activate" || action == "restart"):
		return "enable"
	case proxyOn && action == "deactivate":
		return "disable"
	}
	return ""
}

// ManageContainer is StartOrStopContainer/RestartContainer for an action the user picked (Containers, Services, API): starting varnish while it's off would collide with the webserver on the HTTP port, and stopping it while it's on would leave nothing on that port, so those two switch varnish on or off like the Varnish page does. action is "activate", "deactivate" or "restart"
func ManageContainer(ctx context.Context, userContext, service, action, flag string) StartStopResult {
	if step := varnishStep(service, action, ProxyHTTPPortOn(userContext)); step != "" {
		// a client that leaves must not stop it halfway, with the webserver removed
		ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), varnishToggleTimeout)
		defer cancel()
		if step == "disable" {
			return DisableVarnish(ctx, userContext)
		}
		if _, errMsg := EnableVarnish(ctx, userContext, flag); errMsg != "" {
			return StartStopResult{Success: false, Message: errMsg}
		}
		return StartStopResult{Success: true, Message: "Container 'varnish' activated successfully."}
	}
	if action == "restart" {
		return RestartContainer(ctx, userContext, service)
	}
	return StartOrStopContainer(ctx, userContext, service, action, flag)
}
