package php

import (
	"context"
	"encoding/json"
	"path/filepath"
	"regexp"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/extdata"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

var lsphpRE = regexp.MustCompile(`lsphp(\d)(\d)`)

// lsphpVersions is used when the list was never downloaded and lookups are off
var lsphpVersions = []string{"8.5", "8.4", "8.3", "8.2", "8.1", "8.0", "7.4"}

// fetchLitespeedTags lists the PHP versions of the LiteSpeed images on Docker Hub, the last known ones when it's down or turned off
func fetchLitespeedTags(ctx context.Context, webServer string) []string {
	if webServer != "openlitespeed" && webServer != "litespeed" {
		return nil
	}
	versions := extdata.Last(webServer)
	if !extdata.Off("image_versions") {
		versions, _ = extdata.Saved(webServer, func() ([]string, error) {
			return litespeedTags(ctx, "https://hub.docker.com/v2/repositories/litespeedtech/"+webServer+"/tags?page_size=100")
		})
	}
	if len(versions) == 0 {
		return lsphpVersions
	}
	return versions
}

func litespeedTags(ctx context.Context, url string) ([]string, error) {
	seen := map[string]bool{}
	var versions []string

	for url != "" {
		body, err := extdata.Get(ctx, url, 5*time.Second)
		// Docker Hub refuses pages after the 10th without an account, the ones before are enough
		if err != nil && len(versions) > 0 {
			break
		}
		if err != nil {
			return nil, err
		}
		var data struct {
			Results []struct {
				Name string `json:"name"`
			} `json:"results"`
			Next string `json:"next"`
		}
		if err := json.Unmarshal(body, &data); err != nil {
			return nil, err
		}

		for _, result := range data.Results {
			if m := lsphpRE.FindStringSubmatch(result.Name); m != nil {
				version := m[1] + "." + m[2]
				if !seen[version] {
					seen[version] = true
					versions = append(versions, version)
				}
			}
		}
		url = data.Next
	}

	sortVersionsDesc(versions)
	return versions, nil
}

// phpAPIVersionsFile is the on-disk cache of the PHP versions API response.
const phpAPIVersionsFile = "/etc/openpanel/openpanel/php/api_versions.json"

// phpAPIVersionsTTL is the freshness window for phpAPIVersionsFile.
const phpAPIVersionsTTL = 72 * time.Hour

// VersionInfo is the per-version status shape returned by the PHP versions API.
type VersionInfo struct {
	StatusLabel     string `json:"statusLabel"`
	IsEOLVersion    bool   `json:"isEOLVersion"`
	IsSecureVersion bool   `json:"isSecureVersion"`
	IsLatestVersion bool   `json:"isLatestVersion"`
	IsFutureVersion bool   `json:"isFutureVersion"`
	IsNextVersion   bool   `json:"isNextVersion"`
	ReleaseDate     string `json:"releaseDate"`
	EOLDate         string `json:"eolDate"`

	ActiveSupportEndDate string `json:"activeSupportEndDate"`

	// Patched is set per account, php.net ended support but the account's image gets fixes from us
	Patched bool `json:"-"`
}

// released is false for versions the API lists ahead of their release, like the next minor
func (v VersionInfo) released(now time.Time) bool {
	if v.IsFutureVersion || v.ReleaseDate == "" {
		return false
	}
	return v.ReleaseDate <= now.Format("2006-01-02")
}

// fetchPHPVersionsAPI maintains a 3-day disk cache of https://api.openpanel.com/php-versions/, used by settings.html to badge each installed version (latest/next/future/EOL/secure)
func fetchPHPVersionsAPI(ctx context.Context) map[string]VersionInfo {
	if info, err := tenantfs.Stat(phpAPIVersionsFile); err == nil {
		if time.Since(info.ModTime()) < phpAPIVersionsTTL {
			// files saved before 2.2.0 have no dates
			if data, ok := readVersionsAPICache(); ok && hasEOLDates(data) {
				return data
			}
		}
	}

	// an old answer is better than none
	last, _ := readVersionsAPICache()
	if last == nil {
		last = map[string]VersionInfo{}
	}
	raw, err := extdata.Get(ctx, "https://api.openpanel.com/php-versions/", 3*time.Second)
	if err != nil {
		return last
	}

	versionsData := parseVersionsAPI(raw)
	if len(versionsData) == 0 {
		return last
	}

	_ = tenantfs.MkdirAll(filepath.Dir(phpAPIVersionsFile), 0o755)
	if b, err := json.Marshal(versionsData); err == nil {
		_ = tenantfs.WriteFile(phpAPIVersionsFile, b, 0o644)
	}

	return versionsData
}

// SupportEnded is the day php.net stopped supporting version, false while it's supported or when that's not known
func SupportEnded(version string) (time.Time, bool) {
	data, _ := readVersionsAPICache()
	t, err := time.Parse("2006-01-02", data[version].EOLDate)
	return t, err == nil && t.Before(time.Now())
}

// parseVersionsAPI reads the API answer into a map by version
func parseVersionsAPI(raw []byte) map[string]VersionInfo {
	var body struct {
		Data map[string]struct {
			Name string `json:"name"`
			VersionInfo
		} `json:"data"`
	}
	if json.Unmarshal(raw, &body) != nil {
		return nil
	}
	out := make(map[string]VersionInfo, len(body.Data))
	for _, v := range body.Data {
		out[v.Name] = v.VersionInfo
	}
	return out
}

func hasEOLDates(data map[string]VersionInfo) bool {
	for _, v := range data {
		if v.EOLDate != "" {
			return true
		}
	}
	return false
}

func readVersionsAPICache() (map[string]VersionInfo, bool) {
	content, err := tenantfs.ReadFile(phpAPIVersionsFile)
	if err != nil {
		return nil, false
	}
	var data map[string]VersionInfo
	if err := json.Unmarshal(content, &data); err != nil {
		return nil, false
	}
	return data, true
}
