package phpbb

import (
	"path/filepath"
	"regexp"
	"strings"

	"gist.github.com/stefanpejcic/openpanel/internal/core/appkit"
	"gist.github.com/stefanpejcic/openpanel/internal/core/mysqlmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

var (
	clonePhpbbDatabaseRE = regexp.MustCompile(`\$dbname\s*=\s*'.*?';`)
	clonePhpbbUsernameRE = regexp.MustCompile(`\$dbuser\s*=\s*'.*?';`)
	clonePhpbbPasswordRE = regexp.MustCompile(`\$dbpasswd\s*=\s*'.*?';`)
	phpbbTablePrefixRE   = regexp.MustCompile(`\$table_prefix\s*=\s*['"]([A-Za-z0-9_]*)['"]\s*;`)
)

func cloneConfig(c *cmsapp.Clone) map[string]any {
	_ = tenantfs.Chmod(filepath.Join(c.DstPath, "config.php"), 0o644)
	var prefix string
	if errBody := c.RewriteConfig("config.php", func(s string) string {
		prefix = tablePrefix(s)
		// literal, a $ in the password would be read as a group of the regex
		s = clonePhpbbDatabaseRE.ReplaceAllLiteralString(s, "$dbname = '"+cmsapp.EscapePHPSingleQuoted(c.DstDB)+"';")
		s = clonePhpbbUsernameRE.ReplaceAllLiteralString(s, "$dbuser = '"+cmsapp.EscapePHPSingleQuoted(c.DstDBUser)+"';")
		return clonePhpbbPasswordRE.ReplaceAllLiteralString(s, "$dbpasswd = '"+cmsapp.EscapePHPSingleQuoted(c.DstDBUserPassword)+"';")
	}, "Failed to set 'dbname' in config.php"); errBody != nil {
		return errBody
	}
	// the cache has the address and settings of the source, phpBB makes it again
	cache := filepath.Join(c.DstPath, "cache")
	entries, _ := tenantfs.ReadDir(cache)
	for _, e := range entries {
		// these two keep visitors out of it
		if e.Name() != ".htaccess" && e.Name() != "index.htm" {
			_ = tenantfs.RemoveAll(filepath.Join(cache, e.Name()))
		}
	}
	if err := mysqlmanager.ExecSeq(c.Ctx, c.UserContext, c.DstDB, cloneAddressQueries(prefix, c.DstDomainWithSubdir, strings.ToLower(appkit.RandomString(5)))...); err != nil {
		return map[string]any{"status": "error", "step": "Failed to set the new address in the database", "details": err.Error()}
	}
	return nil
}

func tablePrefix(config string) string {
	if m := phpbbTablePrefixRE.FindStringSubmatch(config); m != nil {
		return m[1]
	}
	return "phpbb_"
}

// cloneVersion is what the clone's own database says, the API sends a version only when it's given one
func cloneVersion(c *cmsapp.Clone) string {
	if content, err := tenantfs.ReadFile(filepath.Join(c.DstPath, "config.php")); err == nil {
		rows, _ := mysqlmanager.Exec(c.Ctx, c.UserContext, "SELECT config_value FROM `"+tablePrefix(string(content))+"config` WHERE config_name = 'version'", c.DstDB)
		if len(rows) == 1 {
			if v, _ := rows[0][0].([]byte); phpbbVersionRE.Match(v) {
				return string(v)
			}
		}
	}
	return web.FormOr(c.R, "version", phpbbVersion)
}

// cloneAddressQueries set the address phpBB keeps in its config table, with the source's cookie domain nobody can log in to the clone
func cloneAddressQueries(prefix, site, cookieSuffix string) []string {
	addr := addressOf(site)
	secure := "0"
	if addr.secure {
		secure = "1"
	}
	cookieDomain := addr.host
	// same as phpBB's installer does
	if strings.HasPrefix(cookieDomain, "www.") {
		cookieDomain = strings.TrimPrefix(cookieDomain, "www")
	}
	var queries []string
	for _, v := range [][2]string{
		{"server_name", addr.host}, {"script_path", addr.path}, {"server_protocol", addr.protocol}, {"server_port", addr.port},
		{"cookie_domain", cookieDomain}, {"cookie_path", "/"}, {"cookie_secure", secure},
		// cookies of example.com are sent to a clone on its subdomain too, with the same name they mix up
		{"cookie_name", "phpbb3_" + cookieSuffix},
	} {
		queries = append(queries, "UPDATE `"+prefix+"config` SET config_value = '"+strings.ReplaceAll(v[1], "'", "''")+"' WHERE config_name = '"+v[0]+"'")
	}
	return queries
}

type phpbbAddress struct {
	host, path, protocol, port string
	secure                     bool
}

// addressOf splits a site, a domain with an optional subfolder, the way phpBB wants it
func addressOf(site string) phpbbAddress {
	host, folder, _ := strings.Cut(site, "/")
	a := phpbbAddress{host: host, path: "/" + strings.Trim(folder, "/"), protocol: "https://", port: "443", secure: true}
	// Tor has only http
	if strings.HasSuffix(strings.ToLower(host), ".onion") {
		a.protocol, a.port, a.secure = "http://", "80", false
	}
	return a
}
