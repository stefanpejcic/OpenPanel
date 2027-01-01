package processmanager

import (
	"net/http"
	"testing"
)

func TestContainerOfPID(t *testing.T) {
	ps := []Process{{Container: "apache", PID: "1"}, {Container: "mariadb", PID: "1"}, {Container: "apache", PID: "7"}, {Container: "mariadb", PID: "7"}, {Container: "redis", PID: "9"}}
	for _, c := range []struct {
		pid, want, container string
		status               int
	}{
		{"9", "", "redis", 0},
		{"7", "mariadb", "mariadb", 0},
		{"7", "", "", http.StatusConflict}, // never guess which one
		{"9", "apache", "", http.StatusForbidden},
		{"5", "", "", http.StatusForbidden},
	} {
		got, status, msg := containerOfPID(ps, c.pid, c.want)
		if got != c.container || status != c.status || (msg == "") != (status == 0) {
			t.Errorf("%s in %q = %q %d %q", c.pid, c.want, got, status, msg)
		}
	}
}
