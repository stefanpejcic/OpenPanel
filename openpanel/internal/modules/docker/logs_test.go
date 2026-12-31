package docker

import (
	"net/http"
	"strings"
	"testing"
	"time"
)

func TestReadRecentLogs(t *testing.T) {
	lines := func(n int) string { return strings.Repeat("x\n", n) }
	for _, tc := range []struct {
		name  string
		tail  int
		out   map[time.Duration]string
		fail  map[time.Duration]bool
		want  int
		reads int
		code  int
	}{
		{"busy log stops at the last hour", 100, map[time.Duration]string{time.Hour: lines(100)}, nil, 100, 1, 200},
		{"quiet log is read whole", 100, map[time.Duration]string{time.Hour: "", 6 * time.Hour: lines(2), 0: lines(40)}, nil, 40, 3, 200},
		{"newest lines when the whole read times out", 100, map[time.Duration]string{time.Hour: lines(5), 6 * time.Hour: lines(30)}, map[time.Duration]bool{0: true}, 30, 3, 200},
		{"error when nothing was read", 100, nil, map[time.Duration]bool{time.Hour: true}, 0, 1, 500},
		{"no limit reads once", -1, map[time.Duration]string{0: lines(7)}, nil, 7, 1, 200},
	} {
		reads := 0
		body, code := readRecentLogs(tc.tail, func(since time.Duration) (string, int) {
			reads++
			if tc.fail[since] {
				return "", http.StatusInternalServerError
			}
			return tc.out[since], http.StatusOK
		})
		if got := strings.Count(body, "\n"); got != tc.want || reads != tc.reads || code != tc.code {
			t.Errorf("%s: lines=%d reads=%d code=%d", tc.name, got, reads, code)
		}
	}
}
