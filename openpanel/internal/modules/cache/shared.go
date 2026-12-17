package cache

import (
	"context"
	"net/http"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
)

func cacheInjected(a *appctx.App, r *http.Request) (username, userContext string, err error) {
	userID, _ := auth.UserID(r)
	data, err := a.InjectData(r.Context(), userID)
	if err != nil {
		return "", "", err
	}
	username, _ = data["current_username"].(string)
	userContext, _ = data["context"].(string)
	return username, userContext, nil
}

// varnishEnabled is true while the account is switched over to varnish, also when its container is down or crash-looping
func varnishEnabled(ctx context.Context, userContext string) bool {
	return docker.IsServiceRunning(ctx, userContext, "varnish") || docker.ProxyHTTPPortOn(userContext)
}
