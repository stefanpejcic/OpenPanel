package joomla

import (
	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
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

// handleJoomlaMaintenance reads (GET) or toggles (POST, action=enable|disable) Joomla's own offline mode - the public $offline property in configuration.php that Joomla's front controller already checks on every request, so no extra code ships into the docroot the way opencart/prestashop's flag lives in the DB
func handleJoomlaMaintenance(a *appctx.App, w http.ResponseWriter, r *http.Request) {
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

	// the site's php container may be in the middle of a restart (an ini or version change), wait for it
	docker.StartComposeServiceIfNotRunning(ctx, userContext, phpContainer)

	if r.Method == http.MethodGet {
		argv := podmanmanager.PodmanArgv(userContext, "exec", phpContainer, "sh", "-c",
			`sed -n "s/.*\$offline[[:space:]]*=[[:space:]]*\(true\|false\).*/\1/p" "$1/configuration.php" | head -1`, "sh", docroot)
		out, err := podmanmanager.Command(ctx, userContext, argv).CombinedOutput()
		if err != nil {
			// a failed read is not "disabled"
			web.WriteJSON(w, http.StatusServiceUnavailable, map[string]string{"error": web.Tr(a, r, "Could not read configuration.php, try again in a moment."), "details": strings.TrimSpace(string(out))})
			return
		}
		status := "disabled"
		if strings.TrimSpace(string(out)) == "true" {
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
	value := "false"
	if action == "enable" {
		value = "true"
	}
	argv := podmanmanager.PodmanArgv(userContext, "exec", phpContainer, "sh", "-c",
		`sed -i "s/\$offline[[:space:]]*=[[:space:]]*\(true\|false\)/\$offline = `+value+`/" "$1/configuration.php"`, "sh", docroot)
	out, runErr := podmanmanager.Command(ctx, userContext, argv).CombinedOutput()
	if runErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Updating configuration.php failed"), "details": strings.TrimSpace(string(out))})
		return
	}

	status := "disabled"
	if action == "enable" {
		status = "enabled"
	}
	_ = logger.RecordUserAction(a.Config, currentUsername, action+"d Joomla maintenance mode for "+domain, reqip.ClientIP(r))
	web.WriteJSON(w, http.StatusOK, map[string]string{"message": web.MaintenanceToggled(a, r, action), "status": status})
}
