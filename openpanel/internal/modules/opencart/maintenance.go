package opencart

import (
	"net/http"
	"regexp"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/mysqlmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

var maintenancePrefixRE = regexp.MustCompile(`DB_PREFIX'\s*,\s*'([^']*)'`)

// handleOpenCartMaintenance reads (GET) or toggles (POST) the config_maintenance flag in {prefix}setting, the same one OpenCart's admin Design settings page writes - mirrors prestashop/maintenance.go's DB-flag approach since OpenCart has no CLI tool like drush/occ
func handleOpenCartMaintenance(a *appctx.App, w http.ResponseWriter, r *http.Request) {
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

	catArgv := podmanmanager.PodmanArgv(userContext, "exec", phpContainer, "cat", docroot+"/config.php")
	content, catErr := podmanmanager.Command(ctx, userContext, catArgv).CombinedOutput()
	if catErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Unable to read config.php")})
		return
	}
	nameMatch := removeDBNameRE.FindStringSubmatch(string(content))
	prefixMatch := maintenancePrefixRE.FindStringSubmatch(string(content))
	if nameMatch == nil || prefixMatch == nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Database name or prefix not found in config.php")})
		return
	}
	dbName, prefix := nameMatch[1], prefixMatch[1]

	if r.Method == http.MethodGet {
		rows, queryErr := mysqlmanager.Exec(ctx, userContext,
			"SELECT `value` FROM `"+prefix+"setting` WHERE `key` = 'config_maintenance' AND store_id = 0 LIMIT 1", dbName)
		status := "disabled"
		if queryErr == nil && len(rows) > 0 && mysqlmanager.ToString(rows[0][0]) == "1" {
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
	value := "0"
	if action == "enable" {
		value = "1"
	}
	existing, existsErr := mysqlmanager.Exec(ctx, userContext,
		"SELECT setting_id FROM `"+prefix+"setting` WHERE `key` = 'config_maintenance' AND store_id = 0 LIMIT 1", dbName)
	var execErr error
	if existsErr == nil && len(existing) > 0 {
		_, execErr = mysqlmanager.Exec(ctx, userContext,
			"UPDATE `"+prefix+"setting` SET `value` = '"+value+"' WHERE `key` = 'config_maintenance' AND store_id = 0", dbName)
	} else {
		_, execErr = mysqlmanager.Exec(ctx, userContext,
			"INSERT INTO `"+prefix+"setting` (store_id, code, `key`, `value`, serialized) VALUES (0, 'config', 'config_maintenance', '"+value+"', 0)", dbName)
	}
	if execErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Updating config_maintenance failed"), "details": execErr.Error()})
		return
	}

	status := "disabled"
	if action == "enable" {
		status = "enabled"
	}
	_ = logger.RecordUserAction(a.Config, currentUsername, action+"d OpenCart maintenance mode for "+domain, reqip.ClientIP(r))
	web.WriteJSON(w, http.StatusOK, map[string]string{"message": web.MaintenanceToggled(a, r, action), "status": status})
}
