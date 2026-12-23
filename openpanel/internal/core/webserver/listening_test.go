package webserver

import (
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
)

// the script is run in a network namespace of its own, a port of the machine running the test would count otherwise
func TestListeningScriptSocket(t *testing.T) {
	if exec.Command("unshare", "-rn", "true").Run() != nil {
		t.Skip("no user namespaces here")
	}
	root := t.TempDir()
	dir := filepath.Join(root, "php-fpm-8.3")
	if err := os.Mkdir(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	table := filepath.Join(root, "unix")
	check := func(rows string) bool {
		if err := os.WriteFile(table, []byte("Num RefCount Protocol Flags Type St Inode Path\n"+rows), 0o644); err != nil {
			t.Fatal(err)
		}
		cmd := exec.Command("unshare", "-rn", "sh", "-c", listeningScript, "sh", "php-fpm-8.3")
		cmd.Env = append(os.Environ(), "SOCK_ROOT="+root, "UNIX_TABLE="+table)
		return cmd.Run() == nil
	}
	const listens = "0: 00000002 00000000 00010000 0001 01 1 /run/php/php-fpm-8.3/www.sock"
	if check("") {
		t.Fatal("no socket yet")
	}
	l, err := net.Listen("unix", dir+"/www.sock.1a2b")
	if err != nil {
		t.Fatal(err)
	}
	defer l.Close()
	if check(listens + ".1a2b\n") {
		t.Fatal("www.sock doesn't point to it yet")
	}
	if err := os.Symlink("www.sock.1a2b", dir+"/www.sock"); err != nil {
		t.Fatal(err)
	}
	if !check(listens + ".1a2b\n") {
		t.Fatal("php accepts connections")
	}
	if check(listens+".9999\n") || check("0: 00000002 00000000 00010000 0001 01 1 /run/php/php-fpm-8.4/www.sock.1a2b\n") {
		t.Fatal("another start or another version listens")
	}
	// images without the link listen on www.sock itself
	os.Remove(dir + "/www.sock")
	l2, err := net.Listen("unix", dir+"/www.sock")
	if err != nil {
		t.Fatal(err)
	}
	defer l2.Close()
	if !check(listens + "\n") {
		t.Fatal("php listens on www.sock itself")
	}
}
