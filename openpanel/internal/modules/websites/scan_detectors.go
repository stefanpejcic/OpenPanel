package websites

import (
	"context"
	"path/filepath"
	"regexp"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

// one function per app type: find its config file, skip sites already listed, fix an empty or localhost DB host, check the database, add the site

// ---------------------- WordPress ---------------------- //

var (
	scanWPDBHostRE = regexp.MustCompile(`define\(\s*'DB_HOST'\s*,\s*'([^']*)'\s*\)`)
	scanWPDBNameRE = regexp.MustCompile(`define\(\s*'DB_NAME'\s*,\s*'([^']*)'\s*\)`)
)

func scanWordPress(ctx context.Context, a *appctx.App, files scanFiles, userID int, userContext, baseDirectory, wwwBaseDirectory, dbHost string, outcome *scanOutcome) {
	files.each("wp-config.php", func(path string) {
		root := filepath.Dir(path)
		containerRoot := strings.Replace(root, baseDirectory, wwwBaseDirectory, 1)
		siteName, domainName := siteNameAndDomain(containerRoot, wwwBaseDirectory)

		if !a.CheckDomainBelongsToUser(ctx, userID, domainName) || scanCheckSiteExists(a, siteName) {
			return
		}

		configFile := path
		content, readErr := tenantfs.ReadFile(configFile)
		if readErr != nil {
			return
		}
		text := string(content)
		nameMatch := scanWPDBNameRE.FindStringSubmatch(text)
		if nameMatch == nil {
			return
		}
		dbName := nameMatch[1]

		if _, ok := scanRepairHostInFile(configFile, text, scanWPDBHostRE, "define('DB_HOST', '"+dbHost+"')"); !ok {
			outcome.skipped = append(outcome.skipped, siteName+" (could not repair DB host in wp-config.php)")
			return
		}

		if !scanVerifyDB(ctx, userContext, dbName) {
			outcome.skipped = append(outcome.skipped, siteName+" (database '"+dbName+"' not reachable)")
			return
		}

		version := scanReadVersionSimple(filepath.Join(root, "wp-includes", "version.php"), wpScanVersionRE)
		if insertErr := insertScannedSite(ctx, a, siteName, domainName, "wordpress", version); insertErr != nil {
			outcome.skipped = append(outcome.skipped, siteName+" (insert failed: "+insertErr.Error()+")")
		} else {
			outcome.found = append(outcome.found, scanFound{cmsType: "wordpress", path: strings.TrimPrefix(containerRoot, wwwBaseDirectory), version: version})
		}
	})
}

// ---------------------- Joomla ---------------------- //

var (
	scanJoomlaHostRE   = regexp.MustCompile(`\$host\s*=\s*'([^']*)'`)
	scanJoomlaDBNameRE = regexp.MustCompile(`\$db\s*=\s*'([^']*)'`)
)

func scanJoomla(ctx context.Context, a *appctx.App, files scanFiles, userID int, userContext, baseDirectory, wwwBaseDirectory, dbHost string, outcome *scanOutcome) {
	files.each("configuration.php", func(path string) {
		root := filepath.Dir(path)
		containerRoot := strings.Replace(root, baseDirectory, wwwBaseDirectory, 1)
		siteName, domainName := siteNameAndDomain(containerRoot, wwwBaseDirectory)

		if !a.CheckDomainBelongsToUser(ctx, userID, domainName) || scanCheckSiteExists(a, siteName) {
			return
		}

		content, readErr := tenantfs.ReadFile(path)
		if readErr != nil {
			return
		}
		text := string(content)
		nameMatch := scanJoomlaDBNameRE.FindStringSubmatch(text)
		if nameMatch == nil {
			return
		}
		dbName := nameMatch[1]

		if _, ok := scanRepairHostInFile(path, text, scanJoomlaHostRE, "$$host = '"+dbHost+"'"); !ok {
			outcome.skipped = append(outcome.skipped, siteName+" (could not repair DB host in configuration.php)")
			return
		}

		if !scanVerifyDB(ctx, userContext, dbName) {
			outcome.skipped = append(outcome.skipped, siteName+" (database '"+dbName+"' not reachable)")
			return
		}

		version := scanJoomlaVersion(root)
		if insertErr := insertScannedSite(ctx, a, siteName, domainName, "joomla", version); insertErr != nil {
			outcome.skipped = append(outcome.skipped, siteName+" (insert failed: "+insertErr.Error()+")")
		} else {
			outcome.found = append(outcome.found, scanFound{cmsType: "joomla", path: strings.TrimPrefix(containerRoot, wwwBaseDirectory), version: version})
		}
	})
}

func scanJoomlaVersion(root string) string {
	content, err := tenantfs.ReadFile(filepath.Join(root, "libraries", "src", "Version.php"))
	if err != nil {
		return "Unknown"
	}
	text := string(content)
	major := joomlaMajorRE.FindStringSubmatch(text)
	minor := joomlaMinorRE.FindStringSubmatch(text)
	patch := joomlaPatchRE.FindStringSubmatch(text)
	if major == nil || minor == nil || patch == nil {
		return "Unknown"
	}
	return major[1] + "." + minor[1] + "." + patch[1]
}

// ---------------------- OpenCart ---------------------- //

var (
	scanOCDBHostnameRE = regexp.MustCompile(`define\('DB_HOSTNAME',\s*'([^']*)'\)`)
	scanOCDBDatabaseRE = regexp.MustCompile(`define\('DB_DATABASE',\s*'([^']*)'\)`)
)

func scanOpenCart(ctx context.Context, a *appctx.App, files scanFiles, userID int, userContext, baseDirectory, wwwBaseDirectory, dbHost string, outcome *scanOutcome) {
	files.each("config.php", func(path string) {
		root := filepath.Dir(path)
		content, readErr := tenantfs.ReadFile(path)
		if readErr != nil || !scanOCDBHostnameRE.Match(content) {
			return
		}
		if info, statErr := tenantfs.Stat(filepath.Join(root, "admin", "config.php")); statErr != nil || info.IsDir() {
			return
		}

		containerRoot := strings.Replace(root, baseDirectory, wwwBaseDirectory, 1)
		siteName, domainName := siteNameAndDomain(containerRoot, wwwBaseDirectory)

		if !a.CheckDomainBelongsToUser(ctx, userID, domainName) || scanCheckSiteExists(a, siteName) {
			return
		}

		text := string(content)
		nameMatch := scanOCDBDatabaseRE.FindStringSubmatch(text)
		if nameMatch == nil {
			return
		}
		dbName := nameMatch[1]

		if _, ok := scanRepairHostInFile(path, text, scanOCDBHostnameRE, "define('DB_HOSTNAME', '"+dbHost+"')"); !ok {
			outcome.skipped = append(outcome.skipped, siteName+" (could not repair DB host in config.php)")
			return
		}
		adminConfigPath := filepath.Join(root, "admin", "config.php")
		adminContent, _ := tenantfs.ReadFile(adminConfigPath)
		if _, ok := scanRepairHostInFile(adminConfigPath, string(adminContent), scanOCDBHostnameRE, "define('DB_HOSTNAME', '"+dbHost+"')"); !ok {
			outcome.skipped = append(outcome.skipped, siteName+" (could not repair DB host in admin/config.php)")
			return
		}

		if !scanVerifyDB(ctx, userContext, dbName) {
			outcome.skipped = append(outcome.skipped, siteName+" (database '"+dbName+"' not reachable)")
			return
		}

		version := scanReadVersionSimple(filepath.Join(root, "index.php"), openCartVersionRE)
		if insertErr := insertScannedSite(ctx, a, siteName, domainName, "opencart", version); insertErr != nil {
			outcome.skipped = append(outcome.skipped, siteName+" (insert failed: "+insertErr.Error()+")")
		} else {
			outcome.found = append(outcome.found, scanFound{cmsType: "opencart", path: strings.TrimPrefix(containerRoot, wwwBaseDirectory), version: version})
		}
	})
}

// ---------------------- Nextcloud ---------------------- //

var (
	scanNCDBHostRE = regexp.MustCompile(`'dbhost'\s*=>\s*'([^']*)'`)
	scanNCDBNameRE = regexp.MustCompile(`'dbname'\s*=>\s*'([^']*)'`)
)

func scanNextcloud(ctx context.Context, a *appctx.App, files scanFiles, userID int, userContext, baseDirectory, wwwBaseDirectory, dbHost string, outcome *scanOutcome) {
	files.each("config.php", func(path string) {
		if filepath.Base(filepath.Dir(path)) != "config" {
			return
		}
		root := filepath.Dir(filepath.Dir(path))
		containerRoot := strings.Replace(root, baseDirectory, wwwBaseDirectory, 1)
		siteName, domainName := siteNameAndDomain(containerRoot, wwwBaseDirectory)

		if !a.CheckDomainBelongsToUser(ctx, userID, domainName) || scanCheckSiteExists(a, siteName) {
			return
		}

		content, readErr := tenantfs.ReadFile(path)
		if readErr != nil {
			return
		}
		text := string(content)
		nameMatch := scanNCDBNameRE.FindStringSubmatch(text)
		if nameMatch == nil {
			return
		}
		dbName := nameMatch[1]

		if _, ok := scanRepairHostInFile(path, text, scanNCDBHostRE, "'dbhost' => '"+dbHost+"'"); !ok {
			outcome.skipped = append(outcome.skipped, siteName+" (could not repair DB host in config/config.php)")
			return
		}

		if !scanVerifyDB(ctx, userContext, dbName) {
			outcome.skipped = append(outcome.skipped, siteName+" (database '"+dbName+"' not reachable)")
			return
		}

		version := scanReadVersionSimple(filepath.Join(root, "version.php"), nextcloudVersionRE)
		if insertErr := insertScannedSite(ctx, a, siteName, domainName, "nextcloud", version); insertErr != nil {
			outcome.skipped = append(outcome.skipped, siteName+" (insert failed: "+insertErr.Error()+")")
		} else {
			outcome.found = append(outcome.found, scanFound{cmsType: "nextcloud", path: strings.TrimPrefix(containerRoot, wwwBaseDirectory), version: version})
		}
	})
}

// ---------------------- PrestaShop ---------------------- //

var (
	scanPSDBHostRE = regexp.MustCompile(`'database_host'\s*=>\s*'([^']*)'`)
	scanPSDBNameRE = regexp.MustCompile(`'database_name'\s*=>\s*'([^']*)'`)
)

func scanPrestashop(ctx context.Context, a *appctx.App, files scanFiles, userID int, userContext, baseDirectory, wwwBaseDirectory, dbHost string, outcome *scanOutcome) {
	files.each("parameters.php", func(path string) {
		if filepath.Base(filepath.Dir(path)) != "config" {
			return
		}
		appDir := filepath.Dir(filepath.Dir(path))
		if filepath.Base(appDir) != "app" {
			return
		}
		root := filepath.Dir(appDir)
		containerRoot := strings.Replace(root, baseDirectory, wwwBaseDirectory, 1)
		siteName, domainName := siteNameAndDomain(containerRoot, wwwBaseDirectory)

		if !a.CheckDomainBelongsToUser(ctx, userID, domainName) || scanCheckSiteExists(a, siteName) {
			return
		}

		content, readErr := tenantfs.ReadFile(path)
		if readErr != nil {
			return
		}
		text := string(content)
		nameMatch := scanPSDBNameRE.FindStringSubmatch(text)
		if nameMatch == nil {
			return
		}
		dbName := nameMatch[1]

		if _, ok := scanRepairHostInFile(path, text, scanPSDBHostRE, "'database_host' => '"+dbHost+"'"); !ok {
			outcome.skipped = append(outcome.skipped, siteName+" (could not repair DB host in app/config/parameters.php)")
			return
		}

		if !scanVerifyDB(ctx, userContext, dbName) {
			outcome.skipped = append(outcome.skipped, siteName+" (database '"+dbName+"' not reachable)")
			return
		}

		// the cache keeps the old database host and the site would answer 500
		_ = tenantfs.RemoveAll(filepath.Join(root, "var", "cache", "prod"))
		_ = tenantfs.RemoveAll(filepath.Join(root, "var", "cache", "dev"))

		version := scanReadVersionSimple(filepath.Join(root, "src", "Core", "Version.php"), prestashopVersionRE)
		if insertErr := insertScannedSite(ctx, a, siteName, domainName, "prestashop", version); insertErr != nil {
			outcome.skipped = append(outcome.skipped, siteName+" (insert failed: "+insertErr.Error()+")")
		} else {
			outcome.found = append(outcome.found, scanFound{cmsType: "prestashop", path: strings.TrimPrefix(containerRoot, wwwBaseDirectory), version: version})
		}
	})
}

// ---------------------- Drupal ---------------------- //

var (
	scanDrupalDBHostRE = regexp.MustCompile(`'host'\s*=>\s*'([^']*)'`)
	scanDrupalDBNameRE = regexp.MustCompile(`'database'\s*=>\s*'([^']*)'`)
	scanDrupalVerRE    = regexp.MustCompile(`"version":\s*"([^"]*)"`)
)

// stripPHPCommentLinesForScan drops lines starting with *, the examples in settings.php would match before the real values
func stripPHPCommentLinesForScan(content string) string {
	var codeLines []string
	for _, line := range strings.Split(content, "\n") {
		if strings.HasPrefix(strings.TrimSpace(line), "*") {
			continue
		}
		codeLines = append(codeLines, line)
	}
	return strings.Join(codeLines, "\n")
}

func scanDrupal(ctx context.Context, a *appctx.App, files scanFiles, userID int, userContext, baseDirectory, wwwBaseDirectory, dbHost string, outcome *scanOutcome) {
	files.each("settings.php", func(path string) {
		if filepath.Base(filepath.Dir(path)) != "default" {
			return
		}
		sitesDir := filepath.Dir(filepath.Dir(path))
		if filepath.Base(sitesDir) != "sites" {
			return
		}
		root := filepath.Dir(sitesDir)
		// the real docroot is web/ one level below the site, without this the site is added again as "<site>/web"
		if filepath.Base(root) == "web" {
			root = filepath.Dir(root)
		}
		containerRoot := strings.Replace(root, baseDirectory, wwwBaseDirectory, 1)
		siteName, domainName := siteNameAndDomain(containerRoot, wwwBaseDirectory)

		if !a.CheckDomainBelongsToUser(ctx, userID, domainName) || scanCheckSiteExists(a, siteName) {
			return
		}

		content, readErr := tenantfs.ReadFile(path)
		if readErr != nil {
			return
		}
		fullText := string(content)
		codeOnly := stripPHPCommentLinesForScan(fullText)
		nameMatch := scanDrupalDBNameRE.FindStringSubmatch(codeOnly)
		if nameMatch == nil {
			return
		}
		dbName := nameMatch[1]

		hostMatch := scanDrupalDBHostRE.FindStringSubmatch(codeOnly)
		host := ""
		if hostMatch != nil {
			host = hostMatch[1]
		}
		if host != dbHost && (host == "" || host == "localhost" || host == "127.0.0.1") {
			newContent := scanDrupalDBHostRE.ReplaceAllLiteralString(fullText, "'host' => '"+dbHost+"'")
			if newContent != fullText {
				if writeErr := tenantfs.WriteFile(path, []byte(newContent), 0o644); writeErr != nil {
					outcome.skipped = append(outcome.skipped, siteName+" (could not repair DB host in sites/default/settings.php)")
					return
				}
			}
		}

		if !scanVerifyDB(ctx, userContext, dbName) {
			outcome.skipped = append(outcome.skipped, siteName+" (database '"+dbName+"' not reachable)")
			return
		}

		version := scanDrupalVersion(root)
		if insertErr := insertScannedSite(ctx, a, siteName, domainName, "drupal", version); insertErr != nil {
			outcome.skipped = append(outcome.skipped, siteName+" (insert failed: "+insertErr.Error()+")")
		} else {
			outcome.found = append(outcome.found, scanFound{cmsType: "drupal", path: strings.TrimPrefix(containerRoot, wwwBaseDirectory), version: version})
		}
	})
}

func scanDrupalVersion(root string) string {
	content, err := tenantfs.ReadFile(filepath.Join(root, "composer.lock"))
	if err != nil {
		return "Unknown"
	}
	text := string(content)
	idx := strings.Index(text, `"name": "drupal/core-recommended"`)
	if idx == -1 {
		idx = strings.Index(text, `"name": "drupal/core"`)
	}
	if idx == -1 {
		return "Unknown"
	}
	m := scanDrupalVerRE.FindStringSubmatch(text[idx:])
	if m == nil {
		return "Unknown"
	}
	return m[1]
}

// ---------------------- Matomo ---------------------- //

var (
	scanMatomoDBHostRE = regexp.MustCompile(`(?m)^host\s*=\s*"([^"]*)"`)
	scanMatomoDBNameRE = regexp.MustCompile(`(?m)^dbname\s*=\s*"([^"]*)"`)
	scanMatomoVerRE    = matomoVersionRE
)

func scanMatomo(ctx context.Context, a *appctx.App, files scanFiles, userID int, userContext, baseDirectory, wwwBaseDirectory, dbHost string, outcome *scanOutcome) {
	files.each("config.ini.php", func(path string) {
		if filepath.Base(filepath.Dir(path)) != "config" {
			return
		}
		root := filepath.Dir(filepath.Dir(path))
		containerRoot := strings.Replace(root, baseDirectory, wwwBaseDirectory, 1)
		siteName, domainName := siteNameAndDomain(containerRoot, wwwBaseDirectory)

		if !a.CheckDomainBelongsToUser(ctx, userID, domainName) || scanCheckSiteExists(a, siteName) {
			return
		}

		content, readErr := tenantfs.ReadFile(path)
		if readErr != nil {
			return
		}
		text := string(content)
		nameMatch := scanMatomoDBNameRE.FindStringSubmatch(text)
		if nameMatch == nil {
			return
		}
		dbName := nameMatch[1]

		if _, ok := scanRepairHostInFile(path, text, scanMatomoDBHostRE, `host = "`+dbHost+`"`); !ok {
			outcome.skipped = append(outcome.skipped, siteName+" (could not repair DB host in config/config.ini.php)")
			return
		}

		if !scanVerifyDB(ctx, userContext, dbName) {
			outcome.skipped = append(outcome.skipped, siteName+" (database '"+dbName+"' not reachable)")
			return
		}

		version := scanReadVersionSimple(filepath.Join(root, "core", "Version.php"), scanMatomoVerRE)
		if insertErr := insertScannedSite(ctx, a, siteName, domainName, "matomo", version); insertErr != nil {
			outcome.skipped = append(outcome.skipped, siteName+" (insert failed: "+insertErr.Error()+")")
		} else {
			outcome.found = append(outcome.found, scanFound{cmsType: "matomo", path: strings.TrimPrefix(containerRoot, wwwBaseDirectory), version: version})
		}
	})
}

// ---------------------- Moodle ---------------------- //

var (
	scanMoodleDBHostRE  = regexp.MustCompile(`CFG->dbhost\s*=\s*'([^']*)'`)
	scanMoodleDBNameRE  = regexp.MustCompile(`CFG->dbname\s*=\s*'([^']*)'`)
	scanMoodleWwwrootRE = regexp.MustCompile(`CFG->wwwroot\s*=\s*'https?://([^']*)'`)
	// only the number, the full string doesn't fit the version column
	scanMoodleReleaseRE = regexp.MustCompile(`\$release\s*=\s*'([\d.]+\+?)`)
)

// scanMoodle takes the domain from the config's wwwroot, config.php isn't under the domain's docroot
func scanMoodle(ctx context.Context, a *appctx.App, files scanFiles, userID int, userContext, dbHost string, outcome *scanOutcome) {
	files.each("config.php", func(path string) {
		content, readErr := tenantfs.ReadFile(path)
		if readErr != nil || !scanMoodleDBHostRE.Match(content) {
			return
		}
		text := string(content)

		wwwrootMatch := scanMoodleWwwrootRE.FindStringSubmatch(text)
		if wwwrootMatch == nil {
			return
		}
		siteName := strings.TrimSuffix(wwwrootMatch[1], "/")
		domainName := siteName
		if idx := strings.Index(siteName, "/"); idx != -1 {
			domainName = siteName[:idx]
		}

		if !a.CheckDomainBelongsToUser(ctx, userID, domainName) || scanCheckSiteExists(a, siteName) {
			return
		}

		nameMatch := scanMoodleDBNameRE.FindStringSubmatch(text)
		if nameMatch == nil {
			return
		}
		dbName := nameMatch[1]

		if _, ok := scanRepairHostInFile(path, text, scanMoodleDBHostRE, "CFG->dbhost = '"+dbHost+"'"); !ok {
			outcome.skipped = append(outcome.skipped, siteName+" (could not repair DB host in config.php)")
			return
		}

		if !scanVerifyDB(ctx, userContext, dbName) {
			outcome.skipped = append(outcome.skipped, siteName+" (database '"+dbName+"' not reachable)")
			return
		}

		root := filepath.Dir(path)
		version := scanReadVersionSimple(filepath.Join(root, "public", "version.php"), scanMoodleReleaseRE)
		if insertErr := insertScannedSite(ctx, a, siteName, domainName, "moodle", version); insertErr != nil {
			outcome.skipped = append(outcome.skipped, siteName+" (insert failed: "+insertErr.Error()+")")
		} else {
			outcome.found = append(outcome.found, scanFound{cmsType: "moodle", path: siteName, version: version})
		}
	})
}

// ---------------------- SHARED HELPERS ---------------------- //

// scanReadVersionSimple returns re's first group from the file, "Unknown" when it can't
func scanReadVersionSimple(path string, re *regexp.Regexp) string {
	content, err := tenantfs.ReadFile(path)
	if err != nil {
		return "Unknown"
	}
	m := re.FindStringSubmatch(string(content))
	if m == nil {
		return "Unknown"
	}
	return m[1]
}

// scanRepairHostInFile rewrites the DB host only when it's empty/localhost/127.0.0.1, ok is false only on a write error, a $ in replacement isn't literal in ReplaceAllString

var (
	scanMediaWikiHostRE   = regexp.MustCompile(`\$wgDBserver\s*=\s*"([^"]*)"`)
	scanMediaWikiDBNameRE = regexp.MustCompile(`\$wgDBname\s*=\s*"([^"]*)"`)
)

func scanMediaWiki(ctx context.Context, a *appctx.App, files scanFiles, userID int, userContext, baseDirectory, wwwBaseDirectory, dbHost string, outcome *scanOutcome) {
	files.each("LocalSettings.php", func(path string) {
		root := filepath.Dir(path)
		containerRoot := strings.Replace(root, baseDirectory, wwwBaseDirectory, 1)
		siteName, domainName := siteNameAndDomain(containerRoot, wwwBaseDirectory)

		if !a.CheckDomainBelongsToUser(ctx, userID, domainName) || scanCheckSiteExists(a, siteName) {
			return
		}

		content, readErr := tenantfs.ReadFile(path)
		if readErr != nil {
			return
		}
		text := string(content)
		nameMatch := scanMediaWikiDBNameRE.FindStringSubmatch(text)
		if nameMatch == nil {
			return
		}
		dbName := nameMatch[1]

		if _, ok := scanRepairHostInFile(path, text, scanMediaWikiHostRE, `$$wgDBserver = "`+dbHost+`"`); !ok {
			outcome.skipped = append(outcome.skipped, siteName+" (could not repair DB host in LocalSettings.php)")
			return
		}

		if !scanVerifyDB(ctx, userContext, dbName) {
			outcome.skipped = append(outcome.skipped, siteName+" (database '"+dbName+"' not reachable)")
			return
		}

		version := scanReadVersionSimple(filepath.Join(root, "includes", "Defines.php"), mediaWikiVersionRE)
		if insertErr := insertScannedSite(ctx, a, siteName, domainName, "mediawiki", version); insertErr != nil {
			outcome.skipped = append(outcome.skipped, siteName+" (insert failed: "+insertErr.Error()+")")
		} else {
			outcome.found = append(outcome.found, scanFound{cmsType: "mediawiki", path: strings.TrimPrefix(containerRoot, wwwBaseDirectory), version: version})
		}
	})
}

// check if hostRE starts with \$ first: Joomla's does and needs "$$host" here, Moodle's doesn't and must not get another $
func scanRepairHostInFile(path, currentText string, hostRE *regexp.Regexp, replacement string) (bool, bool) {
	hostMatch := hostRE.FindStringSubmatch(currentText)
	host := ""
	if hostMatch != nil {
		host = hostMatch[1]
	}
	if host != "" && host != "localhost" && host != "127.0.0.1" {
		return false, true
	}
	newContent := hostRE.ReplaceAllString(currentText, replacement)
	if newContent == currentText {
		return false, true
	}
	if writeErr := tenantfs.WriteFile(path, []byte(newContent), 0o644); writeErr != nil {
		return false, false
	}
	return true, true
}
