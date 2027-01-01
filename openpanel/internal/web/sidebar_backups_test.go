package web

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestBackupsV2InTheMenus(t *testing.T) {
	for name, build := range map[string]func(map[string]bool) any{
		"modern":  func(m map[string]bool) any { return BuildSidebarNav(m, nil, "/backups-v2/x") },
		"classic": func(m map[string]bool) any { return BuildClassicSidebarNav(m, nil, "/backups-v2/x") },
	} {
		links := func(m map[string]bool) string { b, _ := json.Marshal(build(m)); return string(b) }
		if got := links(map[string]bool{"backups_v2": true}); !strings.Contains(got, `"/backups-v2"`) {
			t.Errorf("%s: no link: %s", name, got)
		}
		if got := links(map[string]bool{"filemanager": true, "emails": true}); strings.Contains(got, "backups") {
			t.Errorf("%s: a link without the feature: %s", name, got)
		}
		if got := links(map[string]bool{"backups": true}); strings.Contains(got, "backups-v2") || !strings.Contains(got, `"/backups"`) {
			t.Errorf("%s: old backups changed: %s", name, got)
		}
	}
}
