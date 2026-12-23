package emails

import (
	"testing"
)

func TestWebmailFromNames(t *testing.T) {
	for names, want := range map[string]string{
		"openpanel\nopenadmin_golub\n":     "golub",
		"openadmin_roundcube\nopenpanel\n": "roundcube",
		"golub-bench-roundcube\nopenpanel": "",
		"":                                 "",
	} {
		if got := webmailFromNames(names); got != want {
			t.Errorf("%q: %q", names, got)
		}
	}
}
