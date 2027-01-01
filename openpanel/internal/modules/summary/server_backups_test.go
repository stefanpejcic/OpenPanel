package summary

import (
	"context"
	"strings"
	"testing"
	"time"
)

func TestServerBackups(t *testing.T) {
	old, oldHome := lastServerBackup, homeDir
	defer func() { lastServerBackup, homeDir = old, oldHome }()
	homeDir = t.TempDir() + "/"
	for name, c := range map[string]struct {
		on         bool
		age        int
		fact, text string
	}{
		"off says nothing":        {false, 1, "", ""},
		"first one still to come": {true, -1, "", ""},
		"fresh":                   {true, 1, "backup_ok", "was backed up on"},
		"stale":                   {true, 20, "backup", "20 days old"},
	} {
		lastServerBackup = func(context.Context, string) (time.Time, bool) {
			if c.age < 0 {
				return time.Time{}, c.on
			}
			return time.Now().AddDate(0, 0, -c.age), c.on
		}
		b := Account{Context: "u", Allowed: map[string]bool{"backups_v2": true}}.builder(nil, time.Hour)
		b.checkBackups()
		kind, text := "", strings.Join(b.s.Good, "")
		for _, f := range b.facts {
			kind += f.Kind
		}
		for _, i := range b.s.Look {
			text += i.Title
		}
		if kind != c.fact || (c.text == "") != (text == "") || !strings.Contains(text, c.text) {
			t.Errorf("%s: %q %q", name, kind, text)
		}
	}
}
