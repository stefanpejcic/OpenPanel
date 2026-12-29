package mediawiki

import (
	"path/filepath"
	"regexp"
	"strings"

	"gist.github.com/stefanpejcic/openpanel/internal/core/siteurl"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/webserver"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/crons"
)

// $wgServer and $wgScriptPath have to change to the new domain, and the clone needs its own runJobs cron job

var (
	cloneMediaWikiDBNameRE     = regexp.MustCompile(`\$wgDBname\s*=\s*"[^"]*"`)
	cloneMediaWikiDBUserRE     = regexp.MustCompile(`\$wgDBuser\s*=\s*"[^"]*"`)
	cloneMediaWikiDBPasswordRE = regexp.MustCompile(`\$wgDBpassword\s*=\s*"[^"]*"`)
	cloneMediaWikiServerRE     = regexp.MustCompile(`\$wgServer\s*=\s*"[^"]*"`)
	cloneMediaWikiScriptPathRE = regexp.MustCompile(`\$wgScriptPath\s*=\s*"[^"]*"`)
)

func cloneConfig(c *cmsapp.Clone) map[string]any {
	_ = tenantfs.Chmod(filepath.Join(c.DstPath, "LocalSettings.php"), 0o644)
	escapedPassword := strings.ReplaceAll(c.DstDBUserPassword, `"`, `\"`)
	dstScriptPath := ""
	if c.DstFolder != "" {
		dstScriptPath = "/" + c.DstFolder
	}
	// ReplaceAllStringFunc since ReplaceAllString would expand the "$wg..." prefix as a submatch reference and drop it
	return c.RewriteConfig("LocalSettings.php", func(s string) string {
		s = cloneMediaWikiDBNameRE.ReplaceAllStringFunc(s, func(string) string { return `$wgDBname = "` + c.DstDB + `"` })
		s = cloneMediaWikiDBUserRE.ReplaceAllStringFunc(s, func(string) string { return `$wgDBuser = "` + c.DstDBUser + `"` })
		s = cloneMediaWikiDBPasswordRE.ReplaceAllStringFunc(s, func(string) string { return `$wgDBpassword = "` + escapedPassword + `"` })
		s = cloneMediaWikiServerRE.ReplaceAllStringFunc(s, func(string) string { return `$wgServer = "` + siteurl.Of(c.DstDomain) + `"` })
		return cloneMediaWikiScriptPathRE.ReplaceAllStringFunc(s, func(string) string { return `$wgScriptPath = "` + dstScriptPath + `"` })
	}, "Failed to set 'wgDBname' in LocalSettings.php")
}

// cloneAddCron registers the clone's own runJobs.php job, the job queue doesn't run without it
func cloneAddCron(c *cmsapp.Clone) {
	webServer := webserver.GetEnvFileValue(c.UserContext, "WEB_SERVER")
	phpContainer := webServer
	if !strings.Contains(strings.ToLower(webServer), "litespeed") {
		phpContainer = "php-fpm-" + c.PHPVersion
	}
	cronCommand := "php " + c.Docroot + "/maintenance/runJobs.php --maxjobs=50"
	_ = crons.AddJob(c.Ctx, c.UserContext, mediawikiCronComment(c.DstDomainWithSubdir), "0 * * * * *", phpContainer, cronCommand, true)
}
