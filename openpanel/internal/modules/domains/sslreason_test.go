package domains

import (
	"context"
	"errors"
	"net"
	"strings"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
)

func TestSSLReason(t *testing.T) {
	old := lookupIPv4
	t.Cleanup(func() { lookupIPv4 = old })
	tr := i18n.NewManager(t.TempDir(), nil).Translator("en")
	const ip = "198.51.100.7"
	for _, c := range []struct {
		name string
		ips  []string
		err  error
		want string
		here bool
	}{
		{"no record", nil, &net.DNSError{IsNotFound: true}, "Add an A record with " + ip, false},
		{"another server", []string{"203.0.113.9"}, nil, "points to 203.0.113.9, but this server is " + ip, false},
		{"here", []string{"203.0.113.9", ip}, nil, "points to this server", true},
		{"resolver is down", nil, errors.New("timeout"), "couldn't be checked", true},
	} {
		lookupIPv4 = func(context.Context, string) ([]string, error) { return c.ips, c.err }
		msg, here := sslReason(context.Background(), tr, "example.com", ip)
		if !strings.Contains(msg, c.want) || here != c.here {
			t.Errorf("%s: %q %v", c.name, msg, here)
		}
	}
}
