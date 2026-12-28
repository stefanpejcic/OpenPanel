package validators

import (
	"context"
	"os"
	"path/filepath"
	"testing"
)

func TestIsBreachedPasswordExitCodes(t *testing.T) {
	orig := OpencliBin
	t.Cleanup(func() { OpencliBin = orig })

	bin := filepath.Join(t.TempDir(), "opencli")
	os.WriteFile(bin, []byte("#!/bin/sh\n[ \"$1\" = password_breach_check ] || exit 2\nread -r p; [ \"$p\" = password ] && exit 1; exit 0\n"), 0755)
	OpencliBin = bin

	if !IsBreachedPassword(context.Background(), "password") {
		t.Error("expected exit 1 to mean a breached password")
	}
	if IsBreachedPassword(context.Background(), "Xk9#pLq2!vRt") {
		t.Error("expected exit 0 to mean the password is fine")
	}

	failing := filepath.Join(t.TempDir(), "opencli")
	os.WriteFile(failing, []byte("#!/bin/sh\necho 'OpenCLI scripts must be run as root user.' >&2\nexit 1\n"), 0755)
	OpencliBin = failing
	if IsBreachedPassword(context.Background(), "Xk9#pLq2!vRt") {
		t.Error("expected an opencli that failed with an error to let the password through")
	}

	OpencliBin = filepath.Join(t.TempDir(), "missing")
	if IsBreachedPassword(context.Background(), "password") {
		t.Error("expected a missing opencli to let the password through")
	}
}
