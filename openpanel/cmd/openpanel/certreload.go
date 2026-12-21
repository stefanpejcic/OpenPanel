package main

import (
	"crypto/tls"
	"log"
	"sync"
	"time"

	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

// certReloader serves the panel cert and picks up a renewed or replaced one without a restart, Let's Encrypt renewal or a custom cert set/removed from OpenAdmin's SSL page
type certReloader struct {
	certFile, keyFile string
	// source finds the panel domain's current cert/key pair, nil keeps the files given at start
	source func() (certFile, keyFile string, ok bool)

	mu        sync.Mutex
	cert      *tls.Certificate
	modTime   time.Time
	keyMod    time.Time
	checkedAt time.Time
	// the pair that last failed to load, logged once instead of every check
	failed string
}

const certCheckInterval = time.Minute

func newCertReloader(certFile, keyFile string, source func() (string, string, bool)) (*certReloader, error) {
	c := &certReloader{source: source}
	if err := c.load(certFile, keyFile); err != nil {
		return nil, err
	}
	c.checkedAt = time.Now()
	return c, nil
}

func (c *certReloader) load(certFile, keyFile string) error {
	info, err := tenantfs.Stat(certFile)
	if err != nil {
		return err
	}
	// read through tenantfs, the cert dirs are root's and the panel has no caps
	certPEM, err := tenantfs.ReadFile(certFile)
	if err != nil {
		return err
	}
	keyPEM, err := tenantfs.ReadFile(keyFile)
	if err != nil {
		return err
	}
	cert, err := tls.X509KeyPair(certPEM, keyPEM)
	if err != nil {
		return err
	}
	c.cert, c.certFile, c.keyFile, c.modTime, c.keyMod = &cert, certFile, keyFile, info.ModTime(), modTime(keyFile)
	return nil
}

// GetCertificate looks at the cert files at most once a minute and reloads when they changed, a broken new pair keeps the old cert in place
func (c *certReloader) GetCertificate(*tls.ClientHelloInfo) (*tls.Certificate, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if time.Since(c.checkedAt) >= certCheckInterval {
		c.checkedAt = time.Now()
		c.refresh()
	}
	return c.cert, nil
}

func (c *certReloader) refresh() {
	certFile, keyFile := c.certFile, c.keyFile
	if c.source != nil {
		// no cert at all (yet) keeps serving the last one rather than failing handshakes
		if cf, kf, ok := c.source(); ok {
			certFile, keyFile = cf, kf
		}
	}
	certMod, keyMod := modTime(certFile), modTime(keyFile)
	if certFile == c.certFile && keyFile == c.keyFile && certMod.Equal(c.modTime) && keyMod.Equal(c.keyMod) {
		return
	}
	sig := certFile + "|" + keyFile + "|" + certMod.String() + "|" + keyMod.String()
	if sig == c.failed {
		return
	}
	if err := c.load(certFile, keyFile); err != nil {
		c.failed = sig
		log.Printf("BOOTSTRAP - certificate %s could not be loaded, keeping %s: %v", certFile, c.certFile, err)
		return
	}
	c.failed = ""
	log.Printf("BOOTSTRAP - reloaded certificate %s", certFile)
}

func modTime(path string) time.Time {
	info, err := tenantfs.Stat(path)
	if err != nil {
		return time.Time{}
	}
	return info.ModTime()
}
