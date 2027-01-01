package opencart

import (
	"path/filepath"
	"regexp"

	"gist.github.com/stefanpejcic/openpanel/internal/core/siteurl"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/mysql"
)

// OpenCart keeps its URL and path in config.php and admin/config.php, HTTP_SERVER, HTTP_CATALOG and DIR_OPENCART are enough since the other DIR_* come from it

var (
	cloneOCHTTPServerRE  = regexp.MustCompile(`define\('HTTP_SERVER',\s*'.*?'\);`)
	cloneOCHTTPCatalogRE = regexp.MustCompile(`define\('HTTP_CATALOG',\s*'.*?'\);`)
	cloneOCDirOpenCartRE = regexp.MustCompile(`define\('DIR_OPENCART',\s*'.*?'\);`)
	cloneOCDBHostnameRE  = regexp.MustCompile(`define\('DB_HOSTNAME',\s*'.*?'\);`)
	cloneOCDBUsernameRE  = regexp.MustCompile(`define\('DB_USERNAME',\s*'.*?'\);`)
	cloneOCDBPasswordRE  = regexp.MustCompile(`define\('DB_PASSWORD',\s*'.*?'\);`)
	cloneOCDBDatabaseRE  = regexp.MustCompile(`define\('DB_DATABASE',\s*'.*?'\);`)
)

// cloneConfig rewrites both config.php and admin/config.php for the new domain, path and db
func cloneConfig(c *cmsapp.Clone) map[string]any {
	dstBaseURLPath := ""
	if c.DstFolder != "" {
		dstBaseURLPath = c.DstFolder + "/"
	}
	newHTTPServer := siteurl.Of(c.DstDomain) + "/" + dstBaseURLPath
	newHTTPCatalog := siteurl.Of(c.DstDomain) + "/" + dstBaseURLPath
	newDirOpenCart := "/var/www/html/" + c.DstDomainWithSubdir + "/"

	rewriteConfig := func(relPath string, isAdmin bool) error {
		fp := filepath.Join(c.DstPath, relPath)
		content, readErr := tenantfs.ReadFile(fp)
		if readErr != nil {
			return readErr
		}
		strContent := string(content)
		if isAdmin {
			strContent = cloneOCHTTPServerRE.ReplaceAllLiteralString(strContent, "define('HTTP_SERVER', '"+cmsapp.EscapePHPSingleQuoted(newHTTPServer+"admin/")+"');")
			strContent = cloneOCHTTPCatalogRE.ReplaceAllLiteralString(strContent, "define('HTTP_CATALOG', '"+cmsapp.EscapePHPSingleQuoted(newHTTPCatalog)+"');")
		} else {
			strContent = cloneOCHTTPServerRE.ReplaceAllLiteralString(strContent, "define('HTTP_SERVER', '"+cmsapp.EscapePHPSingleQuoted(newHTTPServer)+"');")
		}
		strContent = cloneOCDirOpenCartRE.ReplaceAllLiteralString(strContent, "define('DIR_OPENCART', '"+cmsapp.EscapePHPSingleQuoted(newDirOpenCart)+"');")
		strContent = cloneOCDBHostnameRE.ReplaceAllLiteralString(strContent, "define('DB_HOSTNAME', '"+mysql.AppDBHost(c.UserContext, c.MySQLVersion)+"');")
		strContent = cloneOCDBUsernameRE.ReplaceAllLiteralString(strContent, "define('DB_USERNAME', '"+cmsapp.EscapePHPSingleQuoted(c.DstDBUser)+"');")
		strContent = cloneOCDBPasswordRE.ReplaceAllLiteralString(strContent, "define('DB_PASSWORD', '"+cmsapp.EscapePHPSingleQuoted(c.DstDBUserPassword)+"');")
		strContent = cloneOCDBDatabaseRE.ReplaceAllLiteralString(strContent, "define('DB_DATABASE', '"+cmsapp.EscapePHPSingleQuoted(c.DstDB)+"');")
		return tenantfs.WriteFile(fp, []byte(strContent), 0o644)
	}

	if rwErr := rewriteConfig("config.php", false); rwErr != nil {
		return map[string]any{"status": "error", "details": "config.php: " + rwErr.Error()}
	}
	if rwErr := rewriteConfig(filepath.Join("admin", "config.php"), true); rwErr != nil {
		return map[string]any{"status": "error", "details": "admin/config.php: " + rwErr.Error()}
	}
	return nil
}
