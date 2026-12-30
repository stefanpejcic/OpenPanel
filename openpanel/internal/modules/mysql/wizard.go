package mysql

import (
	"net/http"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/mysqlmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/validators"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// handleDatabasesWizard creates a database and its user, an error shows the form again with the names kept
func handleDatabasesWizard(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	mysqlVersion := GetMySQLVersion(ctx, a, userContext)

	// the dashboard has no page to wait on, so MySQL is started for it
	if web.QuickForm(r) && r.Method == http.MethodPost && docker.GetContainerStatus(ctx, userContext, mysqlVersion).State != "running" {
		docker.StartOrStopContainer(ctx, userContext, mysqlVersion, "activate", "detached")
		CheckMySQLInsideContainer(ctx, userContext, true)
	}
	status := docker.GetContainerStatus(ctx, userContext, mysqlVersion)
	if status.State != "running" {
		web.FlashRedirect(a, w, r, "warning", web.Tr(a, r, "%(mysql_version)s service is not ready yet. Please wait for the installation to finish before creating a database.", "mysql_version", mysqlVersion), "/mysql")
		return
	}

	if r.Method == http.MethodPost {
		_ = r.ParseForm()
		databaseName := strings.TrimSpace(r.Form.Get("database_name"))
		dbUser := strings.TrimSpace(r.Form.Get("db_user"))
		dbHost := strings.TrimSpace(r.Form.Get("db_host"))
		if dbHost == "" {
			dbHost = "%"
		}
		password := r.Form.Get("password")
		selectedPrivs := r.Form["privileges"]

		// the form gets back what was typed, the prefix is shown next to the field anyway
		res, msg := runWizard(r, a, userContext, currentUsername, wizardInput{Database: databaseName, User: dbUser, Host: dbHost, Password: password, Privileges: selectedPrivs})
		if msg != "" {
			if web.QuickForm(r) {
				web.WriteJSON(w, http.StatusOK, map[string]any{"error": msg})
				return
			}
			web.Flash(a, w, r, "error", msg)
			renderWizardForm(a, w, r, mysqlVersion, databaseName, dbUser)
			return
		}
		databaseName, dbUser, privilegesSQL := res.Database, res.User, res.Privileges
		_ = logger.RecordUserAction(a.Config, currentUsername,
			"used wizard to create MySQL database "+databaseName+", user "+dbUser+", privileges "+privilegesSQL, reqip.ClientIP(r))

		if web.QuickForm(r) {
			web.WriteJSON(w, http.StatusOK, map[string]any{"ok": true, "name": databaseName, "user": dbUser})
			return
		}
		renderWizardSuccess(a, w, r, mysqlVersion, databaseName, dbUser, password, dbHost, privilegesSQL)
		return
	}

	q := r.URL.Query()
	renderWizardForm(a, w, r, mysqlVersion, q.Get("database_name"), q.Get("db_user"))
}

type wizardInput struct {
	Database, User, Host, Password string
	Privileges                     []string
}

type wizardResult struct {
	Database   string `json:"database"`
	User       string `json:"username"`
	Host       string `json:"host"`
	Privileges string `json:"privileges"`
}

// runWizard creates the database and the user and grants the privileges, shared by the wizard page and the API, msg is the error to show
func runWizard(r *http.Request, a *appctx.App, userContext, currentUsername string, in wizardInput) (wizardResult, string) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	if in.Host == "" {
		in.Host = "%"
	}
	databaseName := mysqlmanager.WithPrefix(a.Config, userContext, in.Database)
	dbUser := mysqlmanager.WithPrefix(a.Config, userContext, in.User)

	names := loadNames(ctx, userContext)
	threshold := validators.ClampPasswordStrength(a.Config.Get("password_strength", ""), 50)
	if msg := checkNewDatabase(databaseName, names); msg != "" {
		return wizardResult{}, web.Tr(a, r, msg)
	}
	if msg := checkNewUser(dbUser, in.Host, in.Password, threshold, names); msg != "" {
		return wizardResult{}, web.Tr(a, r, msg)
	}
	if len(in.Privileges) == 0 {
		return wizardResult{}, "At least one privilege must be selected."
	}
	privilegesSQL, ok := buildPrivilegesSQL(in.Privileges)
	if !ok {
		return wizardResult{}, "Invalid privilege selected."
	}

	injectedData, _ := a.InjectData(ctx, userID)
	planID, _ := injectedData["hosting_plan"].(int)
	plan, _ := a.QueryPlanDetailsByID(ctx, planID)
	dbLimit := web.AtoiDefault(plan.DBLimit, 0)
	invalidateDatabaseCount(ctx, a, currentUsername)
	dbUsage := getDatabaseCount(ctx, a, currentUsername, userContext)
	if dbLimit != 0 && dbUsage >= dbLimit {
		return wizardResult{}, web.Tr(a, r, "Error creating database: '%(database_name)s' - You have reached the maximum number of databases allowed.%(upgrade_message)s", "database_name", databaseName, "upgrade_message", plan.UpgradeMessage())
	}

	escapedPassword := escapeMySQLString(in.Password)

	docker.StartComposeServiceIfNotRunning(ctx, userContext, "sql")

	queries := []string{
		"CREATE DATABASE `" + databaseName + "`",
		"CREATE USER '" + dbUser + "'@'" + in.Host + "' IDENTIFIED BY '" + escapedPassword + "'",
		"GRANT " + privilegesSQL + " ON `" + databaseName + "`.* TO '" + dbUser + "'@'" + in.Host + "'",
		"FLUSH PRIVILEGES",
	}
	for _, q := range queries {
		if _, execErr := mysqlmanager.Exec(ctx, userContext, q, ""); execErr != nil {
			return wizardResult{}, execErr.Error()
		}
	}
	invalidateDatabasesInfo(ctx, a, userContext)
	invalidateDatabaseCount(ctx, a, currentUsername)
	return wizardResult{Database: databaseName, User: dbUser, Host: in.Host, Privileges: privilegesSQL}, ""
}
