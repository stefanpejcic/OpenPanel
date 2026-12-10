package emails

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"testing"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
)

func TestMailSNIDomains(t *testing.T) {
	old := mailSNIList
	t.Cleanup(func() { mailSNIList = old })

	mailSNIList = filepath.Join(t.TempDir(), "missing")
	if got := mailSNIDomains(); len(got) != 0 {
		t.Fatalf("missing file: %v", got)
	}
	mailSNIList = filepath.Join(t.TempDir(), "sni.list")
	os.WriteFile(mailSNIList, []byte("Example.com\n\n  shop.example.net \n"), 0o644)
	got := mailSNIDomains()
	if !got["example.com"] || !got["shop.example.net"] || len(got) != 2 {
		t.Fatalf("got %v", got)
	}
}

func TestMxPointsHere(t *testing.T) {
	oldMX, oldHost := lookupMXIPs, lookupHostIPs
	t.Cleanup(func() { lookupMXIPs, lookupHostIPs = oldMX, oldHost })
	// no redis here, Memoize just calls through
	a := &appctx.App{Cache: cache.New(filepath.Join(t.TempDir(), "none.sock")), ForceDomain: "server.example.net"}
	lookupHostIPs = func(context.Context, string) []string { return []string{"203.0.113.9"} }
	ctx := context.Background()

	cases := []struct {
		name string
		mx   []string
		err  error
		ip   string
		want bool
	}{
		{"mx on the user's ip", []string{"198.51.100.7"}, nil, "198.51.100.7", true},
		{"mx on the panel hostname's ip", []string{"203.0.113.9"}, nil, "198.51.100.7", true},
		{"mx elsewhere", []string{"192.0.2.1"}, nil, "198.51.100.7", false},
		{"no mx", nil, errors.New("no such host"), "198.51.100.7", false},
	}
	for _, c := range cases {
		lookupMXIPs = func(context.Context, string) ([]string, error) { return c.mx, c.err }
		if got := mxPointsHere(ctx, a, "example.com", c.ip); got != c.want {
			t.Errorf("%s: got %v", c.name, got)
		}
	}
}
