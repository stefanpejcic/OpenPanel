package php

import (
	"bufio"
	"context"
	"net/http"
	"regexp"
	"strings"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/webserver"
)

// backportedVersions are the openpanel/php-fpm images built from source with security backports, OpenAdmin has the same list in php_support.go
var backportedVersions = []string{"5.6", "7.0", "7.1", "7.2", "7.3", "7.4", "8.0", "8.1", "8.2"}

const patchedLabel = "Security fixes by OpenPanel"

var (
	fpmServiceRE = regexp.MustCompile(`^(\s+)php-fpm-(\d+\.\d+):\s*$`)
	ourImageRE   = regexp.MustCompile(`^image:\s*["']?(?:docker\.io/)?openpanel/php-fpm:(\d+\.\d+)["']?\s*(?:#.*)?$`)
)

// ourPHPImages reads which php-fpm services of a compose file run on openpanel/php-fpm, a service that is built on the server doesn't count
func ourPHPImages(compose string) map[string]bool {
	ours, built := map[string]bool{}, map[string]bool{}
	version, indent := "", -1
	sc := bufio.NewScanner(strings.NewReader(compose))
	sc.Buffer(nil, 1<<20)
	for sc.Scan() {
		l := sc.Text()
		t := strings.TrimSpace(l)
		if m := fpmServiceRE.FindStringSubmatch(l); m != nil {
			version, indent = m[2], len(m[1])
			continue
		}
		if version == "" || t == "" || strings.HasPrefix(t, "#") {
			continue
		}
		if len(l)-len(strings.TrimLeft(l, " ")) <= indent {
			version = ""
			continue
		}
		if m := ourImageRE.FindStringSubmatch(t); m != nil && m[1] == version {
			ours[version] = true
		}
		if strings.HasPrefix(t, "build:") {
			built[version] = true
		}
	}
	for v := range built {
		delete(ours, v)
	}
	return ours
}

// accountVersions is the version list with what this account's own images change about it
func accountVersions(ctx context.Context, userContext string) map[string]VersionInfo {
	api := fetchPHPVersionsAPI(ctx)
	var ours map[string]bool
	// LiteSpeed runs the PHP of its own image
	if !strings.Contains(strings.ToLower(webserver.GetEnvFileValue(userContext, "WEB_SERVER")), "litespeed") {
		if raw, err := tenantfs.ReadFile("/home/" + userContext + "/docker-compose.yml"); err == nil {
			ours = ourPHPImages(string(raw))
		}
	}
	return applySupport(api, ours, time.Now())
}

// requestVersions is accountVersions for pages that only have the request
func requestVersions(a *appctx.App, r *http.Request) map[string]VersionInfo {
	_, _, userContext, err := auth.Injected(a, r)
	if err != nil {
		return applySupport(fetchPHPVersionsAPI(r.Context()), nil, time.Now())
	}
	return accountVersions(r.Context(), userContext)
}

// applySupport goes by the dates, the labels of the list can be late, and marks ended versions that our image still gets fixes for
func applySupport(api map[string]VersionInfo, ours map[string]bool, now time.Time) map[string]VersionInfo {
	if len(api) == 0 {
		return api
	}
	today := now.Format("2006-01-02")
	out := make(map[string]VersionInfo, len(api))
	for v, info := range api {
		if info.EOLDate != "" && info.EOLDate < today {
			info.IsEOLVersion, info.IsSecureVersion, info.StatusLabel = true, false, "Unsupported"
		} else if info.ActiveSupportEndDate != "" && info.ActiveSupportEndDate < today && !info.IsEOLVersion {
			info.StatusLabel = "Security-Fixes Only"
		}
		out[v] = info
	}
	for _, v := range backportedVersions {
		info, known := out[v]
		if ours[v] && (info.IsEOLVersion || !known && olderThanAll(v, api)) {
			info.IsEOLVersion, info.Patched = true, true
			out[v] = info
		}
	}
	return out
}
