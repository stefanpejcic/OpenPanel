package docker

import (
	"context"
	"time"
)

// varnishToggleTimeout bounds one enable/disable, which removes and recreates two containers with a retry on either
const varnishToggleTimeout = 90 * time.Second

const varnishService = "varnish"

// StartWebserverVerified brings the webserver back and checks that it runs, podman-compose up can exit 0 without creating it, one retry usually helps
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
	// compose down would take php-fpm down too, see ForceRemoveContainer
	ForceRemoveContainer(ctx, userContext, webserver)

	// webserver first: varnish resolves its hostname at startup and crash-loops when it isn't there, which then stalls podman rm -f
	if !StartWebserverVerified(ctx, userContext, webserver).Success {
		rollback()
		return true, "could not bring " + webserver + " back up with the Varnish proxy port"
	}

	// podman-compose output doesn't reliably say "started" and varnish can need a few seconds or an image pull, so poll the real state (#1091)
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

// ManageContainer runs activate, deactivate or restart for the user, starting or stopping varnish has to switch the HTTP port too, like the Varnish page does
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
	// varnish exits when it can't resolve the webserver, sentinel stops both for an account without domains
	if service == varnishService && action != "deactivate" {
		if webserver, _ := GetEnvValue(userContext, "WEB_SERVER"); webserver != "" && !alreadyRunning(ctx, userContext, webserver) {
			if res := StartWebserverVerified(ctx, userContext, webserver); !res.Success {
				return res
			}
		}
	}
	if action == "restart" {
		return RestartContainer(ctx, userContext, service)
	}
	return StartOrStopContainer(ctx, userContext, service, action, flag)
}
