package emails

import (
	"context"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestSharedIPFallsBackToSecondLookup(t *testing.T) {
	cases := []struct{ name, script, want string }{
		{"first answers", `case "$*" in *ip.openpanel.com*) echo 203.0.113.1;; *) echo 203.0.113.2;; esac`, "203.0.113.1"},
		{"first is down", `case "$*" in *ip.openpanel.com*) exit 28;; *) echo 203.0.113.2;; esac`, "203.0.113.2"},
		{"first returns html", `case "$*" in *ip.openpanel.com*) echo "<html>";; *) echo 203.0.113.2;; esac`, "203.0.113.2"},
		{"both are down", `exit 28`, "mail.example.com"},
	}
	reset := func() { publicIPCache.ip, publicIPCache.at = "", time.Time{} }
	t.Cleanup(reset)
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			reset()
			dir := t.TempDir()
			if err := os.WriteFile(filepath.Join(dir, "curl"), []byte("#!/bin/sh\n"+c.script+"\n"), 0o755); err != nil {
				t.Fatal(err)
			}
			t.Setenv("PATH", dir)
			if got := getDedicatedOrSharedIP(context.Background(), "no-such-user-ip-test"); got != c.want {
				t.Fatalf("got %q, want %q", got, c.want)
			}
		})
	}
}
