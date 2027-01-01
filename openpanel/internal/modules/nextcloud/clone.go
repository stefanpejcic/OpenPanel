package nextcloud

import (
	"regexp"
	"strings"

	"gist.github.com/stefanpejcic/openpanel/internal/core/siteurl"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
)

// config.php is changed as text since occ needs a matching PHP, instanceid stays so data/appdata_<instanceid> still fits

var (
	cloneNCDataDirRE   = regexp.MustCompile(`'datadirectory'\s*=>\s*'.*?',`)
	cloneNCOverwriteRE = regexp.MustCompile(`'overwrite\.cli\.url'\s*=>\s*'.*?',`)
	cloneNCDBNameRE    = regexp.MustCompile(`'dbname'\s*=>\s*'.*?',`)
	cloneNCDBUserRE    = regexp.MustCompile(`'dbuser'\s*=>\s*'.*?',`)
	cloneNCDBPasswdRE  = regexp.MustCompile(`'dbpassword'\s*=>\s*'.*?',`)
	// matches trusted_domains index 1, right after the always-present "0 => 'localhost'," line - see install.go for why index 1 holds the site's domain
	cloneNCTrustedDomainRE = regexp.MustCompile(`(0 => 'localhost',\s*\n\s*1 => )'.*?'(,)`)
)

func cloneConfig(c *cmsapp.Clone) map[string]any {
	return c.RewriteConfig("config/config.php", func(s string) string {
		s = cloneNCDataDirRE.ReplaceAllLiteralString(s, "'datadirectory' => '"+cmsapp.EscapePHPSingleQuoted(strings.TrimSuffix(c.Docroot, "/")+"/data")+"',")
		s = cloneNCOverwriteRE.ReplaceAllLiteralString(s, "'overwrite.cli.url' => '"+siteurl.Of(cmsapp.EscapePHPSingleQuoted(c.DstDomainWithSubdir))+"',")
		s = cloneNCDBNameRE.ReplaceAllLiteralString(s, "'dbname' => '"+cmsapp.EscapePHPSingleQuoted(c.DstDB)+"',")
		s = cloneNCDBUserRE.ReplaceAllLiteralString(s, "'dbuser' => '"+cmsapp.EscapePHPSingleQuoted(c.DstDBUser)+"',")
		s = cloneNCDBPasswdRE.ReplaceAllLiteralString(s, "'dbpassword' => '"+cmsapp.EscapePHPSingleQuoted(c.DstDBUserPassword)+"',")
		return cloneNCTrustedDomainRE.ReplaceAllString(s, "${1}'"+cmsapp.EscapePHPSingleQuoted(c.DstDomain)+"'${2}")
	}, "Failed to set dbname in config.php")
}
