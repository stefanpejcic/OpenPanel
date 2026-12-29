package prestashop

import "testing"

func TestPHPNewerThan(t *testing.T) {
	for v, want := range map[string]bool{"7.4": false, "8.0": false, "8.1": false, "8.2": true, "8.5": true, "9.0": true, "": true} {
		if got := phpNewerThan(v, 8, 1); got != want {
			t.Errorf("phpNewerThan(%q, 8, 1) = %v, want %v", v, got, want)
		}
	}
}
