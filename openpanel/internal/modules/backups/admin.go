package backups

import (
	"fmt"
	"net/http"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// adminManagedMarkerPath exists when the admin manages the destination, the user can then only list and restore, kept in core/users since OpenAdmin's skeleton creates it
func adminManagedMarkerPath(userContext string) string {
	return fmt.Sprintf("%s%s/admin.backups", coreUsersRoot, userContext)
}

// coreUsersRoot holds the per-account config dirs, tests point it at a temp dir
var coreUsersRoot = "/etc/openpanel/openpanel/core/users/"

// AdminManagedBackups reports whether backup destinations/settings are admin-managed for this account: locked whenever adminManagedMarkerPath exists
func AdminManagedBackups(userContext string) bool {
	_, err := tenantfs.Stat(adminManagedMarkerPath(userContext))
	return err == nil
}

func init() {
	web.BackupsAdminManaged = AdminManagedBackups
	web.BackupDestinationConfigured = func(userContext string) bool { return ActiveBackupTarget(userContext) != "" }
}

// respondBackupsAdminManaged is what handleBackupSettings/handleBackupTarget return instead of their normal view/update when AdminManagedBackups is true, for both the HTML page and the JSON API
func respondBackupsAdminManaged(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	msg := "Backup destinations and settings are managed by your administrator. You can still list and restore backups."
	if r.URL.Query().Get("output") == "json" {
		web.WriteJSON(w, http.StatusForbidden, map[string]string{"error": msg})
		return
	}
	web.FlashRedirect(a, w, r, "error", msg, "/backups/list")
}
