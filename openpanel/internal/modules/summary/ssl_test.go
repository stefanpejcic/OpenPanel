package summary

import (
	"testing"
	"time"
)

func TestSSLAbandoned(t *testing.T) {
	now := time.Now()
	for days, want := range map[int]bool{9: false, -1: false, -29: false, -31: true, -400: true} {
		if got := sslAbandoned(now.Add(time.Duration(days)*24*time.Hour), now); got != want {
			t.Errorf("%d days: %v", days, got)
		}
	}
}
