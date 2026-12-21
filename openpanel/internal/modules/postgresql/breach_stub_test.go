package postgresql

import (
	"context"
	"os"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/core/validators"
)

// the real breach check asks a remote service or a local list, unit tests must not depend on either
func TestMain(m *testing.M) {
	validators.IsBreachedPassword = func(context.Context, string) bool { return false }
	os.Exit(m.Run())
}
