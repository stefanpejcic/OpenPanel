package app

import (
	"context"
	"slices"
	"testing"
)

func TestWithOneBackups(t *testing.T) {
	defer func() { BackupKinds = nil }()
	both := []string{"emails", "backups", "backups_v2"}
	for _, c := range []struct {
		old, v2 bool
		modules []string
		in, out []string
	}{
		{true, false, []string{"backups_v2"}, both, []string{"emails", "backups"}},
		{false, true, []string{"backups_v2"}, both, []string{"emails", "backups_v2"}},
		{true, true, []string{"backups_v2"}, both, both},
		// alone it stays only when the account has such backups
		{true, false, []string{"backups_v2"}, []string{"emails", "backups_v2"}, []string{"emails"}},
		{false, true, []string{"backups_v2"}, []string{"backups_v2"}, []string{"backups_v2"}},
		{true, true, []string{"backups_v2"}, []string{"backups_v2"}, []string{"backups_v2"}},
		// nothing changes while the module is off or for an account with just the old ones
		{true, false, nil, both, both},
		{false, true, []string{"backups_v2"}, []string{"backups"}, []string{"backups"}},
	} {
		BackupKinds = func(context.Context, *App, string) (bool, bool) { return c.old, c.v2 }
		a := &App{}
		a.SetEnabledModulesForTest(c.modules...)
		if got := a.withOneBackups(context.Background(), "example", slices.Clone(c.in)); !slices.Equal(got, c.out) {
			t.Errorf("%v %v %v: got %v, want %v", c.old, c.v2, c.modules, got, c.out)
		}
	}
}
