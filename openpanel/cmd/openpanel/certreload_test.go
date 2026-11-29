package main

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/pem"
	"math/big"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func writeTestCert(t *testing.T, certFile, keyFile, cn string) {
	t.Helper()
	key, _ := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	tmpl := &x509.Certificate{SerialNumber: big.NewInt(1), Subject: pkix.Name{CommonName: cn}, NotBefore: time.Now(), NotAfter: time.Now().Add(time.Hour)}
	der, err := x509.CreateCertificate(rand.Reader, tmpl, tmpl, &key.PublicKey, key)
	if err != nil {
		t.Fatal(err)
	}
	keyDER, _ := x509.MarshalECPrivateKey(key)
	_ = os.WriteFile(certFile, pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der}), 0o600)
	_ = os.WriteFile(keyFile, pem.EncodeToMemory(&pem.Block{Type: "EC PRIVATE KEY", Bytes: keyDER}), 0o600)
}

func TestCertReloaderPicksUpRenewal(t *testing.T) {
	dir := t.TempDir()
	certFile, keyFile := filepath.Join(dir, "a.crt"), filepath.Join(dir, "a.key")
	writeTestCert(t, certFile, keyFile, "old")
	c, err := newCertReloader(certFile, keyFile, nil)
	if err != nil {
		t.Fatal(err)
	}
	first, _ := c.GetCertificate(nil)

	writeTestCert(t, certFile, keyFile, "new")
	future := time.Now().Add(time.Hour)
	_ = os.Chtimes(certFile, future, future)
	c.checkedAt = time.Time{}

	second, _ := c.GetCertificate(nil)
	if first == second {
		t.Fatal("certificate was not reloaded after the file changed")
	}
}

// a custom cert set (or removed) from OpenAdmin's SSL page is a different pair of files, picked up without a restart
func TestCertReloaderFollowsSource(t *testing.T) {
	dir := t.TempDir()
	leCert, leKey := filepath.Join(dir, "le.crt"), filepath.Join(dir, "le.key")
	cuCert, cuKey := filepath.Join(dir, "fullchain.pem"), filepath.Join(dir, "key.pem")
	writeTestCert(t, leCert, leKey, "le")
	writeTestCert(t, cuCert, cuKey, "custom")
	cur := [2]string{leCert, leKey}
	have := true
	c, err := newCertReloader(leCert, leKey, func() (string, string, bool) { return cur[0], cur[1], have })
	if err != nil {
		t.Fatal(err)
	}
	cn := func() string {
		c.checkedAt = time.Time{}
		got, _ := c.GetCertificate(nil)
		leaf, _ := x509.ParseCertificate(got.Certificate[0])
		return leaf.Subject.CommonName
	}
	if cn() != "le" {
		t.Fatal("expected the Let's Encrypt cert first")
	}
	cur = [2]string{cuCert, cuKey}
	if cn() != "custom" {
		t.Fatal("expected the custom cert after it was set")
	}
	_ = os.WriteFile(cuCert, []byte("broken"), 0o600)
	future := time.Now().Add(time.Hour)
	_ = os.Chtimes(cuCert, future, future)
	if cn() != "custom" {
		t.Fatal("a broken cert must keep the last good one")
	}
	have = false
	if cn() != "custom" {
		t.Fatal("no cert at all must keep the last good one")
	}
	cur, have = [2]string{leCert, leKey}, true
	if cn() != "le" {
		t.Fatal("expected Let's Encrypt again after switching back to AutoSSL")
	}
}

func TestFindCert(t *testing.T) {
	orig := caddySSLDir
	caddySSLDir = t.TempDir()
	t.Cleanup(func() { caddySSLDir = orig })
	d := "panel.example.com"
	le := filepath.Join(caddySSLDir, "acme-v02.api.letsencrypt.org-directory", d)
	custom := filepath.Join(caddySSLDir, "custom", d)
	_ = os.MkdirAll(le, 0o755)
	_ = os.MkdirAll(custom, 0o755)
	writeTestCert(t, filepath.Join(le, d+".crt"), filepath.Join(le, d+".key"), "le")

	// the bug from the support ticket: a custom dir holding fullchain.pem/key.pem made 2083 fall back to plain HTTP
	if c, _, ok := findCert(d); !ok || c != filepath.Join(le, d+".crt") {
		t.Fatalf("want the Let's Encrypt cert, got %q ok=%v", c, ok)
	}
	_ = os.WriteFile(filepath.Join(custom, "fullchain.pem"), []byte("x"), 0o600)
	if c, _, _ := findCert(d); c != filepath.Join(le, d+".crt") {
		t.Fatalf("half a custom pair must fall through, got %q", c)
	}
	_ = os.WriteFile(filepath.Join(custom, "key.pem"), []byte("x"), 0o600)
	if c, k, _ := findCert(d); c != filepath.Join(custom, "fullchain.pem") || k != filepath.Join(custom, "key.pem") {
		t.Fatalf("want the custom fullchain.pem/key.pem, got %q %q", c, k)
	}
}
