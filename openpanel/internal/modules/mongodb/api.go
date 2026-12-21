package mongodb

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/apiregistry"
	"gist.github.com/stefanpejcic/openpanel/internal/core/dbexport"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/mongomanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/podmanmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/validators"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// RegisterAPI wires the MongoDB REST endpoints, same shape as the MySQL and PostgreSQL ones
func RegisterAPI(mux *http.ServeMux, a *appctx.App) {
	h := func(pattern string, fn func(*appctx.App, http.ResponseWriter, *http.Request)) {
		apiregistry.Handle(mux, a, "mongodb", pattern, func(w http.ResponseWriter, r *http.Request) { fn(a, w, r) })
	}
	h("GET /api/mongodb/databases", apiMongoListDatabases)
	h("POST /api/mongodb/databases", apiMongoCreateDatabase)
	h("DELETE /api/mongodb/databases/{db_name}", apiMongoDeleteDatabase)
	h("GET /api/mongodb/databases/{db_name}/export", apiMongoExportDatabase)

	h("GET /api/mongodb/users", apiMongoListUsers)
	h("POST /api/mongodb/users", apiMongoCreateUser)
	h("DELETE /api/mongodb/users/{db_user}", apiMongoDeleteUser)
	h("PATCH /api/mongodb/users/{db_user}/password", apiMongoChangeUserPassword)

	h("POST /api/mongodb/grants", apiMongoGrant)
	h("DELETE /api/mongodb/grants", apiMongoRevoke)

	h("GET /api/mongodb/info", handleDatabasesInfo)
	h("POST /api/mongodb/wizard", apiMongoWizard)

	h("GET /api/mongodb/processlist", apiMongoProcesslist)
	h("POST /api/mongodb/processlist/{opid}/kill", apiMongoKillOp)
}

// RegisterImportAPI is the import route, behind the mongodb_import feature like the page
func RegisterImportAPI(mux *http.ServeMux, a *appctx.App) {
	apiregistry.Handle(mux, a, "mongodb_import", "POST /api/mongodb/databases/{db_name}/import", func(w http.ResponseWriter, r *http.Request) { apiMongoImportDatabase(a, w, r) })
}

func apiErr(w http.ResponseWriter, status int, msg string) {
	web.WriteJSON(w, status, map[string]string{"error": msg})
}

// apiMongoReady starts MongoDB when it's stopped and says whether it answers yet
func apiMongoReady(w http.ResponseWriter, r *http.Request, userContext string) bool {
	ctx := r.Context()
	docker.StartComposeServiceIfNotRunning(ctx, userContext, "mongodb")
	if !checkMongoInsideContainer(ctx, userContext) {
		apiErr(w, http.StatusServiceUnavailable, "MongoDB is still starting, try again in a moment.")
		return false
	}
	return true
}

func decodeBody(w http.ResponseWriter, r *http.Request, v any) bool {
	if err := json.NewDecoder(r.Body).Decode(v); err != nil {
		apiErr(w, http.StatusBadRequest, "Invalid JSON body.")
		return false
	}
	return true
}

func apiMongoListDatabases(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	_, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	if !apiMongoReady(w, r, userContext) {
		return
	}
	ctx := r.Context()
	dbs, listErr := mongomanager.ListDatabases(ctx, userContext)
	if listErr != nil {
		apiErr(w, http.StatusInternalServerError, listErr.Error())
		return
	}
	users, _ := mongomanager.ListUsers(ctx, userContext)
	assigned := map[string][]string{}
	for _, row := range assignedDatabases(users) {
		assigned[row["database"]] = strings.Split(row["users"], ",")
	}
	type dbEntry struct {
		Name          string   `json:"name"`
		SizeBytes     int64    `json:"size_bytes"`
		AssignedUsers []string `json:"assigned_users"`
	}
	out := make([]dbEntry, 0, len(dbs))
	for _, d := range dbs {
		u := assigned[d.Name]
		if u == nil {
			u = []string{}
		}
		out = append(out, dbEntry{Name: d.Name, SizeBytes: d.SizeBytes, AssignedUsers: u})
	}
	web.WriteJSON(w, http.StatusOK, map[string]any{"databases": out, "total": len(out)})
}

// apiMongoDBLimitReached reports the plan's database limit as an error when the account is at it
func apiMongoDBLimitReached(ctx context.Context, a *appctx.App, r *http.Request, count int) string {
	userID, _ := auth.UserID(r)
	injectedData, _ := a.InjectData(ctx, userID)
	planID, _ := injectedData["hosting_plan"].(int)
	plan, _ := a.QueryPlanDetailsByID(ctx, planID)
	limit := web.AtoiDefault(plan.DBLimit, 0)
	if limit == 0 || count < limit {
		return ""
	}
	return "Database limit reached for your hosting plan." + plan.UpgradeMessage()
}

func apiMongoCreateDatabase(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	var body struct {
		Name string `json:"name"`
	}
	if !decodeBody(w, r, &body) || !apiMongoReady(w, r, userContext) {
		return
	}
	name := strings.TrimSpace(body.Name)
	names := loadNames(ctx, userContext)
	if msg := checkNewDatabase(name, names); msg != "" {
		apiErr(w, http.StatusBadRequest, msg)
		return
	}
	if msg := apiMongoDBLimitReached(ctx, a, r, len(names.Databases)); msg != "" {
		apiErr(w, http.StatusConflict, msg)
		return
	}
	if createErr := mongomanager.CreateDatabase(ctx, userContext, name); createErr != nil {
		apiErr(w, http.StatusInternalServerError, "Failed to create database: "+createErr.Error())
		return
	}
	_ = logger.RecordUserAction(a.Config, currentUsername, "created MongoDB database "+name+" via API", reqip.ClientIP(r))
	web.WriteJSON(w, http.StatusCreated, map[string]string{"message": "Database '" + name + "' created."})
}

func apiMongoDeleteDatabase(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	name := r.PathValue("db_name")
	switch {
	case !validators.IsValidIdentifier(name):
		apiErr(w, http.StatusBadRequest, "Invalid database name.")
		return
	case isRestrictedDatabase(name):
		apiErr(w, http.StatusBadRequest, "This is a system database that cannot be deleted.")
		return
	}
	if !apiMongoReady(w, r, userContext) {
		return
	}
	if dropErr := mongomanager.DropDatabase(r.Context(), userContext, name); dropErr != nil {
		apiErr(w, http.StatusInternalServerError, "Error deleting database "+name+": "+dropErr.Error())
		return
	}
	_ = logger.RecordUserAction(a.Config, currentUsername, "deleted MongoDB database "+name+" via API", reqip.ClientIP(r))
	web.WriteJSON(w, http.StatusOK, map[string]string{"message": "Database '" + name + "' deleted."})
}

// apiMongoExportDatabase streams a mongodump archive, ?format=gzip compresses it
func apiMongoExportDatabase(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	name := r.PathValue("db_name")
	format := r.URL.Query().Get("format")
	switch {
	case !validators.IsValidIdentifier(name):
		apiErr(w, http.StatusBadRequest, "Invalid database name.")
		return
	case isRestrictedDatabase(name):
		apiErr(w, http.StatusBadRequest, "This database cannot be exported.")
		return
	case format != "" && format != "archive" && format != "gzip":
		apiErr(w, http.StatusBadRequest, "format has to be archive or gzip.")
		return
	}
	if !apiMongoReady(w, r, userContext) {
		return
	}
	args := []string{"exec", "mongodb", "sh", "-c", mongoToolAuth, "mongodump", "--quiet", "--archive", "--db", name}
	ext := ".archive"
	if format == "gzip" {
		args = append(args, "--gzip")
		ext = ".archive.gz"
	}
	dump := podmanmanager.Command(r.Context(), userContext, podmanmanager.PodmanArgv(userContext, args...))
	if sendErr := dbexport.Send(w, dump, name+ext, "application/octet-stream", false); sendErr != nil {
		apiErr(w, http.StatusInternalServerError, "Failed to export database '"+name+"'.")
		return
	}
	_ = logger.RecordUserAction(a.Config, currentUsername, "exported MongoDB database "+name+" via API", reqip.ClientIP(r))
}

// apiMongoImportDatabase restores an uploaded .archive or .archive.gz into the database, replacing its collections
func apiMongoImportDatabase(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	name := r.PathValue("db_name")
	if !importDBNameRE.MatchString(name) || isRestrictedDatabase(name) {
		apiErr(w, http.StatusBadRequest, "Invalid database name.")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, (1<<30)+(1<<20))
	if mpErr := r.ParseMultipartForm(32 << 20); mpErr != nil {
		apiErr(w, http.StatusBadRequest, "Archive required (multipart field: 'file').")
		return
	}
	file, header, fileErr := r.FormFile("file")
	if fileErr != nil || header.Filename == "" {
		apiErr(w, http.StatusBadRequest, "Archive required (multipart field: 'file').")
		return
	}
	defer file.Close()
	filename := secureFilename(header.Filename)
	if !strings.HasSuffix(filename, ".archive") && !strings.HasSuffix(filename, ".archive.gz") {
		apiErr(w, http.StatusBadRequest, "Only .archive and .archive.gz files (from mongodump --archive) can be imported.")
		return
	}
	if !apiMongoReady(w, r, userContext) {
		return
	}
	targetDir := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_mongodb_dumps/_data/"
	tempPath := targetDir + filename
	ok, detail := importMongoDump(r.Context(), userContext, name, targetDir, tempPath, filename, file)
	if _, statErr := tenantfs.Stat(tempPath); statErr == nil {
		_ = tenantfs.Remove(tempPath)
	}
	if !ok {
		apiErr(w, http.StatusInternalServerError, "Import failed: "+detail)
		return
	}
	_ = logger.RecordUserAction(a.Config, currentUsername, "imported "+filename+" into MongoDB database "+name+" via API", reqip.ClientIP(r))
	web.WriteJSON(w, http.StatusOK, map[string]string{"message": "Imported " + filename + " into database '" + name + "'."})
}

func apiMongoListUsers(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	_, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	if !apiMongoReady(w, r, userContext) {
		return
	}
	_, users, listErr := listDatabasesAndUsers(r.Context(), userContext)
	if listErr != nil {
		apiErr(w, http.StatusInternalServerError, listErr.Error())
		return
	}
	type role struct {
		Role     string `json:"role"`
		Database string `json:"database"`
	}
	type userEntry struct {
		Username string `json:"username"`
		Roles    []role `json:"roles"`
	}
	out := make([]userEntry, 0, len(users))
	for _, u := range users {
		roles := make([]role, 0, len(u.Roles))
		for _, ro := range u.Roles {
			roles = append(roles, role{Role: ro.Role, Database: ro.DB})
		}
		out = append(out, userEntry{Username: u.Username, Roles: roles})
	}
	web.WriteJSON(w, http.StatusOK, map[string]any{"users": out, "total": len(out)})
}

func apiMongoCreateUser(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	var body struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if !decodeBody(w, r, &body) || !apiMongoReady(w, r, userContext) {
		return
	}
	user := strings.TrimSpace(body.Username)
	threshold := validators.ClampPasswordStrength(a.Config.Get("password_strength", ""), 50)
	if msg := checkNewUser(user, body.Password, threshold, loadNames(ctx, userContext)); msg != "" {
		apiErr(w, http.StatusBadRequest, msg)
		return
	}
	if createErr := mongomanager.CreateUser(ctx, userContext, user, body.Password); createErr != nil {
		apiErr(w, http.StatusInternalServerError, "Failed to create user: "+createErr.Error())
		return
	}
	_ = logger.RecordUserAction(a.Config, currentUsername, "created MongoDB user "+user+" via API", reqip.ClientIP(r))
	web.WriteJSON(w, http.StatusCreated, map[string]string{"message": "User '" + user + "' created."})
}

func apiMongoDeleteUser(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	user := r.PathValue("db_user")
	switch {
	case !validators.IsValidIdentifier(user):
		apiErr(w, http.StatusBadRequest, "Invalid user name.")
		return
	case isRestrictedUser(user):
		apiErr(w, http.StatusBadRequest, "This is a system username that cannot be deleted.")
		return
	}
	if !apiMongoReady(w, r, userContext) {
		return
	}
	if dropErr := mongomanager.DropUser(r.Context(), userContext, user); dropErr != nil {
		apiErr(w, http.StatusInternalServerError, "Error deleting user "+user+": "+dropErr.Error())
		return
	}
	_ = logger.RecordUserAction(a.Config, currentUsername, "deleted MongoDB user "+user+" via API", reqip.ClientIP(r))
	web.WriteJSON(w, http.StatusOK, map[string]string{"message": "User '" + user + "' deleted."})
}

func apiMongoChangeUserPassword(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	user := r.PathValue("db_user")
	var body struct {
		Password string `json:"password"`
	}
	if !decodeBody(w, r, &body) {
		return
	}
	switch {
	case !validators.IsValidIdentifier(user):
		apiErr(w, http.StatusBadRequest, "Invalid user name.")
		return
	case isRestrictedUser(user):
		apiErr(w, http.StatusBadRequest, "This is a system username that can not be edited.")
		return
	case !validators.IsPasswordStrongEnough(body.Password, validators.ClampPasswordStrength(a.Config.Get("password_strength", ""), 50)):
		apiErr(w, http.StatusBadRequest, "Password does not meet the required strength.")
		return
	case validators.IsBreachedPassword(r.Context(), body.Password):
		apiErr(w, http.StatusBadRequest, "This password has appeared in a data breach, please choose a different one.")
		return
	}
	if !apiMongoReady(w, r, userContext) {
		return
	}
	if changeErr := mongomanager.ChangeUserPassword(r.Context(), userContext, user, body.Password); changeErr != nil {
		apiErr(w, http.StatusInternalServerError, "Error changing password for user "+user+": "+changeErr.Error())
		return
	}
	_ = logger.RecordUserAction(a.Config, currentUsername, "changed password for MongoDB user "+user+" via API", reqip.ClientIP(r))
	web.WriteJSON(w, http.StatusOK, map[string]string{"message": "Password for user '" + user + "' changed."})
}

type grantBody struct {
	Username string `json:"username"`
	Database string `json:"database"`
	Role     string `json:"role"`
}

// checkGrant validates a grant/revoke body, the role defaults to readWrite
func checkGrant(b *grantBody) string {
	if b.Role == "" {
		b.Role = "readWrite"
	}
	switch {
	case !validators.IsValidIdentifier(b.Username):
		return "Invalid or missing user name."
	case !validators.IsValidIdentifier(b.Database):
		return "Invalid or missing database name."
	case isRestrictedUser(b.Username):
		return "This is a system username that can not be edited."
	case isRestrictedDatabase(b.Database):
		return "This is a system database that cannot be used."
	case !isValidRole(b.Role):
		return "Invalid role, use one of " + strings.Join(mongoRoles, ", ") + "."
	}
	return ""
}

func apiMongoGrant(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	var body grantBody
	if !decodeBody(w, r, &body) {
		return
	}
	if msg := checkGrant(&body); msg != "" {
		apiErr(w, http.StatusBadRequest, msg)
		return
	}
	if !apiMongoReady(w, r, userContext) {
		return
	}
	if grantErr := mongomanager.GrantRole(r.Context(), userContext, body.Username, body.Role, body.Database); grantErr != nil {
		apiErr(w, http.StatusInternalServerError, "Failed to assign user to database: "+grantErr.Error())
		return
	}
	_ = logger.RecordUserAction(a.Config, currentUsername, "granted "+body.Role+" on MongoDB database "+body.Database+" to "+body.Username+" via API", reqip.ClientIP(r))
	web.WriteJSON(w, http.StatusOK, map[string]string{"message": "User '" + body.Username + "' got " + body.Role + " on database '" + body.Database + "'."})
}

func apiMongoRevoke(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	var body grantBody
	if !decodeBody(w, r, &body) {
		return
	}
	if msg := checkGrant(&body); msg != "" {
		apiErr(w, http.StatusBadRequest, msg)
		return
	}
	if !apiMongoReady(w, r, userContext) {
		return
	}
	if revokeErr := mongomanager.RevokeRole(r.Context(), userContext, body.Username, body.Role, body.Database); revokeErr != nil {
		apiErr(w, http.StatusInternalServerError, "Failed to revoke role: "+revokeErr.Error())
		return
	}
	_ = logger.RecordUserAction(a.Config, currentUsername, "revoked "+body.Role+" on MongoDB database "+body.Database+" from "+body.Username+" via API", reqip.ClientIP(r))
	web.WriteJSON(w, http.StatusOK, map[string]string{"message": "Revoked " + body.Role + " on database '" + body.Database + "' from user '" + body.Username + "'."})
}

// apiMongoWizard creates a database and a user and gives the user a role on it in one go
func apiMongoWizard(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	var body struct {
		Database string `json:"database"`
		Username string `json:"username"`
		Password string `json:"password"`
		Role     string `json:"role"`
	}
	if !decodeBody(w, r, &body) || !apiMongoReady(w, r, userContext) {
		return
	}
	g := grantBody{Username: strings.TrimSpace(body.Username), Database: strings.TrimSpace(body.Database), Role: body.Role}
	names := loadNames(ctx, userContext)
	threshold := validators.ClampPasswordStrength(a.Config.Get("password_strength", ""), 50)
	if msg := checkNewDatabase(g.Database, names); msg != "" {
		apiErr(w, http.StatusBadRequest, msg)
		return
	}
	if msg := checkNewUser(g.Username, body.Password, threshold, names); msg != "" {
		apiErr(w, http.StatusBadRequest, msg)
		return
	}
	if msg := checkGrant(&g); msg != "" {
		apiErr(w, http.StatusBadRequest, msg)
		return
	}
	if msg := apiMongoDBLimitReached(ctx, a, r, len(names.Databases)); msg != "" {
		apiErr(w, http.StatusConflict, msg)
		return
	}
	if createErr := mongomanager.CreateDatabase(ctx, userContext, g.Database); createErr != nil {
		apiErr(w, http.StatusInternalServerError, "Failed to create database: "+createErr.Error())
		return
	}
	if createErr := mongomanager.CreateUser(ctx, userContext, g.Username, body.Password); createErr != nil {
		apiErr(w, http.StatusInternalServerError, "Database created, but failed to create user: "+createErr.Error())
		return
	}
	if grantErr := mongomanager.GrantRole(ctx, userContext, g.Username, g.Role, g.Database); grantErr != nil {
		apiErr(w, http.StatusInternalServerError, "Database and user created, but failed to grant role: "+grantErr.Error())
		return
	}
	_ = logger.RecordUserAction(a.Config, currentUsername, "used wizard to create MongoDB database "+g.Database+" and user "+g.Username+" via API", reqip.ClientIP(r))
	web.WriteJSON(w, http.StatusCreated, map[string]string{
		"message": "Database '" + g.Database + "' and user '" + g.Username + "' created.", "database": g.Database, "username": g.Username, "role": g.Role,
	})
}

func apiMongoProcesslist(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	_, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	if !apiMongoReady(w, r, userContext) {
		return
	}
	ops, opsErr := mongomanager.CurrentOps(r.Context(), userContext)
	if opsErr != nil {
		apiErr(w, http.StatusInternalServerError, "Error fetching process list: "+opsErr.Error())
		return
	}
	list := make([]ProcessRow, 0, len(ops))
	for _, op := range ops {
		list = append(list, ProcessRow{
			OpID: strconv.FormatInt(op.OpID, 10), User: op.User, Client: op.Client, AppName: op.AppName,
			Op: op.Op, NS: op.NS, SecsRunning: strconv.FormatInt(op.SecsRunning, 10), WaitingForLock: op.WaitingForLock,
			Command: op.Command, Desc: op.Desc, Killable: opKillable(op),
		})
	}
	web.WriteJSON(w, http.StatusOK, map[string]any{"processlist": list})
}

func apiMongoKillOp(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	_, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	opid := r.PathValue("opid")
	if killErr := killOp(r.Context(), userContext, opid); killErr != nil {
		status := http.StatusInternalServerError
		switch {
		case errors.Is(killErr, errInvalidOpID):
			status = http.StatusBadRequest
		case errors.Is(killErr, errOpNotFound):
			status = http.StatusNotFound
		case errors.Is(killErr, errOpProtected):
			status = http.StatusForbidden
		}
		apiErr(w, status, killErr.Error())
		return
	}
	_ = logger.RecordUserAction(a.Config, currentUsername, "killed MongoDB operation "+opid+" via API", reqip.ClientIP(r))
	web.WriteJSON(w, http.StatusOK, map[string]string{"message": "Operation " + opid + " killed."})
}
