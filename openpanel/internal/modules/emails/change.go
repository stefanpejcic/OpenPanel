package emails

import (
	"bytes"
	"context"
	"os/exec"
	"strings"

	"gist.github.com/stefanpejcic/openpanel/internal/core/validators"
)

// emailSetup runs opencli email-setup and returns why it failed, swapped in tests
var emailSetup = func(ctx context.Context, args ...string) string {
	cmd := exec.CommandContext(ctx, "opencli", append([]string{"email-setup"}, args...)...)
	var stderr bytes.Buffer
	cmd.Stderr = &stderr
	out, err := cmd.Output()
	if err == nil {
		return ""
	}
	return emailAnsiRE.ReplaceAllString(addFailureReason(stderr.String(), string(out)), "")
}

// newPasswordError is the rule for a new password of an existing mailbox, the same one the create form has
func newPasswordError(ctx context.Context, password string, threshold int) string {
	switch {
	case len(password) < 8 || len(password) > 30:
		return "Password must be between 8 and 30 characters."
	case !validators.IsPasswordStrongEnough(password, threshold):
		return "Password does not meet the required strength."
	case validators.IsBreachedPassword(ctx, password):
		return "This password has appeared in a data breach, please choose a different one."
	}
	for _, c := range password {
		if c < ' ' || c == 0x7f {
			return "Password can't contain line breaks or control characters."
		}
	}
	return ""
}

// changeMailbox suspends or allows incoming and outgoing mail and sets the password, and stops at the first failure
func changeMailbox(ctx context.Context, email, incoming, outgoing, password string) (done []string, failure string) {
	for _, c := range []struct{ value, want, verb, direction, log string }{
		{incoming, "suspend", "add", "receive", "suspended incoming emails"},
		{incoming, "allow", "del", "receive", "unsuspended incoming emails"},
		{outgoing, "suspend", "add", "send", "suspended outgoing emails"},
		{outgoing, "allow", "del", "send", "unsuspended outgoing emails"},
	} {
		if c.value != c.want {
			continue
		}
		// the form sends both directions, the one that's suspended already is no failure
		if failure = emailSetup(ctx, "email", "restrict", c.verb, c.direction, email); failure != "" && !(c.verb == "add" && strings.Contains(failure, "already denied")) {
			return done, failure
		}
		failure = ""
		done = append(done, c.log)
	}
	if password != "" {
		if failure = emailSetup(ctx, "email", "update", email, password); failure != "" {
			return done, failure
		}
		done = append(done, "updated password")
	}
	return done, ""
}
