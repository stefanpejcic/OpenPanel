package prestashop

import (
	"net/http"
	"regexp"
	"strconv"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/mysqlmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

var maintenancePrefixRE = regexp.MustCompile(`'database_prefix'\s*=>\s*'([^']*)'`)

// handlePrestashopMaintenance reads (GET) or toggles (POST) the PS_SHOP_ENABLE row in {prefix}configuration, mirrors joomla/drupal/nextcloud's maintenance.go handlers
func handlePrestashopMaintenance(a *appctx.App, w http.ResponseWriter, r *http.Request) {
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

	content, found, readErr := cmsapp.ReadConfig(ctx, userContext, phpContainer, docroot+"/app/config/parameters.php", func(c string) bool {
		return removeDBNameRE.MatchString(c) && maintenancePrefixRE.MatchString(c)
	})
	if readErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Unable to read app/config/parameters.php")})
		return
	}
	if !found {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Database name or prefix not found in app/config/parameters.php"), "details": strconv.Itoa(len(content)) + " bytes read"})
		return
	}
	nameMatch, prefixMatch := removeDBNameRE.FindStringSubmatch(content), maintenancePrefixRE.FindStringSubmatch(content)
	dbName, prefix := nameMatch[1], prefixMatch[1]

	if r.Method == http.MethodGet {
		rows, queryErr := mysqlmanager.Exec(ctx, userContext,
			"SELECT value FROM `"+prefix+"configuration` WHERE name = 'PS_SHOP_ENABLE' LIMIT 1", dbName)
		if queryErr != nil {
			// a failed read is not "disabled"
			web.WriteJSON(w, http.StatusServiceUnavailable, map[string]string{"error": web.Tr(a, r, "Could not read the maintenance status, try again in a moment."), "details": queryErr.Error()})
			return
		}
		status := "disabled"
		if len(rows) > 0 && mysqlmanager.ToString(rows[0][0]) == "0" {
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
	value := "1"
	if action == "enable" {
		value = "0"
	}
	_, execErr := mysqlmanager.Exec(ctx, userContext,
		"UPDATE `"+prefix+"configuration` SET value = '"+value+"' WHERE name = 'PS_SHOP_ENABLE'", dbName)
	if execErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Updating PS_SHOP_ENABLE failed"), "details": execErr.Error()})
		return
	}

	status := "disabled"
	if action == "enable" {
		status = "enabled"
	}
	_ = logger.RecordUserAction(a.Config, currentUsername, action+"d PrestaShop maintenance mode for "+domain, reqip.ClientIP(r))
	web.WriteJSON(w, http.StatusOK, map[string]string{"message": web.MaintenanceToggled(a, r, action), "status": status})
}
