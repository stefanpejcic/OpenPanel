package summary

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/x509"
	"encoding/pem"
	"math/big"
	"os"
	"path/filepath"
	"testing"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

func writeTestFile(t *testing.T, path, content string) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
		t.Fatal(err)
	}
}

func writeTestCert(t *testing.T, path string, left time.Duration) {
	t.Helper()
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	c := &x509.Certificate{SerialNumber: big.NewInt(1), NotBefore: time.Now().Add(-90 * 24 * time.Hour), NotAfter: time.Now().Add(left)}
	der, err := x509.CreateCertificate(rand.Reader, c, c, &key.PublicKey, key)
	if err != nil {
		t.Fatal(err)
	}
	writeTestFile(t, path, string(pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der})))
}

func TestSSLFactUsesTheRightCertificate(t *testing.T) {
	const day = 24 * time.Hour
	oldSSL, oldConf := sslDir, web.CaddyDomainsDir
	defer func() { sslDir, web.CaddyDomainsDir = oldSSL, oldConf }()
	for name, c := range map[string]struct {
		auto, custom time.Duration // 0 is no file
		conf         string
		problem      bool
		text         string
	}{
		"valid custom, old automatic expired":     {-5 * day, 300 * day, "tls /fullchain.pem /key.pem", false, ""},
		"automatic again, old custom still there": {-5 * day, 300 * day, "tls {\n on_demand\n}", true, ""},
		"both expired, custom used":               {-5 * day, -2 * day, "tls /fullchain.pem /key.pem", true, "custom"},
		"only a custom one that expires":          {0, 5 * day, "tls /fullchain.pem /key.pem", true, "custom"},
		"conf can't be read, one is valid":        {-5 * day, 300 * day, "", false, ""},
		"automatic expired":                       {-5 * day, 0, "tls {\n on_demand\n}", true, ""},
		"automatic valid":                         {80 * day, 0, "tls {\n on_demand\n}", false, ""},
	} {
		dir := t.TempDir()
		sslDir, web.CaddyDomainsDir = dir+"/", dir+"/domains"
		if c.auto != 0 {
			writeTestCert(t, sslDir+"acme-v02.api.letsencrypt.org-directory/example.com/example.com.crt", c.auto)
		}
		if c.custom != 0 {
			writeTestCert(t, sslDir+"custom/example.com/fullchain.pem", c.custom)
		}
		if c.conf != "" {
			writeTestFile(t, web.CaddyDomainsDir+"/example.com.conf", c.conf)
		}
		b := Account{Domains: []appctx.Domain{{DomainURL: "example.com"}}}.builder(nil, day)
		b.checkSSL()
		if len(b.facts) != 1 || (b.facts[0].Kind == "ssl") != c.problem || b.facts[0].Text != c.text {
			t.Errorf("%s: %+v", name, b.facts)
		}
	}
}

func TestBackupFactNeedsAFreshList(t *testing.T) {
	old := homeDir
	defer func() { homeDir = old }()
	homeDir = t.TempDir() + "/"
	index := homeDir + "u/available_backups.json"
	writeTestFile(t, index, `[{"backup_file":"u-`+time.Now().AddDate(0, 0, -20).Format("2006-01-02")+`T00-00-00.tar.gz"}]`)
	has := func() bool {
		b := Account{Context: "u", Allowed: map[string]bool{"backups": true}}.builder(nil, time.Hour)
		b.checkBackups()
		for _, f := range b.facts {
			if f.Kind == "backup" {
				return true
			}
			if f.Kind == "no_backup" {
				t.Error("backup.env can't be read, so it isn't known that there is no backup")
			}
		}
		return false
	}
	if !has() {
		t.Error("a list from now with an old backup is a problem")
	}
	if err := os.Chtimes(index, time.Time{}, time.Now().AddDate(0, 0, -10)); err != nil {
		t.Fatal(err)
	}
	if has() {
		t.Error("a list nobody refreshed for ten days says nothing about the last ten days")
	}
}
