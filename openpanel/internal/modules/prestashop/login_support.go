package prestashop

import (
	"path/filepath"
	"regexp"
	"strings"

	"gist.github.com/stefanpejcic/openpanel/internal/core/appkit"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

var (
	dbNameRE   = regexp.MustCompile(`'database_name'\s*=>\s*'([^']*)'`)
	dbPrefixRE = regexp.MustCompile(`'database_prefix'\s*=>\s*'([^']*)'`)
)

// extractPrestashopDatabaseInfoForLogin is a local copy of websites.extractPrestashopDatabaseInfo (unexported there, duplicated here like the other CMS modules do), only populates the fields handlePrestashopLogin needs
func extractPrestashopDatabaseInfoForLogin(userContext, directory string) map[string]string {
	const wwwPrefix = "/var/www/html/"
	if !appkit.SafeDocroot(directory) {
		return map[string]string{"error": "invalid docroot"}
	}
	mappedDir := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/" + strings.TrimPrefix(directory, wwwPrefix)
	content, err := tenantfs.ReadFile(filepath.Join(mappedDir, "app", "config", "parameters.php"))
	if err != nil {
		return map[string]string{"error": "app/config/parameters.php not found"}
	}
	text := string(content)

	nameMatch := dbNameRE.FindStringSubmatch(text)
	if nameMatch == nil {
		return map[string]string{"error": "No database information found in app/config/parameters.php"}
	}
	info := map[string]string{"database_name": nameMatch[1], "database_prefix": "ps_"}
	if prefixMatch := dbPrefixRE.FindStringSubmatch(text); prefixMatch != nil {
		info["database_prefix"] = prefixMatch[1]
	}
	return info
}
