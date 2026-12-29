package account

import (
	"context"
	"testing"

	"github.com/gorilla/sessions"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/config"
	"gist.github.com/stefanpejcic/openpanel/internal/core/validators"
)

func TestUpdatePasswordByIDRejectsBreachedPassword(t *testing.T) {
	orig := validators.IsBreachedPassword
	t.Cleanup(func() { validators.IsBreachedPassword = orig })
	validators.IsBreachedPassword = func(context.Context, string) bool { return true }

	// no DB on the App, so this would panic if the check didn't stop it first
	a := &appctx.App{Config: config.Config{"password_strength": "50"}}
	sess := &sessions.Session{Values: map[interface{}]interface{}{}}
	if got := updatePasswordByID(context.Background(), a, sess, 1, "Password123"); got != errPasswordCommon {
		t.Errorf("expected %q, got %q", errPasswordCommon, got)
	}
	if got := updatePasswordByID(context.Background(), a, sess, 1, "abc"); got != errPasswordWeak {
		t.Errorf("expected the strength check to run first, got %q", got)
	}
}
