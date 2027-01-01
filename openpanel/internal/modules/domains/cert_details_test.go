package domains

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/pem"
	"math/big"
	"strings"
	"testing"
	"time"
)

func TestCertDetails(t *testing.T) {
	same := func(s string) string { return s }
	now := time.Date(2027, 1, 1, 12, 0, 0, 0, time.UTC)
	key, _ := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	ca := &x509.Certificate{SerialNumber: big.NewInt(1), Subject: pkix.Name{Organization: []string{"Test CA"}, CommonName: "E1"}, NotAfter: now.AddDate(1, 0, 0), IsCA: true, BasicConstraintsValid: true}
	make := func(from, to time.Time, parent *x509.Certificate) string {
		tpl := &x509.Certificate{SerialNumber: big.NewInt(255), Subject: pkix.Name{CommonName: "example.com"}, DNSNames: []string{"example.com", "www.example.com"}, NotBefore: from, NotAfter: to}
		if parent == nil {
			parent = tpl
		}
		der, err := x509.CreateCertificate(rand.Reader, tpl, parent, &key.PublicKey, key)
		if err != nil {
			t.Fatal(err)
		}
		return string(pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der}))
	}
	good := make(now.AddDate(0, 0, -30), now.AddDate(0, 0, 60), ca)
	files, leaf := splitCertFiles("Certificate:\n" + good + good + "Key:\n-----BEGIN EC PRIVATE KEY-----\nAAAA\n-----END EC PRIVATE KEY-----\n")
	if len(files) != 3 || files[0].Name != "Certificate" || files[1].Name != "Chain" || files[2].Name != "Private key" {
		t.Fatalf("files: %+v", files)
	}
	d := describeCert(leaf, now, same)
	if d.State != "valid" || d.Title != "Valid for 60 days" || d.Passed != 33 || d.Issuer != "Test CA (E1)" || d.Serial != "FF" || len(d.Names) != 2 || !strings.HasPrefix(d.Key, "ECDSA") {
		t.Errorf("details: %+v", d)
	}
	for want, c := range map[string]string{
		"soon":    make(now.AddDate(0, 0, -80), now.AddDate(0, 0, 5), ca),
		"expired": make(now.AddDate(0, 0, -90), now.AddDate(0, 0, -3), ca),
		"self":    make(now.AddDate(0, 0, -1), now.AddDate(1, 0, 0), nil),
	} {
		if _, leaf := splitCertFiles(c); describeCert(leaf, now, same).State != want {
			t.Errorf("%s: %+v", want, describeCert(leaf, now, same))
		}
	}
	if files, leaf := splitCertFiles(strings.TrimSpace(good) + "-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----"); len(files) != 2 || leaf == nil {
		t.Errorf("glued to the key: %+v", files)
	}
	if files, leaf := splitCertFiles("no pem here"); len(files) != 1 || leaf != nil || describeCert(leaf, now, same) != nil {
		t.Error("text without a certificate must stay whole")
	}
}
