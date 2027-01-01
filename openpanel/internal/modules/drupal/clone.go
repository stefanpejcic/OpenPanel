package drupal

import (
	"path/filepath"
	"regexp"

	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
)

// Drupal has no site URL in its config, links inside content still point at the old domain

var (
	cloneDrupalDatabaseRE = regexp.MustCompile(`'database'\s*=>\s*'.*?',`)
	cloneDrupalUsernameRE = regexp.MustCompile(`'username'\s*=>\s*'.*?',`)
	cloneDrupalPasswordRE = regexp.MustCompile(`'password'\s*=>\s*'.*?',`)
)

func cloneConfig(c *cmsapp.Clone) map[string]any {
	_ = tenantfs.Chmod(filepath.Join(c.DstPath, "sites", "default", "settings.php"), 0o644)
	return c.RewriteConfig("sites/default/settings.php", func(s string) string {
		s = cloneDrupalDatabaseRE.ReplaceAllLiteralString(s, "'database' => '"+cmsapp.EscapePHPSingleQuoted(c.DstDB)+"',")
		s = cloneDrupalUsernameRE.ReplaceAllLiteralString(s, "'username' => '"+cmsapp.EscapePHPSingleQuoted(c.DstDBUser)+"',")
		return cloneDrupalPasswordRE.ReplaceAllLiteralString(s, "'password' => '"+cmsapp.EscapePHPSingleQuoted(c.DstDBUserPassword)+"',")
	}, "Failed to set 'database' in settings.php")
}
