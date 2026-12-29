package docker

import (
	"context"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
)

// varnishSyncScript points varnish at the webserver's current IP and keeps the cache, does nothing when the IP is the same
const varnishSyncScript = `set -e
b=$(getent ahostsv4 "$WEB_SERVER" | awk 'NR==1{print $1}')
[ -n "$b" ]
grep -qF "\"$b\"" /etc/varnish/default.vcl && exit 0
cp /etc/varnish/default.vcl.template /etc/varnish/default.vcl
sed -i "s|VARNISH_BACKEND_HOST|$b|g" /etc/varnish/default.vcl
varnishreload`

// varnishSyncRun runs podman for syncVarnish, swapped in tests
var varnishSyncRun = func(ctx context.Context, userContext string, args ...string) error {
	return podmanmanager.Command(ctx, userContext, podmanmanager.PodmanArgv(userContext, args...)).Run()
}

// syncVarnish is for after the webserver (re)starts: it gets a new IP every time, varnish only looks it up when it loads the vcl and every uncached page is a 503 until then
func syncVarnish(ctx context.Context, userContext, started string) {
	if ws, _ := GetEnvValue(userContext, "WEB_SERVER"); ws != started {
		return
	}
	// a client that leaves must not stop it halfway
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), time.Minute)
	defer cancel()
	if !varnishIsRunning(ctx, userContext) {
		return
	}
	if varnishSyncRun(ctx, userContext, "exec", "varnish", "sh", "-c", varnishSyncScript) != nil {
		_ = varnishSyncRun(ctx, userContext, "restart", "-t", "10", "varnish")
	}
}

// varnishIsRunning is swapped in tests
var varnishIsRunning = func(ctx context.Context, userContext string) bool {
	return IsServiceRunning(ctx, userContext, "varnish")
}
