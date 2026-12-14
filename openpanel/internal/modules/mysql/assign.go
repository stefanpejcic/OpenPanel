package mysql

import (
	"errors"
	"net/http"
	"net/url"
	"strings"

	mysqldriver "github.com/go-sql-driver/mysql"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/mysqlmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/validators"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// handleDatabasesAssign grants a user privileges on a database - on success or a mid-transaction failure it falls through to re-rendering the same page (pre-filled with the just-submitted user/database) rather than redirecting, only the early field-validation failures redirect elsewhere
func handleDatabasesAssign(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	var dbUser, databaseName string

	if r.Method == http.MethodPost {
		_ = r.ParseForm()
		dbUser = r.Form.Get("db_user")
		dbHost := strings.TrimSpace(r.Form.Get("db_host"))
		if dbHost == "" {
			dbHost = "%"
		}
		databaseName = r.Form.Get("database_name")
		selectedPrivileges := r.Form["privileges"]

		switch {
		case dbUser == "":
			web.FlashRedirect(a, w, r, "error", "User name is required.", "/mysql/assign")
			return
		case !validators.IsValidIdentifier(dbUser):
			web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "Name %(db_user)s is not allowed. Please use alphanumeric characters and '_' - [a-zA-Z0-9_]+ ", "db_user", dbUser), "/mysql/assign")
			return
		case databaseName == "":
			web.FlashRedirect(a, w, r, "error", "Database name is required.", "/mysql/assign")
			return
		case !validators.IsValidIdentifier(databaseName):
			web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "Name %(database_name)s is not allowed. Please use alphanumeric characters and '_' - [a-zA-Z0-9_]+ ", "database_name", databaseName), "/mysql/assign")
			return
		case len(selectedPrivileges) == 0:
			target := "/mysql/assign?" + url.Values{"database_name": {databaseName}, "database_user": {dbUser}}.Encode()
			web.FlashRedirect(a, w, r, "error", "At least one privilege must be selected.", target)
			return
		case isRestrictedDatabase(databaseName):
			web.FlashRedirect(a, w, r, "error", "This is a system database that can not be used.", "/mysql")
			return
		case isRestrictedUser(dbUser):
			web.FlashRedirect(a, w, r, "error", "This is a system username that can not be edited.", "/mysql/assign")
			return
		case !validators.IsValidHost(dbHost):
			web.FlashRedirect(a, w, r, "error", "Invalid host format.", "/mysql")
			return
		}

		privilegesSQL, ok := buildPrivilegesSQL(selectedPrivileges)
		if !ok {
			web.FlashRedirect(a, w, r, "error", "Invalid privilege selected.", "/mysql/assign")
			return
		}

		if _, revokeErr := mysqlmanager.Exec(ctx, userContext, "REVOKE ALL PRIVILEGES ON `"+databaseName+"`.* FROM '"+dbUser+"'@'"+dbHost+"'", ""); revokeErr != nil {
			var mysqlErr *mysqldriver.MySQLError
			// 1141: no existing grant on this database for this user - safe to ignore, matches the source.
			if !errors.As(revokeErr, &mysqlErr) || mysqlErr.Number != 1141 {
				web.Flash(a, w, r, "error", revokeErr.Error())
				renderAssignPage(a, w, r, dbUser, databaseName)
				return
			}
		}

		if _, grantErr := mysqlmanager.Exec(ctx, userContext, "GRANT "+privilegesSQL+" ON `"+databaseName+"`.* TO '"+dbUser+"'@'"+dbHost+"'", ""); grantErr != nil {
			web.Flash(a, w, r, "error", grantErr.Error())
			renderAssignPage(a, w, r, dbUser, databaseName)
			return
		}
		if _, flushErr := mysqlmanager.Exec(ctx, userContext, "FLUSH PRIVILEGES", ""); flushErr != nil {
			web.Flash(a, w, r, "error", flushErr.Error())
			renderAssignPage(a, w, r, dbUser, databaseName)
			return
		}

		invalidateDatabasesInfo(ctx, a, userContext)
		ipAddress := reqip.ClientIP(r)
		_ = logger.RecordUserAction(a.Config, currentUsername,
			"assigned privileges "+privilegesSQL+" to MySQL user "+dbUser+" on database "+databaseName, ipAddress)
		web.Flash(a, w, r, "success", web.Tr(a, r, "Privileges granted successfully for user '%(db_user)s' on database '%(database_name)s'", "db_user", dbUser, "database_name", databaseName))
	} else {
		// links from the users list preselect the user
		if u := r.URL.Query().Get("db_user"); validators.IsValidIdentifier(u) {
			dbUser = u
		}
		if d := r.URL.Query().Get("database_name"); validators.IsValidIdentifier(d) {
			databaseName = d
		}
	}

	renderAssignPage(a, w, r, dbUser, databaseName)
}

// handleMySQLUserPrivileges returns a user's privileges on one database.
func handleMySQLUserPrivileges(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	_, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	dbUser := r.PathValue("db_user")
	databaseName := r.PathValue("database_name")
	const dbHost = "%"

	if !validators.IsValidIdentifier(dbUser) || !validators.IsValidIdentifier(databaseName) {
		web.WriteJSON(w, http.StatusBadRequest, map[string]string{"error": web.Tr(a, r, "Invalid database or username")})
		return
	}

	rows, execErr := mysqlmanager.Exec(ctx, userContext, "SHOW GRANTS FOR '"+dbUser+"'@'"+dbHost+"'", "")
	if execErr != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": web.Tr(a, r, "Failed to fetch privileges"), "details": execErr.Error()})
		return
	}

	privilegesSet := map[string]bool{}
	needle := "`" + databaseName + "`."
	for _, row := range rows {
		line := toStringCell(row[0])
		if !strings.Contains(line, needle) && !strings.HasPrefix(line, "GRANT ALL PRIVILEGES ON *.*") {
			continue
		}
		onIdx := strings.Index(line, " ON ")
		if onIdx == -1 {
			continue
		}
		privPart := strings.TrimPrefix(line[:onIdx], "GRANT ")
		for _, p := range strings.Split(privPart, ",") {
			privilegesSet[strings.TrimSpace(p)] = true
		}
	}
	if privilegesSet["ALL PRIVILEGES"] {
		privilegesSet = map[string]bool{"ALL PRIVILEGES": true}
	}
	privileges := make([]string, 0, len(privilegesSet))
	for p := range privilegesSet {
		privileges = append(privileges, p)
	}
	web.WriteJSON(w, http.StatusOK, map[string]any{"privileges": privileges})
}

// handleDatabasesRemove renders the revoke-access form.
func handleDatabasesRemove(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	renderRemovePage(a, w, r)
}

// handleRemoveUserFromDB revokes a user's privileges on a database.
func handleRemoveUserFromDB(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	_ = r.ParseForm()
	dbUser := r.Form.Get("db_user")
	dbHost := strings.TrimSpace(r.Form.Get("db_host"))
	if dbHost == "" {
		dbHost = "%"
	}
	databaseName := r.Form.Get("database_name")

	switch {
	case dbUser == "":
		web.FlashRedirect(a, w, r, "error", "User name is required.", "/mysql/remove_user_from_db")
		return
	case !validators.IsValidIdentifier(dbUser):
		web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "Name %(db_user)s is not allowed. Please use alphanumeric characters and '_' - [a-zA-Z0-9_]+ ", "db_user", dbUser), "/mysql/remove_user_from_db")
		return
	case databaseName == "":
		web.FlashRedirect(a, w, r, "error", "Database name is required.", "/mysql/remove_user_from_db")
		return
	case !validators.IsValidIdentifier(databaseName):
		web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "Name %(database_name)s is not allowed. Please use alphanumeric characters and '_' - [a-zA-Z0-9_]+ ", "database_name", databaseName), "/mysql/remove_user_from_db")
		return
	case isRestrictedDatabase(strings.ToLower(databaseName)):
		web.FlashRedirect(a, w, r, "error", "This is a system database that can not be edited.", "/mysql/users")
		return
	case isRestrictedUser(dbUser):
		web.FlashRedirect(a, w, r, "error", "This is a system username that can not be edited.", "/mysql/users")
		return
	case !validators.IsValidHost(dbHost):
		web.FlashRedirect(a, w, r, "error", "Invalid host format.", "/mysql/users")
		return
	}

	if _, revokeErr := mysqlmanager.Exec(ctx, userContext, "REVOKE ALL PRIVILEGES ON `"+databaseName+"`.* FROM '"+dbUser+"'@'"+dbHost+"'", ""); revokeErr != nil {
		web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "Failed to revoke privileges: %(error)s", "error", revokeErr.Error()), "/mysql/remove")
		return
	}
	if _, flushErr := mysqlmanager.Exec(ctx, userContext, "FLUSH PRIVILEGES", ""); flushErr != nil {
		web.FlashRedirect(a, w, r, "error", web.Tr(a, r, "Failed to revoke privileges: %(error)s", "error", flushErr.Error()), "/mysql/remove")
		return
	}

	ipAddress := reqip.ClientIP(r)
	_ = logger.RecordUserAction(a.Config, currentUsername, "revoked all privileges for MySQL user "+dbUser+" from database "+databaseName, ipAddress)
	web.Flash(a, w, r, "success", web.Tr(a, r, "Successfully revoked all privileges for user %(db_user)s from database %(database_name)s", "db_user", dbUser, "database_name", databaseName))
	http.Redirect(w, r, "/mysql", http.StatusFound)
}
