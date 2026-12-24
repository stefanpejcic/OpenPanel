package phpbb

import (
	"path/filepath"
	"regexp"

	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
)

// only the database settings change, phpBB takes its URL from the request

var (
	clonePhpbbDatabaseRE = regexp.MustCompile(`\$dbname\s*=\s*'.*?';`)
	clonePhpbbUsernameRE = regexp.MustCompile(`\$dbuser\s*=\s*'.*?';`)
	clonePhpbbPasswordRE = regexp.MustCompile(`\$dbpasswd\s*=\s*'.*?';`)
)

func cloneConfig(c *cmsapp.Clone) map[string]any {
	_ = tenantfs.Chmod(filepath.Join(c.DstPath, "config.php"), 0o644)
	return c.RewriteConfig("config.php", func(s string) string {
		s = clonePhpbbDatabaseRE.ReplaceAllString(s, "$$dbname = '"+cmsapp.EscapePHPSingleQuoted(c.DstDB)+"';")
		s = clonePhpbbUsernameRE.ReplaceAllString(s, "$$dbuser = '"+cmsapp.EscapePHPSingleQuoted(c.DstDBUser)+"';")
		return clonePhpbbPasswordRE.ReplaceAllString(s, "$$dbpasswd = '"+cmsapp.EscapePHPSingleQuoted(c.DstDBUserPassword)+"';")
	}, "Failed to set 'dbname' in config.php")
}
