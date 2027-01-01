package emails

import "testing"

func TestUntouchedQuotaIsNotSavedAgain(t *testing.T) {
	for _, c := range []struct {
		gb, format, was string
		want            bool
	}{
		{"100", "k", "100K", true}, // shown rounded, the stored one stays exact
		{"1.5", "T", "1.5T", true},
		{"9.8", "G", "9.8G", true},
		{"100", "M", "100K", false},
		{"10", "G", "9.8G", false},
		{"10", "G", "", false}, // a script that posts only the fields it knows
	} {
		if got := quotaUntouched(c.gb, c.format, c.was); got != c.want {
			t.Errorf("%s%s from %q: untouched %v, want %v", c.gb, c.format, c.was, got, c.want)
		}
	}
}
