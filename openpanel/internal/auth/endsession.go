package auth

import (
	"context"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/grants"
)

// EndSession deletes a session's record and ends its grant, so neither a copied cookie nor a copied grant works after it.
// later gives what the session started a few minutes to finish. It returns how many records were deleted
func EndSession(ctx context.Context, a *appctx.App, key string, later bool) (int64, error) {
	ctx = context.WithoutCancel(ctx)
	g, _ := a.Cache.Raw().HGet(ctx, key, "grant").Result()
	n, err := a.Cache.Raw().Del(ctx, key).Result()
	grants.Revoke(ctx, g, later)
	return n, err
}
