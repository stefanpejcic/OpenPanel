package php

import "testing"

func TestVersionsInUseGoFirst(t *testing.T) {
	picks := versionPicks(nil, []string{"8.1", "8.4", "7.4", "8.3"}, map[string]int{"7.4": 2, "8.3": 11, "/": 1})
	want := []PHPVersionPick{{Version: "8.3", Domains: 11}, {Version: "7.4", Domains: 2}, {Version: "8.4"}, {Version: "8.1"}}
	for i, w := range want {
		if picks[i].Version != w.Version || picks[i].Domains != w.Domains {
			t.Errorf("row %d is %s with %d domains, want %s with %d", i, picks[i].Version, picks[i].Domains, w.Version, w.Domains)
		}
	}
}
