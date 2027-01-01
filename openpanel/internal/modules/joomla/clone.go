package joomla

import (
	"regexp"

	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
)

// Joomla has no site URL in its config, links inside articles still point at the old domain

var (
	cloneJoomlaUserRE     = regexp.MustCompile(`\$user\s*=\s*'.*?';`)
	cloneJoomlaPasswordRE = regexp.MustCompile(`\$password\s*=\s*'.*?';`)
	cloneJoomlaDBRE       = regexp.MustCompile(`\$db\s*=\s*'.*?';`)
)

func cloneConfig(c *cmsapp.Clone) map[string]any {
	// "$$" is a literal "$" in ReplaceAllString, needed for configuration.php's "public $propertyName = ...;" syntax
	return c.RewriteConfig("configuration.php", func(s string) string {
		s = cloneJoomlaUserRE.ReplaceAllLiteralString(s, "$user = '"+cmsapp.EscapePHPSingleQuoted(c.DstDBUser)+"';")
		s = cloneJoomlaPasswordRE.ReplaceAllLiteralString(s, "$password = '"+cmsapp.EscapePHPSingleQuoted(c.DstDBUserPassword)+"';")
		return cloneJoomlaDBRE.ReplaceAllLiteralString(s, "$db = '"+cmsapp.EscapePHPSingleQuoted(c.DstDB)+"';")
	}, "Failed to set $db in configuration.php")
}
