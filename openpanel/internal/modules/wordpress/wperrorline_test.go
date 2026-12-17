package wordpress

import (
	"testing"
	"time"
)

func TestWPErrorLine(t *testing.T) {
	for out, want := range map[string]string{
		"Error: Error establishing a database connection.\n":                                                     "Error: Error establishing a database connection.",
		"PHP Warning: x\nPHP Fatal error:  Uncaught Error: y in /a.php:1\nStack trace:\n#0 wp_install('secret')": "PHP Fatal error:  Uncaught Error: y in /a.php:1",
		"nothing useful\n": "",
		"":                 "",
	} {
		if got := wpErrorLine(out); got != want {
			t.Errorf("wpErrorLine(%q) = %q, want %q", out, got, want)
		}
	}
}

func TestArchiveOutdated(t *testing.T) {
	now := time.Now()
	for _, tc := range []struct {
		version string
		age     time.Duration
		want    bool
	}{
		{"latest", time.Hour, false}, {"latest", 50 * 24 * time.Hour, true}, {"7.1.5", 50 * 24 * time.Hour, false},
	} {
		if got := archiveOutdated(tc.version, now.Add(-tc.age), now); got != tc.want {
			t.Errorf("archiveOutdated(%q, %v) = %v, want %v", tc.version, tc.age, got, tc.want)
		}
	}
}
