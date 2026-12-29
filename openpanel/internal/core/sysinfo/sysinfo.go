// Package sysinfo provides startup-time lookups (public IP, panel version, domain/port, SSL presence) that are cheap to cache and expensive to recompute per request.
package sysinfo

import (
	"context"
	"os"
	"os/exec"
	"regexp"
	"strings"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"

	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/core/config"
	"gist.github.com/stefanpejcic/openpanel/internal/core/iplookup"
)

const CaddyfilePath = "/etc/openpanel/caddy/Caddyfile"

var defaultBindRegex = regexp.MustCompile(`default_bind\s+([\d.]+)`)

// ConfigPath is read on every lookup, so a changed service applies right away
var ConfigPath = "/etc/openpanel/openpanel/conf/openpanel.config"

// Setting reads one value from openpanel.config
func Setting(key string) string {
	cfg, _ := config.Load(ConfigPath)
	return iplookup.Clean(cfg.Get(key, ""))
}

// FetchPublicIP asks the IP services, then reads Caddy's default_bind, then gives up with "Unknown". Cached for 1h per configured service.
func FetchPublicIP(ctx context.Context, c *cache.Cache) string {
	service := Setting(iplookup.IPKey)
	ip, _ := cache.Memoize(ctx, c, "app.fetch_public_ip:"+service, time.Hour, func() (string, error) {
		if ip := iplookup.PublicIP(ctx, service); ip != "" {
			return ip, nil
		}

		if data, err := os.ReadFile(CaddyfilePath); err == nil {
			for _, line := range strings.Split(string(data), "\n") {
				if m := defaultBindRegex.FindStringSubmatch(line); m != nil {
					return m[1], nil
				}
			}
		}

		return "Unknown", nil
	})
	return ip
}

// Country is the two-letter country code of an IP or "UNKNOWN", cached for 6 minutes per configured service
func Country(ctx context.Context, c *cache.Cache, ip string) string {
	service := Setting(iplookup.CountryKey)
	code, _ := cache.Memoize(ctx, c, "get_country_code:"+service+":"+ip, 6*time.Minute, func() (string, error) {
		if code := iplookup.Country(ctx, service, ip); code != "" {
			return code, nil
		}
		return "UNKNOWN", nil
	})
	return code
}

func runOpencli(args ...string) (string, error) {
	out, err := exec.Command("opencli", args...).Output()
	return strings.TrimSpace(string(out)), err
}

// GetOpenPanelVersion returns the installed panel version, cached for 2h.
func GetOpenPanelVersion(ctx context.Context, c *cache.Cache) string {
	v, _ := cache.MemoizeRequest(ctx, c, "app.get_openpanel_version", 2*time.Hour, func() (string, error) {
		out, err := runOpencli("version")
		if err != nil || out == "" {
			return "latest", nil
		}
		return out, nil
	})
	return v
}

// HasSSL reports whether hostname has an issued cert (ACME or custom), cached per-hostname for 6 minutes
func HasSSL(ctx context.Context, c *cache.Cache, hostname string) bool {
	v, _ := cache.Memoize(ctx, c, "app.has_ssl:"+hostname, 6*time.Minute, func() (bool, error) {
		acme := "/etc/openpanel/caddy/ssl/acme-v02.api.letsencrypt.org-directory/" + hostname + "/" + hostname + ".crt"
		// OpenAdmin's SSL page and opencli domains-ssl custom write fullchain.pem, older guides <hostname>.crt
		custom := "/etc/openpanel/caddy/ssl/custom/" + hostname + "/"
		return fileExists(acme) || fileExists(custom+"fullchain.pem") || fileExists(custom+hostname+".crt"), nil
	})
	return v
}

// fileExists goes through the system agent for the certificate dirs, Caddy's acme dir is root's 700
func fileExists(path string) bool {
	_, err := tenantfs.Stat(path)
	return err == nil
}

// GetOpenPanelDomain returns the panel's configured domain, cached for 6 minutes
func GetOpenPanelDomain(ctx context.Context, c *cache.Cache) string {
	v, _ := cache.Memoize(ctx, c, "app.get_openpanel_domain", 6*time.Minute, func() (string, error) {
		out, err := runOpencli("domain")
		if err != nil {
			return "", nil
		}
		return out, nil
	})
	return v
}

// GetOpenAdminPort returns the port the separate "openadmin" service (which sends notification emails) listens on; left uncached since its only caller already runs in a background goroutine
func GetOpenAdminPort() string {
	out, err := runOpencli("admin", "port")
	if err != nil || out == "" {
		return "2087"
	}
	return out
}

// GetOpenPanelPort returns the port the panel itself listens on, cached for 1h
func GetOpenPanelPort(ctx context.Context, c *cache.Cache) string {
	v, _ := cache.Memoize(ctx, c, "app.get_openpanel_port", time.Hour, func() (string, error) {
		out, err := runOpencli("port")
		if err != nil {
			return "", nil
		}
		return out, nil
	})
	return v
}
