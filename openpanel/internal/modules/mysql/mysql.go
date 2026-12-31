// Package mysql has databases, users, privileges, import/export, configuration, remote access and the process list
package mysql

import (
	"context"
	"strconv"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/core/mysqlmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/webserver"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// stripQuotes strips a single layer of matching quotes, used here on raw config values before splitting them into restricted-name lists
func stripQuotes(s string) string {
	s = strings.TrimSpace(s)
	if len(s) >= 2 {
		if (strings.HasPrefix(s, `"`) && strings.HasSuffix(s, `"`)) ||
			(strings.HasPrefix(s, "'") && strings.HasSuffix(s, "'")) {
			return s[1 : len(s)-1]
		}
	}
	return s
}

// restrictedNames holds the admin-editable, space-separated lists of usernames/database names that are off-limits to account-level MySQL operations, parsed once from config, not per-request
type restrictedNames struct {
	users     []string
	usersSQL  string
	databases []string
	dbsSQL    string
}

var restricted restrictedNames

// loadRestrictedNames parses the mysql_restricted_usernames/mysql_restricted_databases config values, called once from Register()
func loadRestrictedNames(a *appctx.App) {
	usersRaw := stripQuotes(a.Config.Get("mysql_restricted_usernames",
		"mysql.sys mysql sys mariadb.sys phpmyadmin mysql.session mysql.infoschema root debian-sys-maint healthcheck percona.telemetry"))
	restricted.users = splitTrimQuotes(usersRaw)
	restricted.usersSQL = sqlQuotedList(restricted.users)

	dbsRaw := stripQuotes(a.Config.Get("mysql_restricted_databases",
		"information_schema performance_schema mysql phpmyadmin sys mariadb.sys"))
	restricted.databases = splitTrimQuotes(dbsRaw)
	restricted.dbsSQL = sqlQuotedList(restricted.databases)
}

func splitTrimQuotes(raw string) []string {
	var out []string
	for _, f := range strings.Fields(raw) {
		f = strings.Trim(strings.TrimSpace(f), `"'`)
		out = append(out, f)
	}
	return out
}

func sqlQuotedList(names []string) string {
	quoted := make([]string, len(names))
	for i, n := range names {
		quoted[i] = "'" + n + "'"
	}
	return strings.Join(quoted, ", ")
}

func isRestrictedUser(name string) bool {
	lower := strings.ToLower(name)
	for _, u := range restricted.users {
		if u == lower {
			return true
		}
	}
	return false
}

func isRestrictedDatabase(name string) bool {
	for _, d := range restricted.databases {
		if d == name {
			return true
		}
	}
	return false
}

// mysqlStartupTime is the max SELECT 1 retry attempts when retry=true, read once at Register() time from the mysql_startup_time config value
var mysqlStartupTime = 10

// mysqlImportMaxSizeGB is the max upload size for a database import, read once at Register() time from the mysql_import_max_size_gb config value
var mysqlImportMaxSizeGB = "1"

// ImportBodyLimit is the biggest import request, the dump plus 1 MB for the rest of the form
func ImportBodyLimit() int64 {
	return int64(web.AtoiDefault(mysqlImportMaxSizeGB, 1))<<30 + 1<<20
}

func loadTuningConfig(a *appctx.App) {
	if v, err := strconv.Atoi(a.Config.Get("mysql_startup_time", "10")); err == nil {
		mysqlStartupTime = v
	}
	mysqlImportMaxSizeGB = a.Config.Get("mysql_import_max_size_gb", "1")
}

// escapeMySQLString applies the minimal escaping needed for a value interpolated into a single-quoted SQL string literal (backslash first, so it doesn't double-escape the quote's own escape)
func escapeMySQLString(value string) string {
	value = strings.ReplaceAll(value, `\`, `\\`)
	value = strings.ReplaceAll(value, `'`, `\'`)
	return value
}

// GetMySQLVersion returns the configured MySQL server type (mysql/mariadb), memoized 6h
func GetMySQLVersion(ctx context.Context, a *appctx.App, userContext string) string {
	version, _ := cache.Memoize(ctx, a.Cache, "get_mysql_version:"+userContext, 6*time.Hour, func() (string, error) {
		return webserver.GetEnvFileValue(userContext, "MYSQL_TYPE"), nil
	})
	return version
}

// CheckMySQLInsideContainer confirms the per-user mysqld actually answers SELECT 1, optionally retrying once a second for up to mysqlStartupTime attempts (the wp-install-style call site)
func CheckMySQLInsideContainer(ctx context.Context, userContext string, retry bool) bool {
	attempt := 0
	for {
		if _, err := mysqlmanager.Exec(ctx, userContext, "SELECT 1", ""); err == nil {
			return true
		}
		attempt++
		if retry && attempt < mysqlStartupTime {
			time.Sleep(time.Second)
			continue
		}
		return false
	}
}

// CheckMySQLNotTemporary keeps trying SELECT 1 for up to 30s more, mysqlVersion is unused
func CheckMySQLNotTemporary(ctx context.Context, userContext, mysqlVersion string) bool {
	const attempts = 6
	for i := 0; i < attempts; i++ {
		if _, err := mysqlmanager.Exec(ctx, userContext, "SELECT 1", ""); err == nil {
			return true
		}
		time.Sleep(5 * time.Second)
	}
	return false
}

// resolveContainerHealth does a live SELECT 1 when podman says unhealthy, its health status can be a few seconds old
func resolveContainerHealth(ctx context.Context, userContext string, status docker.ContainerStatus) string {
	// without the socket a query waits up to 15s for it to show up
	if status.Health == "healthy" || status.State != "running" || !mysqlmanager.SocketExists(userContext) {
		return status.Health
	}
	if CheckMySQLInsideContainer(ctx, userContext, false) {
		return "healthy"
	}
	return status.Health
}

// toStringCell turns a result cell into a string, the driver gives []byte for text columns
func toStringCell(v any) string {
	switch t := v.(type) {
	case nil:
		return ""
	case string:
		return t
	case []byte:
		return string(t)
	case int64:
		return strconv.FormatInt(t, 10)
	case uint64:
		return strconv.FormatUint(t, 10)
	case int32:
		return strconv.FormatInt(int64(t), 10)
	default:
		return ""
	}
}

// toFloatCell converts one mysqlmanager.Exec result cell (typically a ROUND(...) aggregate) to a float64, tolerating the driver's []byte encoding the same way mysqlmanager.ToInt does for integers
func toFloatCell(v any) float64 {
	switch t := v.(type) {
	case float64:
		return t
	case float32:
		return float64(t)
	case []byte:
		f, _ := strconv.ParseFloat(string(t), 64)
		return f
	case string:
		f, _ := strconv.ParseFloat(t, 64)
		return f
	default:
		return 0
	}
}

// mysqlContainerStatusDetail is the text in the empty table while the service isn't ready, "" when it is
func mysqlContainerStatusDetail(containerState, healthStatus string) string {
	switch containerState {
	case "not_found":
		return "Service installation is underway and may take up to one minute."
	case "created":
		return "Service has been created but not yet started. Start it from the Services page."
	case "restarting":
		return "Service is restarting. This may indicate a configuration error or a crash — check the logs on the Services page."
	case "paused":
		return "Service is paused. Resume it from the Services page."
	case "exited":
		return "Service has stopped. This is usually caused by resource exhaustion — increase resource limits for this service and then restart it from the Services page."
	case "removing":
		return "Service is being deleted. Please wait for the process to complete."
	case "dead":
		return "Service has crashed and cannot recover. This is usually caused by resource exhaustion — check the logs on the Services page."
	case "running":
		switch healthStatus {
		case "healthy":
			return ""
		case "unhealthy":
			return "Service is unhealthy. Try restarting it from Services, or contact your administrator."
		case "starting":
			return "Service is active, but the databases are still initializing."
		default:
			return "Unable to retrieve service status. Please contact your administrator."
		}
	default:
		return "Unable to retrieve service status. Please contact your administrator."
	}
}

// isSystemMySQLDatabase is true for built-in databases, they get a badge instead of actions
func isSystemMySQLDatabase(name string) bool {
	switch name {
	case "information_schema", "mysql", "phpmyadmin", "performance_schema", "sys", "mariadb.sys":
		return true
	default:
		return false
	}
}

// mysqlWarningFlashMessage is the short message above the table, with %(service)s and %(state)s
func mysqlWarningFlashMessage(mysqlVersion, containerState, healthStatus string) string {
	switch {
	case containerState == "not_found":
		return "%(service)s service is not yet installed. Starting it in the background.."
	case containerState != "running":
		return "%(service)s service is not accessible. Current status: %(state)s."
	case healthStatus == "unhealthy":
		return "%(service)s is running but still initializing. If it stays in this state for more than 60s, check the logs."
	case healthStatus == "starting":
		return "%(service)s is starting. It is not ready to handle queries yet."
	case healthStatus != "healthy":
		return "%(service)s is running, but health status is unknown. It may or may not be ready to handle queries."
	default:
		return ""
	}
}
