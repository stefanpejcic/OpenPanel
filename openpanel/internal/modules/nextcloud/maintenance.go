package nextcloud

import (
	"net/http"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// handleNextcloudMaintenance reads (GET) or toggles (POST) maintenance mode via occ maintenance:mode, mirrors joomla/drupal's maintenance.go handlers
func handleNextcloudMaintenance(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	domain, docroot, phpContainer, ok := cmsapp.RequestParams(ctx, a, r, userID, userContext)
	if !ok {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": "domain and docroot are required, or you do not own this domain"})
		return
	}
	occ := docroot + "/occ"

	if r.Method == http.MethodGet {
		argv := append(podmanmanager.PodmanArgv(userContext, "exec", phpContainer, "php"),
			occ, "config:system:get", "maintenance")
		out, _ := podmanmanager.Command(ctx, userContext, argv).CombinedOutput()
		// with maintenance on occ first warns that it is, the value is the last line
		lines := strings.Split(strings.TrimSpace(string(out)), "\n")
		status := "disabled"
		if strings.TrimSpace(lines[len(lines)-1]) == "true" {
			status = "enabled"
		}
		web.WriteJSON(w, http.StatusOK, map[string]string{"status": status})
		return
	}

	action := strings.ToLower(r.FormValue("action"))
	if action != "enable" && action != "disable" {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": "action must be 'enable' or 'disable'"})
		return
	}
	flag := "--off"
	if action == "enable" {
		flag = "--on"
	}
	argv := append(podmanmanager.PodmanArgv(userContext, "exec", phpContainer, "php"),
		occ, "maintenance:mode", flag)
	out, runErr := podmanmanager.Command(ctx, userContext, argv).CombinedOutput()
	if runErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": "occ maintenance:mode failed", "details": strings.TrimSpace(string(out))})
		return
	}

	status := "disabled"
	if action == "enable" {
		status = "enabled"
	}
	_ = logger.RecordUserAction(a.Config, currentUsername, action+"d Nextcloud maintenance mode for "+domain, reqip.ClientIP(r))
	web.WriteJSON(w, http.StatusOK, map[string]string{"message": web.MaintenanceToggled(a, r, action), "status": status})
}
