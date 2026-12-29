package moodle

import (
	"path/filepath"
	"regexp"

	"gist.github.com/stefanpejcic/openpanel/internal/core/appkit"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

var (
	moodleDBNameRE   = regexp.MustCompile(`CFG->dbname\s*=\s*'([^']*)'`)
	moodleDBPrefixRE = regexp.MustCompile(`CFG->prefix\s*=\s*'([^']*)'`)
)

// extractMoodleDatabaseInfoForBackup reads config.php from the app folder, the docroot is only a symlink to its public/
func extractMoodleDatabaseInfoForBackup(userContext, domain string) map[string]string {
	approotHostPath := filepath.Join("/home/"+userContext+"/docker-data/volumes", userContext+"_html_data/_data", appkit.SiteSlug(domain)+"_moodleapp")
	content, err := tenantfs.ReadFile(filepath.Join(approotHostPath, "config.php"))
	if err != nil {
		return map[string]string{"error": "config.php not found"}
	}
	text := string(content)

	nameMatch := moodleDBNameRE.FindStringSubmatch(text)
	if nameMatch == nil {
		return map[string]string{"error": "No database information found in config.php"}
	}
	info := map[string]string{"database_name": nameMatch[1], "database_prefix": "mdl_"}
	if prefixMatch := moodleDBPrefixRE.FindStringSubmatch(text); prefixMatch != nil {
		info["database_prefix"] = prefixMatch[1]
	}
	return info
}
