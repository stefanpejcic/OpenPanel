package emails

import (
	"context"
	"slices"
	"strings"
	"testing"
)

func TestNewPasswordError(t *testing.T) {
	ctx := context.Background()
	for pw, ok := range map[string]bool{
		"Str0ng!Passw0rd": true, "--Str0ng!Pass1": true, "Str0ng! Pass w0rd": true,
		"Str0ng!Pass\nroot": false, "Str0ng!Pass\rroot": false, "Str0ng!\x00Pass1": false, "Aa1!": false, strings.Repeat("Aa1!", 8): false, "": false,
	} {
		if got := newPasswordError(ctx, pw, 50); (got == "") != ok {
			t.Errorf("%q: %q", pw, got)
		}
	}
}

func TestChangeMailboxReportsFailure(t *testing.T) {
	old := emailSetup
	defer func() { emailSetup = old }()
	var ran []string
	fail := ""
	emailSetup = func(_ context.Context, args ...string) string {
		ran = append(ran, strings.Join(args, " "))
		if fail != "" && strings.Contains(ran[len(ran)-1], fail) {
			return "mail server is down"
		}
		return ""
	}
	done, failure := changeMailbox(context.Background(), "a@x.com", "suspend", "allow", "Str0ng!Passw0rd")
	if failure != "" || len(done) != 3 || !slices.Equal(ran, []string{"email restrict add receive a@x.com", "email restrict del send a@x.com", "email update a@x.com Str0ng!Passw0rd"}) {
		t.Fatalf("done %v failure %q ran %v", done, failure, ran)
	}
	fail = "update"
	if done, failure = changeMailbox(context.Background(), "a@x.com", "suspend", "", "x"); failure != "mail server is down" || slices.Contains(done, "updated password") {
		t.Fatalf("a failed change was reported as done: %v %q", done, failure)
	}
	if done, failure = changeMailbox(context.Background(), "a@x.com", "--help", "x", ""); len(done) != 0 || failure != "" {
		t.Fatalf("unknown values did something: %v", done)
	}
}

func TestChangeMailboxAlreadySuspended(t *testing.T) {
	old := emailSetup
	defer func() { emailSetup = old }()
	emailSetup = func(_ context.Context, args ...string) string {
		if slices.Contains(args, "receive") {
			return "ERROR restrict-access: User 'a@x.com' already denied to receive mails"
		}
		return ""
	}
	if done, failure := changeMailbox(context.Background(), "a@x.com", "suspend", "suspend", ""); failure != "" || len(done) != 2 {
		t.Fatalf("done %v failure %q", done, failure)
	}
}
