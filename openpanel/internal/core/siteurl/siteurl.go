// Package siteurl builds the public address of a site.
package siteurl

import "strings"

// Secure is false for .onion sites, Tor encrypts the traffic itself and only port 80 is open there
func Secure(site string) bool {
	host, _, _ := strings.Cut(site, "/")
	host, _, _ = strings.Cut(host, ":")
	return !strings.HasSuffix(strings.ToLower(host), ".onion")
}

// Of is the address of a site, which is a domain with an optional subfolder
func Of(site string) string {
	if Secure(site) {
		return "https://" + site
	}
	return "http://" + site
}
