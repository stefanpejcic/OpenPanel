package fsagent

import (
	"net"
	"os"
	"testing"
)

func TestPodmanProxyComesBackAfterItsSocketIsRemoved(t *testing.T) {
	oldDir, oldProxy := Dir, ProxyDir
	Dir, ProxyDir = t.TempDir(), t.TempDir()
	t.Cleanup(func() {
		Dir, ProxyDir = oldDir, oldProxy
		clientsMu.Lock()
		delete(clients, "alice")
		clientsMu.Unlock()
		proxyMu.Lock()
		if px, ok := proxies["alice"]; ok {
			px.l.Close()
			delete(proxies, "alice")
		}
		proxyMu.Unlock()
	})
	p, err := PodmanProxy("alice")
	if err != nil {
		t.Fatal(err)
	}
	os.Remove(p)
	if p2, err := PodmanProxy("alice"); err != nil || p2 != p {
		t.Fatalf("again: %s %v", p2, err)
	}
	c, err := net.Dial("unix", p)
	if err != nil {
		t.Fatalf("new socket isn't listened on: %v", err)
	}
	c.Close()
}
