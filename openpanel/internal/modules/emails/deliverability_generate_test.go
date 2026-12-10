package emails

import (
	"context"
	"errors"
	"testing"
)

func TestCanGenerateDKIM(t *testing.T) {
	old := readMailserverDKIMFile
	t.Cleanup(func() { readMailserverDKIMFile = old })
	ctx := context.Background()
	cases := []struct {
		name string
		read func(context.Context, string) ([]byte, error)
		want bool
	}{
		{"key exists", func(context.Context, string) ([]byte, error) { return []byte(sampleDKIMTxt), nil }, false},
		{"mail server down", func(context.Context, string) ([]byte, error) { return nil, errors.New("exit status 125") }, false},
		{"no key", func(context.Context, string) ([]byte, error) { return nil, errNoDKIMKey }, true},
	}
	for _, c := range cases {
		readMailserverDKIMFile = c.read
		if got := canGenerateDKIM(ctx, "example.com"); got != c.want {
			t.Errorf("%s: got %v", c.name, got)
		}
	}
	if canGenerateDKIM(ctx, "../etc") {
		t.Error("bad domain allowed")
	}
}
