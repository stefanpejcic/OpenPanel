package prestashop

import (
	"path/filepath"
	"regexp"
	"strings"

	"gist.github.com/stefanpejcic/openpanel/internal/core/mysqlmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/siteurl"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
)

// same shape as wordpress handleCloneWordPress via cmsclone, but PrestaShop keeps its domain in {prefix}shop_url so that row is updated after the import

var (
	clonePrestaDBNameRE   = regexp.MustCompile(`'database_name'\s*=>\s*'.*?',`)
	clonePrestaDBUserRE   = regexp.MustCompile(`'database_user'\s*=>\s*'.*?',`)
	clonePrestaDBPasswdRE = regexp.MustCompile(`'database_password'\s*=>\s*'.*?',`)
)

// var/cache/{prod,dev} holds a compiled service container with the source site's DB credentials baked in, which 500s the clone's first request until cleared
func cloneClearCache(c *cmsapp.Clone) {
	_ = tenantfs.RemoveAll(filepath.Join(c.DstPath, "var", "cache", "prod"))
	_ = tenantfs.RemoveAll(filepath.Join(c.DstPath, "var", "cache", "dev"))
}

func cloneConfig(c *cmsapp.Clone) map[string]any {
	return c.RewriteConfig("app/config/parameters.php", func(s string) string {
		s = clonePrestaDBNameRE.ReplaceAllLiteralString(s, "'database_name' => '"+cmsapp.EscapePHPSingleQuoted(c.DstDB)+"',")
		s = clonePrestaDBUserRE.ReplaceAllLiteralString(s, "'database_user' => '"+cmsapp.EscapePHPSingleQuoted(c.DstDBUser)+"',")
		return clonePrestaDBPasswdRE.ReplaceAllLiteralString(s, "'database_password' => '"+cmsapp.EscapePHPSingleQuoted(c.DstDBUserPassword)+"',")
	}, "Failed to set database_name in parameters.php")
}

// cloneShopURL points the clone's ps_shop_url row at its new domain/subdirectory, same fix install.go applies via --domain/--base_uri
func cloneShopURL(c *cmsapp.Clone) {
	dstSubdirURI := "/"
	if c.DstFolder != "" {
		dstSubdirURI = "/" + c.DstFolder + "/"
	}
	escapedDstDomain := escapeMySQLString(c.DstDomain)
	escapedURI := escapeMySQLString(dstSubdirURI)
	_, _ = mysqlmanager.Exec(c.Ctx, c.UserContext,
		"UPDATE `ps_shop_url` SET domain = '"+escapedDstDomain+"', domain_ssl = '"+escapedDstDomain+"', physical_uri = '"+escapedURI+"'",
		c.DstDB)
	// the copy keeps the setting of the source, and with it on a .onion shop redirects to https
	if siteurl.Secure(c.ProvidedDomain) != siteurl.Secure(c.DstDomain) {
		ssl := "0"
		if siteurl.Secure(c.DstDomain) {
			ssl = "1"
		}
		_, _ = mysqlmanager.Exec(c.Ctx, c.UserContext,
			"UPDATE `ps_configuration` SET value = '"+ssl+"' WHERE name IN ('PS_SSL_ENABLED', 'PS_SSL_ENABLED_EVERYWHERE')",
			c.DstDB)
	}
}

func escapeMySQLString(value string) string {
	value = strings.ReplaceAll(value, `\`, `\\`)
	value = strings.ReplaceAll(value, `'`, `\'`)
	return value
}
