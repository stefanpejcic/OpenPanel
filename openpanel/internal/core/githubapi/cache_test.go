package githubapi

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestGetCache(t *testing.T) {
	calls, limited := 0, false
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		calls++
		if limited {
			w.Header().Set("X-RateLimit-Remaining", "0")
			w.WriteHeader(http.StatusForbidden)
			return
		}
		_, _ = w.Write([]byte("v1"))
	}))
	defer srv.Close()
	get := func() (string, error) {
		b, err := Get(context.Background(), srv.URL, time.Second)
		return string(b), err
	}
	age := func(d time.Duration) { cache[srv.URL] = cached{body: []byte("v1"), at: time.Now().Add(-d)} }

	for range 2 {
		if b, err := get(); b != "v1" || err != nil {
			t.Fatalf("got %q, %v", b, err)
		}
	}
	if calls != 1 {
		t.Errorf("a fresh answer was asked for again, %d calls", calls)
	}

	limited = true
	age(time.Hour)
	if b, err := get(); b != "v1" || err != nil {
		t.Errorf("rate limited with an old answer: got %q, %v", b, err)
	}
	age(48 * time.Hour)
	if _, err := get(); !errors.Is(err, ErrRateLimited) {
		t.Errorf("rate limited with an expired answer: got %v", err)
	}
}
