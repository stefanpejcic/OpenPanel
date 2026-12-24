package mysql

import (
	"context"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// DatabaseLimitReached lets an app installer stop at the plan's limit before it starts
func DatabaseLimitReached(ctx context.Context, a *appctx.App, userID int, currentUsername, userContext string) bool {
	injectedData, _ := a.InjectData(ctx, userID)
	planID, _ := injectedData["hosting_plan"].(int)
	dbLimit := 0
	if plan, planErr := a.QueryPlanDetailsByID(ctx, planID); planErr == nil {
		dbLimit = web.AtoiDefault(plan.DBLimit, 0)
	}
	if dbLimit == 0 {
		return false
	}
	dbUsage := getDatabaseCount(ctx, a, currentUsername, userContext)
	return dbUsage >= dbLimit
}
