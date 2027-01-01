package mysql

import (
	"path/filepath"
	"regexp"
	"strings"

	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
	"gopkg.in/yaml.v3"
)

const mysqlSocketMount = "./sockets/mysqld:/var/run/mysqld"

// userHomeRoot is where per-user compose files and php.ini copies live, swapped in tests
var userHomeRoot = "/home"

var (
	mysqliSocketRE = regexp.MustCompile(`(?m)^\s*mysqli\.default_socket\s*=\s*"?/var/run/mysqld/mysqld\.sock"?\s*$`)
	pdoSocketRE    = regexp.MustCompile(`(?m)^\s*pdo_mysql\.default_socket\s*=\s*"?/var/run/mysqld/mysqld\.sock"?\s*$`)
)

// AppDBHost is the DB host to write into app configs: localhost (unix socket) when every PHP container of the user can reach the socket, otherwise the mysql/mariadb service name
func AppDBHost(userContext, mysqlVersion string) string {
	if mysqlSocketReady(userContext) {
		return "localhost"
	}
	return mysqlVersion
}

// dbEngine is MySQLEngine with the hosts this account really uses
func dbEngine(userContext, mysqlVersion string) web.DBEngine {
	e := web.MySQLEngine
	if mysqlVersion == "" {
		return e
	}
	e.Host = AppDBHost(userContext, mysqlVersion)
	if e.Host != mysqlVersion {
		e.OtherHost = mysqlVersion
	}
	return e
}

// mysqlSocketReady checks all php-fpm/litespeed services mount the socket dir and all php.ini copies point PHP at it, users created before this was added have neither
func mysqlSocketReady(userContext string) bool {
	if userContext == "" || strings.ContainsAny(userContext, "/.") {
		return false
	}
	home := filepath.Join(userHomeRoot, userContext)

	raw, err := tenantfs.ReadFile(filepath.Join(home, "docker-compose.yml"))
	if err != nil {
		return false
	}
	var compose struct {
		Services map[string]struct {
			Volumes []any `yaml:"volumes"`
		} `yaml:"services"`
	}
	if yaml.Unmarshal(raw, &compose) != nil {
		return false
	}
	phpServices := 0
	for name, svc := range compose.Services {
		if !strings.HasPrefix(name, "php-fpm-") && name != "openlitespeed" && name != "litespeed" {
			continue
		}
		phpServices++
		mounted := false
		for _, v := range svc.Volumes {
			if s, ok := v.(string); ok && strings.TrimSpace(s) == mysqlSocketMount {
				mounted = true
				break
			}
		}
		if !mounted {
			return false
		}
	}
	if phpServices == 0 {
		return false
	}

	inis, _ := tenantfs.Glob(filepath.Join(home, "php.ini", "*.ini"))
	if len(inis) == 0 {
		return false
	}
	for _, p := range inis {
		content, err := tenantfs.ReadFile(p)
		if err != nil || !mysqliSocketRE.Match(content) || !pdoSocketRE.Match(content) {
			return false
		}
	}
	return true
}
