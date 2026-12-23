package db

import (
	"context"
	"errors"
	"net"
	"os"
	"syscall"
	"testing"
)

func TestDialRetriesOnlyTimeouts(t *testing.T) {
	timeout := &net.OpError{Op: "dial", Err: os.ErrDeadlineExceeded}
	refused := &net.OpError{Op: "dial", Err: syscall.ECONNREFUSED}
	for _, c := range []struct {
		name  string
		errs  []error
		calls int
		want  error
	}{
		{"answers at once", []error{nil}, 1, nil},
		{"answers on the third try", []error{timeout, timeout, nil}, 3, nil},
		{"never answers", []error{timeout, timeout, timeout, timeout}, dialTries, os.ErrDeadlineExceeded},
		{"refused is not tried again", []error{refused}, 1, syscall.ECONNREFUSED},
	} {
		calls := 0
		_, err := dial(context.Background(), "127.0.0.1:3306", func(context.Context, string, string) (net.Conn, error) {
			calls++
			return nil, c.errs[calls-1]
		})
		if calls != c.calls || !errors.Is(err, c.want) {
			t.Errorf("%s: %d calls, error %v", c.name, calls, err)
		}
	}
}

func TestDialStopsWhenTheRequestIsGone(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	calls := 0
	_, err := dial(ctx, "127.0.0.1:3306", func(context.Context, string, string) (net.Conn, error) {
		calls++
		cancel()
		return nil, &net.OpError{Op: "dial", Err: os.ErrDeadlineExceeded}
	})
	if err == nil || calls != 1 {
		t.Errorf("%d calls, error %v", calls, err)
	}
}
