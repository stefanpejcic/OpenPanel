package nextcloud

import (
	"path/filepath"
	"regexp"
	"strings"

	"gist.github.com/stefanpejcic/openpanel/internal/core/appkit"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

var (
	dbNameRE   = regexp.MustCompile(`'dbname'\s*=>\s*'([^']*)'`)
	dbPrefixRE = regexp.MustCompile(`'dbtableprefix'\s*=>\s*'([^']*)'`)
)

// extractNextcloudDatabaseInfoForLogin is a local copy of websites.extractNextcloudDatabaseInfo (unexported there, duplicated here like the other CMS modules do), only populates the fields handleNextcloudLogin needs
func extractNextcloudDatabaseInfoForLogin(userContext, directory string) map[string]string {
	const wwwPrefix = "/var/www/html/"
	if !appkit.SafeDocroot(directory) {
		return map[string]string{"error": "invalid docroot"}
	}
	mappedDir := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/" + strings.TrimPrefix(directory, wwwPrefix)
	content, err := tenantfs.ReadFile(filepath.Join(mappedDir, "config", "config.php"))
	if err != nil {
		return map[string]string{"error": "config/config.php not found"}
	}
	text := string(content)

	nameMatch := dbNameRE.FindStringSubmatch(text)
	if nameMatch == nil {
		return map[string]string{"error": "No database information found in config/config.php"}
	}
	info := map[string]string{"database_name": nameMatch[1], "database_prefix": "oc_"}
	if prefixMatch := dbPrefixRE.FindStringSubmatch(text); prefixMatch != nil {
		info["database_prefix"] = prefixMatch[1]
	}
	return info
}
