package flarum

import (
	"path/filepath"
	"regexp"

	"gist.github.com/stefanpejcic/openpanel/internal/core/siteurl"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
)

// config.php keeps the site's URL, so the clone needs it rewritten or it points at the old domain

var (
	cloneFlarumDatabaseRE = regexp.MustCompile(`'database'\s*=>\s*'.*?',`)
	cloneFlarumUsernameRE = regexp.MustCompile(`'username'\s*=>\s*'.*?',`)
	cloneFlarumPasswordRE = regexp.MustCompile(`'password'\s*=>\s*'.*?',`)
	cloneFlarumURLRE      = regexp.MustCompile(`'url'\s*=>\s*'.*?',`)
)

func cloneConfig(c *cmsapp.Clone) map[string]any {
	_ = tenantfs.Chmod(filepath.Join(c.DstPath, "config.php"), 0o644)
	return c.RewriteConfig("config.php", func(s string) string {
		s = cloneFlarumDatabaseRE.ReplaceAllLiteralString(s, "'database' => '"+cmsapp.EscapePHPSingleQuoted(c.DstDB)+"',")
		s = cloneFlarumUsernameRE.ReplaceAllLiteralString(s, "'username' => '"+cmsapp.EscapePHPSingleQuoted(c.DstDBUser)+"',")
		s = cloneFlarumPasswordRE.ReplaceAllLiteralString(s, "'password' => '"+cmsapp.EscapePHPSingleQuoted(c.DstDBUserPassword)+"',")
		return cloneFlarumURLRE.ReplaceAllLiteralString(s, "'url' => '"+siteurl.Of(cmsapp.EscapePHPSingleQuoted(c.DstDomainWithSubdir))+"',")
	}, "Failed to set 'database' in config.php")
}
