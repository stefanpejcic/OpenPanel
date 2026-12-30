package dashboard

import (
	"encoding/json"
	"strings"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/core/searchdata"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

func testTranslator(t *testing.T) i18n.Translator {
	return i18n.NewManager(t.TempDir(), nil).Translator("en")
}

func TestBuildDashboardSectionsEmpty(t *testing.T) {
	sections := buildDashboardSections(testTranslator(t), map[string]bool{}, nil, "classic", nil, web.ThemeClassic)
	if len(sections) != 0 {
		t.Errorf("expected no sections for an empty allowed set, got %d: %+v", len(sections), sections)
	}
}

func TestBuildDashboardSectionsFilesOnly(t *testing.T) {
	sections := buildDashboardSections(testTranslator(t), map[string]bool{"filemanager": true}, nil, "classic", nil, web.ThemeClassic)
	if len(sections) != 1 || sections[0].Key != "files" {
		t.Fatalf("expected exactly one 'files' section, got %+v", sections)
	}
	for _, item := range sections[0].Items {
		if item.Key != "filemanager" {
			t.Errorf("expected only filemanager items, got item with key %q", item.Key)
		}
	}
	// 3 filemanager items in the source list.
	if len(sections[0].Items) != 3 {
		t.Errorf("expected 3 filemanager items, got %d: %+v", len(sections[0].Items), sections[0].Items)
	}
}

func TestBuildDashboardSectionsPreservesOrder(t *testing.T) {
	allowed := map[string]bool{"docker": true, "filemanager": true, "account": true}
	sections := buildDashboardSections(testTranslator(t), allowed, nil, "classic", nil, web.ThemeClassic)

	var keys []string
	for _, s := range sections {
		keys = append(keys, s.Key)
	}
	want := []string{"files", "docker", "account"}
	if len(keys) != len(want) {
		t.Fatalf("got sections %v, want %v", keys, want)
	}
	for i := range want {
		if keys[i] != want[i] {
			t.Errorf("section order[%d] = %q, want %q (full: %v)", i, keys[i], want[i], keys)
		}
	}
}

func TestBuildDashboardSectionsTargetBlank(t *testing.T) {
	sections := buildDashboardSections(testTranslator(t), map[string]bool{"phpmyadmin": true}, nil, "classic", nil, web.ThemeClassic)
	if len(sections) != 1 {
		t.Fatalf("expected one section, got %+v", sections)
	}
	for _, item := range sections[0].Items {
		if item.Href == "/phpmyadmin" && item.Target != "_blank" {
			t.Errorf("expected phpMyAdmin link to open in a new tab, got target=%q", item.Target)
		}
	}
}

// the dashboard mirrors the sidebar: with every feature on, its sections appear in sidebar order, only single-page areas are folded into a neighbouring section
func TestBuildDashboardSectionsMatchSidebarOrder(t *testing.T) {
	allowed := map[string]bool{}
	for _, s := range allSections() {
		for _, item := range s.Items {
			allowed[item.Key] = true
		}
	}

	var titles, labels []string
	for _, s := range buildDashboardSections(testTranslator(t), allowed, nil, "modern", nil, web.ThemeClassic) {
		titles = append(titles, s.Title)
	}
	for _, item := range web.BuildSidebarNav(allowed, nil, "/dashboard") {
		if item.Label != "Cron jobs" && item.Label != "Server info" {
			labels = append(labels, item.Label)
		}
	}
	if strings.Join(titles, ",") != strings.Join(labels, ",") {
		t.Errorf("dashboard sections %v don't match the sidebar %v", titles, labels)
	}

	for _, s := range buildDashboardSections(testTranslator(t), allowed, nil, "modern", nil, web.ThemeClassic) {
		if len(s.Items) < 2 {
			t.Errorf("section %q has a single icon, it should join a neighbouring section", s.Title)
		}
	}
}

func TestBuildDashboardSectionsAppKeys(t *testing.T) {
	allowed := map[string]bool{"wordpress": true, "nodejs": true, "joomla": true, "websites": true}
	keys := parseAppKeys("wordpress joomla,nodejs bogus python")
	for _, style := range []string{"classic", "modern"} {
		var got []string
		for _, s := range buildDashboardSections(testTranslator(t), allowed, nil, style, keys, web.ThemeClassic) {
			if s.Key == "websites" {
				for _, item := range s.Items {
					got = append(got, item.Key)
				}
			}
		}
		if strings.Join(got, " ") != "wordpress joomla nodejs" {
			t.Errorf("%s: expected configured apps in order, got %v", style, got)
		}
	}
}

func TestBuildDashboardSectionsSitesNeedsAnApp(t *testing.T) {
	for _, style := range []string{"classic", "modern"} {
		sections := buildDashboardSections(testTranslator(t), map[string]bool{"websites": true}, nil, style, nil, web.ThemeClassic)
		if len(sections) != 0 {
			t.Errorf("%s: expected no Websites section without any app enabled, got %+v", style, sections)
		}
		sections = buildDashboardSections(testTranslator(t), map[string]bool{"websites": true, "nodejs": true}, nil, style, nil, web.ThemeClassic)
		if len(sections) != 1 || len(sections[0].Items) != 1 || sections[0].Items[0].Key != "websites" {
			t.Errorf("%s: expected only the Sites tile with nodejs enabled, got %+v", style, sections)
		}
	}
}

// the built-in templates load Remix Icon only, so pinned apps need ri- icons there and keep their bi- icons on theme folders
func TestWebsitesItemsIconsPerKit(t *testing.T) {
	defaults := []SectionItem{{"git", "/git", "ri-git-branch-line", "Git", "", false}}
	keys := []string{"joomla", "git", "docker"}
	classic := websitesItems(defaults, keys, web.ThemeClassic)
	modern := websitesItems(defaults, keys, web.ThemeModern)
	if len(classic) != 3 || len(modern) != 3 {
		t.Fatalf("want 3 items, got classic=%d modern=%d", len(classic), len(modern))
	}
	for _, item := range classic {
		if !strings.HasPrefix(item.Icon, "ri-") {
			t.Errorf("classic %s icon = %q, want a Remix icon", item.Key, item.Icon)
		}
	}
	if modern[0].Icon != appItems["joomla"].Icon || modern[2].Icon != appItems["docker"].Icon {
		t.Errorf("modern kit should keep the bi- icons, got %q and %q", modern[0].Icon, modern[2].Icon)
	}
	for key := range appItems {
		if appItemsClassicIcons[key] == "" {
			t.Errorf("appItems %q has no classic icon", key)
		}
	}
}

func TestSearchPagesUseTheSameModuleAsTools(t *testing.T) {
	var pages []map[string]string
	if err := json.Unmarshal(searchdata.FeaturesJSON, &pages); err != nil {
		t.Fatal(err)
	}
	module := map[string]string{}
	for _, sections := range [][]Section{allSections(), classicSections()} {
		for _, s := range sections {
			for _, it := range s.Items {
				module[it.Href] = it.Key
			}
		}
	}
	for _, p := range pages {
		if want, ok := module[p["link"]]; ok && want != p["module"] {
			t.Errorf("%s (%s) has module %q, Tools has %q", p["name"], p["link"], p["module"], want)
		}
	}
}
