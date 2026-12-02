package websites

import (
	"bytes"
	"context"
	"database/sql"
	"errors"
	"io/fs"
	"os"
	"regexp"
	"slices"
	"strconv"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/php"
)

// files that make a subfolder its own app when the folder above it is already a site
var scanPHPAppMarkers = []string{"configuration.php", "composer.json", ".env", "artisan"}

// scanCandidate is a site Scan found but only lists once the user picks it
type scanCandidate struct {
	SiteName string `json:"site"`
	Type     string `json:"type"`
	domain   appctx.Domain
	sub      string
}

// unlistedCandidates runs after the CMS detectors and returns what they left: PHP sites (WHMCS, Laravel, custom scripts) and plain HTML sites
func unlistedCandidates(ctx context.Context, a *appctx.App, userID int, baseDirectory, wwwBaseDirectory string, allowed map[string]bool) []scanCandidate {
	userDomains, err := a.AllDomainsForUser(ctx, userID)
	if err != nil {
		return nil
	}
	placeholder, _ := os.ReadFile(scanDefaultPagePath)

	var found []scanCandidate
	for _, d := range userDomains {
		docroot := d.Docroot
		if docroot == "" {
			docroot = wwwBaseDirectory + d.DomainURL
		}
		if !strings.HasPrefix(docroot, wwwBaseDirectory) {
			continue
		}
		hostRoot := baseDirectory + strings.Trim(strings.TrimPrefix(docroot, wwwBaseDirectory), "/")
		siteNameFor := func(sub string) string {
			if sub == "" {
				return d.DomainURL
			}
			return d.DomainURL + "/" + sub
		}
		// a CMS the detectors found but couldn't import stays out too, it isn't a plain site
		taken := func(sub string) bool {
			dir := hostRoot
			if sub != "" {
				dir += "/" + sub
			}
			return scanCheckSiteExists(a, siteNameFor(sub)) || scanCMSClaims(dir, allowed)
		}

		if allowed["php"] {
			for _, sub := range phpSiteCandidates(hostRoot, taken) {
				found = append(found, scanCandidate{SiteName: siteNameFor(sub), Type: "PHP", domain: d, sub: sub})
			}
		}
		if !taken("") && staticSiteRoot(hostRoot, placeholder) {
			found = append(found, scanCandidate{SiteName: d.DomainURL, Type: "static", domain: d})
		}
	}
	return found
}

// addUnlistedSite lists one candidate, marked so it doesn't use up the plan's website limit
func addUnlistedSite(ctx context.Context, a *appctx.App, userContext string, c scanCandidate) error {
	if c.Type == "static" {
		_, err := a.DB.ExecContext(ctx, "INSERT INTO sites (site_name, domain_id, admin_email, type) VALUES (?, ?, ?, 'static')", c.SiteName, c.domain.DomainID, appctx.ScanListedMark)
		return err
	}
	version := php.GetPHPVForDomain(ctx, a, userContext, c.domain.DomainURL)
	if version == "/" {
		version = ""
	}
	// same row the PHP application installer writes, so the PHP app page and its remove work on it
	_, err := a.DB.ExecContext(ctx, "INSERT INTO sites (site_name, domain_id, admin_email, version, type, path) VALUES (?, ?, ?, ?, 'PHP', ?)",
		c.SiteName, c.domain.DomainID, appctx.ScanListedMark, version, c.sub)
	return err
}

// scanCMSClaims reports whether one of the plan's CMS detectors treats dir as its own install, same markers the detectors check
func scanCMSClaims(dir string, allowed map[string]bool) bool {
	fileMatches := func(name string, re *regexp.Regexp) bool {
		content, err := tenantfs.ReadFile(dir + "/" + name)
		return err == nil && re.Match(content)
	}
	switch {
	case allowed["wordpress"] && scanHasFile(dir, "wp-config.php"):
	// WHMCS has a configuration.php too, only Joomla's has $db
	case allowed["joomla"] && fileMatches("configuration.php", scanJoomlaDBNameRE):
	case allowed["opencart"] && scanHasFile(dir, "admin/config.php") && fileMatches("config.php", scanOCDBHostnameRE):
	case allowed["nextcloud"] && scanHasFile(dir, "config/config.php"):
	case allowed["prestashop"] && scanHasFile(dir, "app/config/parameters.php"):
	case allowed["drupal"] && scanHasAnyFile(dir, []string{"sites/default/settings.php", "web/sites/default/settings.php"}):
	case allowed["matomo"] && scanHasFile(dir, "config/config.ini.php"):
	case allowed["moodle"] && fileMatches("config.php", scanMoodleDBHostRE):
	case allowed["mediawiki"] && scanHasFile(dir, "LocalSettings.php"):
	default:
		return false
	}
	return true
}

// phpSiteCandidates returns the folders under one docroot that look like an unlisted PHP site, "" is the docroot itself
func phpSiteCandidates(hostRoot string, taken func(sub string) bool) []string {
	entries, err := tenantfs.ReadDir(hostRoot)
	if err != nil {
		return nil
	}
	var found []string
	rootTaken := taken("")
	// any PHP file counts here, an API or a licence endpoint has no index.php
	rootIsSite := rootTaken || slices.ContainsFunc(entries, func(e fs.DirEntry) bool {
		return e.Type().IsRegular() && strings.HasSuffix(e.Name(), ".php")
	})
	if rootIsSite && !rootTaken {
		found = append(found, "")
	}

	for _, e := range entries {
		name := e.Name()
		if !e.IsDir() || strings.HasPrefix(name, ".") || name == "vendor" || scanSkipDirs[name] {
			continue
		}
		// the name ends up in the site name and in paths, so only what the installer would accept
		if !cmsapp.IsValidSubdirectory(name) || taken(name) {
			continue
		}
		dir := hostRoot + "/" + name
		if !scanHasFile(dir, "index.php") {
			continue
		}
		// under a site, wp-admin and the like have an index.php too, so ask for more
		if rootIsSite && !scanHasAnyFile(dir, scanPHPAppMarkers) {
			continue
		}
		found = append(found, name)
	}
	return found
}

func scanHasFile(dir, name string) bool {
	fi, err := tenantfs.Stat(dir + "/" + name)
	return err == nil && fi.Mode().IsRegular()
}

func scanHasAnyFile(dir string, names []string) bool {
	for _, n := range names {
		if scanHasFile(dir, n) {
			return true
		}
	}
	return false
}

// the page a new domain gets on LiteSpeed, a var so tests can point it elsewhere
var scanDefaultPagePath = "/etc/openpanel/nginx/default_page.html"

// staticSiteRoot reports whether a docroot holds a plain HTML site, only the docroot counts since subfolders with an index.html are usually part of the same site
func staticSiteRoot(hostRoot string, placeholder []byte) bool {
	entries, err := tenantfs.ReadDir(hostRoot)
	if err != nil {
		return false
	}
	index := ""
	for _, e := range entries {
		if !e.Type().IsRegular() {
			continue
		}
		// PHP in the docroot makes it a PHP site, listed above when the plan has PHP
		if strings.HasSuffix(e.Name(), ".php") {
			return false
		}
		if e.Name() == "index.html" || (e.Name() == "index.htm" && index == "") {
			index = e.Name()
		}
	}
	if index == "" {
		return false
	}
	if len(placeholder) == 0 {
		return true
	}
	// the panel's own default page isn't a site
	content, readErr := tenantfs.ReadFile(hostRoot + "/" + index)
	return readErr != nil || !bytes.Equal(bytes.TrimSpace(content), bytes.TrimSpace(placeholder))
}

// pruneGoneScanListed drops scan-listed rows whose files are gone, those rows hold nothing but the name so nothing is lost
func pruneGoneScanListed(ctx context.Context, a *appctx.App, userID int, userContext string) []string {
	const wwwBaseDirectory = "/var/www/html/"
	baseDirectory := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/"
	// an unmounted or missing volume would make every site look gone
	if fi, err := tenantfs.Stat(baseDirectory); err != nil || !fi.IsDir() {
		return nil
	}
	rows, err := a.DB.QueryContext(ctx, `
		SELECT s.id, s.site_name, s.type, d.domain_url, d.docroot FROM sites s
		JOIN domains d ON d.domain_id = s.domain_id
		WHERE d.user_id = ? AND s.admin_email = ? AND s.type IN ('PHP', 'static')`, userID, appctx.ScanListedMark)
	if err != nil {
		return nil
	}
	type listed struct {
		id                         int
		name, typ, domain, docroot string
	}
	var all []listed
	for rows.Next() {
		var l listed
		var docroot sql.NullString
		if rows.Scan(&l.id, &l.name, &l.typ, &l.domain, &docroot) == nil {
			l.docroot = docroot.String
			all = append(all, l)
		}
	}
	rows.Close()

	var removed []string
	for _, l := range all {
		docroot := l.docroot
		if docroot == "" {
			docroot = wwwBaseDirectory + l.domain
		}
		if !strings.HasPrefix(docroot, wwwBaseDirectory) {
			continue
		}
		dir := baseDirectory + strings.Trim(strings.TrimPrefix(docroot, wwwBaseDirectory), "/")
		if sub := strings.TrimPrefix(l.name, l.domain); sub != "" {
			dir += sub
		}
		if !scanListedFilesGone(dir, l.typ) {
			continue
		}
		if _, delErr := a.DB.ExecContext(ctx, "DELETE FROM sites WHERE id = ? AND "+appctx.ScanListedSQL, l.id); delErr == nil {
			removed = append(removed, l.name)
		}
	}
	if len(removed) > 0 {
		_ = a.Cache.Delete(ctx, "get_user_websites:"+strconv.Itoa(userID))
	}
	return removed
}

// scanListedFilesGone is true only when the folder is missing or lost what made it a site, any other read error keeps the row
func scanListedFilesGone(dir, typ string) bool {
	entries, err := tenantfs.ReadDir(dir)
	if err != nil {
		return errors.Is(err, fs.ErrNotExist)
	}
	for _, e := range entries {
		if !e.Type().IsRegular() {
			continue
		}
		name := e.Name()
		if typ == "static" && (name == "index.html" || name == "index.htm") {
			return false
		}
		if typ != "static" && strings.HasSuffix(name, ".php") {
			return false
		}
	}
	return true
}
