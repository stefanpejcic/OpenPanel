package backups

import (
	"crypto/ecdsa"
	"crypto/ed25519"
	"crypto/elliptic"
	"crypto/rand"
	"errors"
	"io"
	"net"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/core/safenet"

	"golang.org/x/crypto/ssh"
)

func TestSSHAuthMethodsMissingKeyFallsBackToPassword(t *testing.T) {
	missing := filepath.Join(t.TempDir(), "id_rsa")

	methods, err := sshAuthMethods(map[string]string{"SSH_IDENTITY_FILE": missing, "SSH_PASSWORD": "secret"})
	if err != nil || len(methods) != 1 {
		t.Fatalf("missing key with a password: got %d methods, err %v", len(methods), err)
	}
	if _, err := sshAuthMethods(map[string]string{"SSH_IDENTITY_FILE": missing}); err == nil {
		t.Error("missing key and no password should fail")
	}
	if _, err := sshAuthMethods(map[string]string{}); err == nil {
		t.Error("no credentials at all should fail")
	}
}

func newHostKey(t *testing.T) ssh.Signer {
	t.Helper()
	_, priv, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	signer, err := ssh.NewSignerFromKey(priv)
	if err != nil {
		t.Fatal(err)
	}
	return signer
}

func TestHostKeyCallback(t *testing.T) {
	pinned, other := newHostKey(t), newHostKey(t)
	authorized := strings.TrimSpace(string(ssh.MarshalAuthorizedKey(pinned.PublicKey())))
	addr := &net.TCPAddr{IP: net.IPv4(127, 0, 0, 1), Port: 22}

	cb, err := hostKeyCallback(map[string]string{"SSH_HOST_PUBLIC_KEY": authorized})
	if err != nil {
		t.Fatal(err)
	}
	if err := cb("h:22", addr, pinned.PublicKey()); err != nil {
		t.Errorf("pinned key rejected: %v", err)
	}
	if err := cb("h:22", addr, other.PublicKey()); err == nil {
		t.Error("a different host key was accepted")
	}
	if _, err := hostKeyCallback(map[string]string{"SSH_HOST_PUBLIC_KEY": "not a key"}); err == nil {
		t.Error("an invalid key should be an error")
	}
	if cb, err := hostKeyCallback(map[string]string{}); err != nil || cb == nil {
		t.Error("no pinned key should still connect")
	}
}

func TestFetchHostKey(t *testing.T) {
	hostKey := newHostKey(t)
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	serverConfig := &ssh.ServerConfig{PasswordCallback: func(ssh.ConnMetadata, []byte) (*ssh.Permissions, error) {
		return nil, errors.New("no logins")
	}}
	serverConfig.AddHostKey(hostKey)
	go func() {
		conn, err := ln.Accept()
		if err != nil {
			return
		}
		defer conn.Close()
		_, _, _, _ = ssh.NewServerConn(conn, serverConfig)
	}()

	host, port, _ := net.SplitHostPort(ln.Addr().String())
	// an account-set destination never reaches loopback
	if _, err := fetchHostKey(map[string]string{"SSH_HOST_NAME": host, "SSH_PORT": port, "SSH_USER": "backup"}); !errors.Is(err, safenet.ErrBlockedAddress) {
		t.Fatalf("loopback ssh host from an account config: err=%v, want ErrBlockedAddress", err)
	}
	got, err := fetchHostKey(map[string]string{"SSH_HOST_NAME": host, "SSH_PORT": port, "SSH_USER": "backup", allowPrivateKey: "1"})
	if err != nil {
		t.Fatal(err)
	}
	if want := strings.TrimSpace(string(ssh.MarshalAuthorizedKey(hostKey.PublicKey()))); got != want {
		t.Errorf("fetchHostKey = %q, want %q", got, want)
	}
}

func TestPinSSHHostKey(t *testing.T) {
	const fetched = "ssh-ed25519 AAAAfetched"
	cases := []struct {
		name          string
		before, after map[string]string
		typed         string
		wantFetch     bool
	}{
		{"no ssh destination", map[string]string{}, map[string]string{"AWS_S3_BUCKET_NAME": "b"}, "", false},
		{"no key yet", map[string]string{}, map[string]string{"SSH_HOST_NAME": "h"}, "", true},
		{"key kept for the same host", map[string]string{"SSH_HOST_NAME": "h", "SSH_HOST_PUBLIC_KEY": `"ssh-rsa old"`}, map[string]string{"SSH_HOST_NAME": "h", "SSH_HOST_PUBLIC_KEY": `"ssh-rsa old"`}, "", false},
		{"host changed", map[string]string{"SSH_HOST_NAME": "h", "SSH_HOST_PUBLIC_KEY": `"ssh-rsa old"`}, map[string]string{"SSH_HOST_NAME": "h2", "SSH_HOST_PUBLIC_KEY": `"ssh-rsa old"`}, "", true},
		{"port changed", map[string]string{"SSH_HOST_NAME": "h", "SSH_PORT": "22", "SSH_HOST_PUBLIC_KEY": "k"}, map[string]string{"SSH_HOST_NAME": "h", "SSH_PORT": "2222", "SSH_HOST_PUBLIC_KEY": "k"}, "", true},
		{"key typed in", map[string]string{}, map[string]string{"SSH_HOST_NAME": "h2"}, "ssh-rsa typed", false},
		{"key typed in quotes", map[string]string{}, map[string]string{"SSH_HOST_NAME": "h2"}, `"ssh-rsa typed"`, false},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			updated := map[string]string{}
			if c.typed != "" {
				updated["SSH_HOST_PUBLIC_KEY"] = c.typed
				c.after["SSH_HOST_PUBLIC_KEY"] = c.typed
			}
			called := false
			pinSSHHostKey(c.before, c.after, updated, func(map[string]string) (string, error) {
				called = true
				return fetched, nil
			})
			if called != c.wantFetch {
				t.Fatalf("fetched = %v, want %v", called, c.wantFetch)
			}
			if c.wantFetch && updated["SSH_HOST_PUBLIC_KEY"] != fetched {
				t.Errorf("updated key = %q, want it unquoted", updated["SSH_HOST_PUBLIC_KEY"])
			}
			// podman's --env-file passes quotes on to the backup container (#1426)
			if k, ok := updated["SSH_HOST_PUBLIC_KEY"]; ok && strings.ContainsAny(k, `"'`) {
				t.Errorf("updated key %q is quoted", k)
			}
			if c.name == "key kept for the same host" && updated["SSH_HOST_PUBLIC_KEY"] != "ssh-rsa old" {
				t.Errorf("a quoted key kept for the same host should be rewritten unquoted, got %q", updated["SSH_HOST_PUBLIC_KEY"])
			}
			if c.typed != "" && updated["SSH_HOST_PUBLIC_KEY"] != unquoteEnv(c.typed) {
				t.Errorf("typed key = %q, want %q", updated["SSH_HOST_PUBLIC_KEY"], unquoteEnv(c.typed))
			}
		})
	}

	updated := map[string]string{}
	pinSSHHostKey(map[string]string{}, map[string]string{"SSH_HOST_NAME": "h"}, updated, func(map[string]string) (string, error) {
		return "", errors.New("unreachable")
	})
	if _, set := updated["SSH_HOST_PUBLIC_KEY"]; set {
		t.Error("a failed fetch must not write a key")
	}
}

// io.Copy deadlocked on a promoted File.WriteTo while newSFTPFile's goroutine held the file lock
func TestSFTPFileIsNotWriterTo(t *testing.T) {
	var r io.Reader = &sftpFile{}
	if _, ok := r.(io.WriterTo); ok {
		t.Fatal("sftpFile must not implement io.WriterTo, io.Copy would bypass the pipe and deadlock")
	}
}

// an ed25519 or RSA pin has to limit the handshake to its type, the server would pick ECDSA and the pin never matches (#1426)
func TestPinnedHostKeyAlgorithms(t *testing.T) {
	ed := strings.TrimSpace(string(ssh.MarshalAuthorizedKey(newHostKey(t).PublicKey())))
	cases := []struct {
		name string
		key  string
		want []string
	}{
		{"none", "", nil},
		{"invalid", "not a key", nil},
		{"pinned key type", ed, []string{strings.Fields(ed)[0]}},
	}
	for _, c := range cases {
		got := pinnedHostKeyAlgorithms(map[string]string{"SSH_HOST_PUBLIC_KEY": c.key})
		if strings.Join(got, ",") != strings.Join(c.want, ",") {
			t.Errorf("%s: got %v, want %v", c.name, got, c.want)
		}
	}
}

// a server with ECDSA and ed25519 host keys and an ed25519 pin: the handshake picked ECDSA and failed with "host key mismatch" (#1426)
func TestDialSSHPinnedKeyOfNonPreferredType(t *testing.T) {
	edKey := newHostKey(t)
	ecPriv, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	ecKey, err := ssh.NewSignerFromKey(ecPriv)
	if err != nil {
		t.Fatal(err)
	}
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	serverConfig := &ssh.ServerConfig{PasswordCallback: func(ssh.ConnMetadata, []byte) (*ssh.Permissions, error) {
		return nil, nil
	}}
	serverConfig.AddHostKey(ecKey)
	serverConfig.AddHostKey(edKey)
	go func() {
		for {
			conn, err := ln.Accept()
			if err != nil {
				return
			}
			go func() {
				defer conn.Close()
				sc, chans, reqs, err := ssh.NewServerConn(conn, serverConfig)
				if err != nil {
					return
				}
				defer sc.Close()
				go ssh.DiscardRequests(reqs)
				for ch := range chans {
					_ = ch.Reject(ssh.Prohibited, "test")
				}
			}()
		}
	}()

	host, port, _ := net.SplitHostPort(ln.Addr().String())
	for _, pinned := range []ssh.Signer{edKey, ecKey} {
		config := map[string]string{
			"SSH_HOST_NAME": host, "SSH_PORT": port, "SSH_USER": "backup", "SSH_PASSWORD": "x", allowPrivateKey: "1",
			"SSH_HOST_PUBLIC_KEY": strings.TrimSpace(string(ssh.MarshalAuthorizedKey(pinned.PublicKey()))),
		}
		client, err := dialSSH(config)
		if err != nil {
			t.Fatalf("pinned %s: %v", pinned.PublicKey().Type(), err)
		}
		client.Close()
	}
}

func TestSavePinnedHostKey(t *testing.T) {
	tmp := envFixture(t)
	path := filepath.Join(tmp, "home", "acct", "backup.env")
	if err := os.WriteFile(path, []byte("SSH_HOST_NAME=backup.example.com\nSSH_HOST_PUBLIC_KEY=\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	savePinnedHostKey("acct", "ssh-ed25519 AAAAkey")
	got, _ := os.ReadFile(path)
	if string(got) != "SSH_HOST_NAME=backup.example.com\nSSH_HOST_PUBLIC_KEY=ssh-ed25519 AAAAkey\n" {
		t.Fatalf("backup.env = %q", got)
	}

	cfg := map[string]string{}
	cb, _ := hostKeyCallback(cfg)
	signer := newHostKey(t)
	if err := cb("h:22", &net.TCPAddr{}, signer.PublicKey()); err != nil || cfg[learnedHostKeyKey] == "" {
		t.Fatalf("first key should be trusted and remembered, err=%v", err)
	}
}
