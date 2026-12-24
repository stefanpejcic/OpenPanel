package mysqlmanager

import (
	"bytes"
	"context"
	"database/sql"
	"net"
	"path/filepath"
	"testing"
	"time"

	"github.com/go-sql-driver/mysql"
)

func TestDSNForAccount(t *testing.T) {
	cfg, err := mysql.ParseDSN(dsnFor("root", "p@ss:w/rd", "demo"))
	if err != nil {
		t.Fatal(err)
	}
	if cfg.Net != "unix" || cfg.Addr != "demo" || cfg.User != "root" || cfg.Passwd != "p@ss:w/rd" {
		t.Errorf("got net %q addr %q user %q password %q", cfg.Net, cfg.Addr, cfg.User, cfg.Passwd)
	}
}

// packet is one MySQL packet: 3 bytes length, sequence number, payload
func packet(seq byte, payload []byte) []byte {
	n := len(payload)
	return append([]byte{byte(n), byte(n >> 8), byte(n >> 16), seq}, payload...)
}

// a server that doesn't have the password hash cached asks for full authentication, over a socket the answer has to be the password and not a request for its RSA key
func TestFullAuthSendsPasswordOverSocket(t *testing.T) {
	sock := filepath.Join(t.TempDir(), "m.sock")
	l, err := net.Listen("unix", sock)
	if err != nil {
		t.Fatal(err)
	}
	defer l.Close()
	got := make(chan []byte, 1)
	go func() {
		c, err := l.Accept()
		if err != nil {
			return
		}
		defer c.Close()
		_ = c.SetDeadline(time.Now().Add(5 * time.Second))
		hello := []byte{10}
		hello = append(hello, "26.10.0\x00"...)
		hello = append(hello, 1, 0, 0, 0)             // connection id
		hello = append(hello, "12345678\x00"...)      // first part of the salt
		hello = append(hello, 0x00, 0x82, 0xff, 2, 0) // protocol 41 + secure connection, charset, status
		hello = append(hello, 0x08, 0x00, 21)         // plugin auth, salt length
		hello = append(hello, make([]byte, 10)...)    // reserved
		hello = append(hello, "123456789012\x00"...)  // rest of the salt
		hello = append(hello, "caching_sha2_password\x00"...)
		_, _ = c.Write(packet(0, hello))
		buf := make([]byte, 4096)
		if _, err := c.Read(buf); err != nil {
			return
		}
		_, _ = c.Write(packet(2, []byte{1, 4})) // perform full authentication
		n, _ := c.Read(buf)
		got <- append([]byte(nil), buf[:n]...)
	}()

	db, err := sql.Open("mysql", dsnFor("root", "secret", sock))
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_ = db.PingContext(ctx)
	select {
	case b := <-got:
		if !bytes.Contains(b, []byte("secret\x00")) {
			t.Errorf("the client answered %q instead of the password", b)
		}
	case <-time.After(5 * time.Second):
		t.Error("the client didn't answer")
	}
}
