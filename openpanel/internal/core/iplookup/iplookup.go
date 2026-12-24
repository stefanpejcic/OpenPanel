// Package iplookup finds the server's public IP and the country of an IP: the service set in openpanel.config first, then ours, then a public one
package iplookup

import (
	"context"
	"encoding/json"
	"io"
	"net"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"
)

const (
	// keys in the [PANEL] section
	IPKey      = "public_ip_url"
	CountryKey = "country_url"

	DefaultIPURL      = "https://ip.openpanel.com"
	DefaultCountryURL = "https://ip.openpanel.com/countrycode/"
)

// vars so tests can point them at a local server
var (
	defaultIPURL       = DefaultIPURL
	defaultCountryURL  = DefaultCountryURL
	fallbackIPURL      = "https://ifconfig.me/ip"
	fallbackCountryURL = "https://api.country.is/"

	mainTimeout     = time.Second
	fallbackTimeout = 3 * time.Second
)

type service struct {
	url     string
	timeout time.Duration
}

// services is the order to ask in, a setting that isn't a usable url is skipped
func services(set, ours, public string) []service {
	list := []service{{ours, mainTimeout}, {public, fallbackTimeout}}
	if set = Clean(set); ValidURL(set) && set != ours {
		list = append([]service{{set, mainTimeout}}, list...)
	}
	return list
}

// Clean drops the quotes and spaces a value can have in openpanel.config
func Clean(v string) string {
	return strings.TrimSpace(strings.Trim(strings.TrimSpace(v), `"'`))
}

// ValidURL is true for an http or https address with a host
func ValidURL(s string) bool {
	if strings.ContainsAny(s, " \t\r\n\"'<>\\") {
		return false
	}
	u, err := url.Parse(s)
	return err == nil && (u.Scheme == "http" || u.Scheme == "https") && u.Hostname() != ""
}

// PublicIP is the server's public IPv4, or IPv6 on a server without IPv4, empty when no service answers
func PublicIP(ctx context.Context, set string) string {
	network := "tcp4"
	if c, err := net.Dial("udp4", "1.1.1.1:53"); err != nil {
		network = "tcp6"
	} else {
		_ = c.Close()
	}
	return publicIP(ctx, set, network)
}

func publicIP(ctx context.Context, set, network string) string {
	for _, s := range services(set, defaultIPURL, fallbackIPURL) {
		body, ok := get(ctx, s, s.url, network)
		if !ok {
			continue
		}
		if ip := net.ParseIP(strings.TrimSpace(string(body))); ip != nil && (ip.To4() != nil) == (network == "tcp4") {
			return ip.String()
		}
	}
	return ""
}

// Country is the two-letter code for an IP, empty when it isn't known, private addresses are never sent anywhere
func Country(ctx context.Context, set, ip string) string {
	addr := net.ParseIP(strings.TrimSpace(ip))
	if addr == nil || !addr.IsGlobalUnicast() || addr.IsPrivate() {
		return ""
	}
	for _, s := range services(set, defaultCountryURL, fallbackCountryURL) {
		if body, ok := get(ctx, s, countryURL(s.url, addr.String()), "tcp"); ok {
			if code := parseCountry(body); code != "" {
				return code
			}
		}
	}
	return ""
}

// countryURL puts the address where {ip} is, or at the end
func countryURL(base, ip string) string {
	if strings.Contains(base, "{ip}") {
		return strings.ReplaceAll(base, "{ip}", ip)
	}
	if !strings.HasSuffix(base, "/") && !strings.HasSuffix(base, "=") {
		base += "/"
	}
	return base + ip
}

var countryRe = regexp.MustCompile(`^[A-Z]{2}$`)

// parseCountry reads JSON with country, country_code or countryCode, or just the code as text
func parseCountry(body []byte) string {
	candidates := []string{string(body)}
	var data map[string]any
	if json.Unmarshal(body, &data) == nil {
		candidates = nil
		for _, key := range []string{"country_code", "countryCode", "country"} {
			if v, ok := data[key].(string); ok {
				candidates = append(candidates, v)
			}
		}
	}
	for _, c := range candidates {
		if c = strings.ToUpper(strings.TrimSpace(c)); countryRe.MatchString(c) && c != "XX" {
			return c
		}
	}
	return ""
}

func get(ctx context.Context, s service, address, network string) ([]byte, bool) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, address, nil)
	if err != nil {
		return nil, false
	}
	client := &http.Client{Timeout: s.timeout, Transport: &http.Transport{
		Proxy:             http.ProxyFromEnvironment,
		DisableKeepAlives: true,
		DialContext: func(ctx context.Context, _, addr string) (net.Conn, error) {
			return (&net.Dialer{}).DialContext(ctx, network, addr)
		},
	}}
	resp, err := client.Do(req)
	if err != nil {
		return nil, false
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return nil, false
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, 64<<10))
	return body, err == nil
}
