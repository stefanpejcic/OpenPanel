package dashboard

import (
	"context"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
)

// DiskAndInodesForUser is the dashboard's quota reading (disk in KB), nil when the quota report has no row for the context
func DiskAndInodesForUser(a *appctx.App, ctx context.Context, userContext string) (*DiskInodes, error) {
	return getDiskAndInodesForUser(a, ctx, userContext)
}
