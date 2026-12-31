package php

import (
	"os"
	"path/filepath"
	"reflect"
	"testing"
)

var mergeAPI = map[string]VersionInfo{
	"7.4": {IsEOLVersion: true}, "8.1": {IsEOLVersion: true}, "8.2": {IsSecureVersion: true},
	"8.3": {IsSecureVersion: true}, "8.4": {IsLatestVersion: true}, "8.5": {IsLatestVersion: true}, "8.6": {IsNextVersion: true},
}

func mergeRows(versions ...string) []PHPDomainRow {
	var rows []PHPDomainRow
	for i, v := range versions {
		rows = append(rows, PHPDomainRow{DomainURL: string(rune('a'+i)) + ".example.com", PHPVersion: v})
	}
	return rows
}

func TestPlanPHPMerges(t *testing.T) {
	installed := []string{"7.4", "8.1", "8.2", "8.3", "8.4", "8.5", "8.6"}
	needs := func(n siteNeeds) func(string, bool) siteNeeds { return func(string, bool) siteNeeds { return n } }
	cases := []struct {
		name  string
		facts mergeFacts
		want  []string
	}{
		{"one version", mergeFacts{Rows: mergeRows("8.3", "8.3")}, nil},
		{"nearest newer, not the newest", mergeFacts{Rows: mergeRows("8.2", "8.3", "8.4", "8.4"), Default: "8.4"}, []string{"8.2>8.3"}},
		{"newer before older", mergeFacts{Rows: mergeRows("8.2", "8.3", "8.4"), Default: "8.2"}, []string{"8.3>8.4"}},
		{"older when nothing newer is in use", mergeFacts{Rows: mergeRows("8.3", "8.3", "8.3", "8.3", "8.4")}, []string{"8.4>8.3"}},
		{"never to an EOL version", mergeFacts{Rows: mergeRows("8.1", "8.1", "8.1", "8.1", "8.2")}, nil},
		{"never to an unreleased version", mergeFacts{Rows: mergeRows("8.5", "8.6"), Default: "8.6"}, nil},
		{"across a major version", mergeFacts{Rows: mergeRows("7.4", "8.3"), Default: "8.3"}, []string{"7.4>8.3"}},
		{"never down a major version", mergeFacts{Rows: mergeRows("7.4", "7.4", "7.4", "7.4", "8.3"), API: map[string]VersionInfo{"7.4": {IsSecureVersion: true}, "8.3": {IsLatestVersion: true}}}, nil},
		{"too many domains", mergeFacts{Rows: mergeRows("8.3", "8.3", "8.3", "8.3", "8.4", "8.4", "8.4", "8.4")}, nil},
		{"default stays running", mergeFacts{Rows: mergeRows("8.3", "8.4"), Default: "8.3"}, []string{"8.4>8.3"}},
		{"stopped version saves nothing", mergeFacts{Rows: mergeRows("8.3", "8.4"), Default: "8.4", Running: func(v string) bool { return v != "8.3" }}, nil},
		{"cron job keeps it", mergeFacts{Rows: mergeRows("8.3", "8.4"), Default: "8.4", CronsLeft: func(string, []string) bool { return true }}, nil},
		{"composer says no", mergeFacts{Rows: mergeRows("8.2", "8.4"), Default: "8.4", Needs: needs(siteNeeds{Constraints: []string{"~8.2.0 || ~8.3.0"}})}, nil},
		{"next version when the nearest is refused", mergeFacts{Rows: mergeRows("8.2", "8.3", "8.4"), Default: "8.4", Needs: needs(siteNeeds{Constraints: []string{"^8.4"}})}, []string{"8.2>8.4", "8.3>8.4"}},
		{"plugin needs the newer version", mergeFacts{Rows: mergeRows("8.3", "8.4"), Default: "8.3", Needs: needs(siteNeeds{Min: []string{"8.4.1"}})}, nil},
		{"domains without PHP", mergeFacts{Rows: mergeRows("/", "8.4"), Default: "8.4"}, nil},
		{"no support data", mergeFacts{Rows: mergeRows("8.3", "8.4"), Default: "8.4", API: map[string]VersionInfo{}}, nil},
		{"target not offered", mergeFacts{Rows: mergeRows("8.3", "8.4"), Default: "8.4", Installed: []string{"8.3"}}, nil},
	}
	for _, c := range cases {
		if c.facts.API == nil {
			c.facts.API = mergeAPI
		}
		if c.facts.Installed == nil {
			c.facts.Installed = installed
		}
		var got []string
		for _, m := range planPHPMerges(c.facts) {
			got = append(got, m.From+">"+m.To)
		}
		if !reflect.DeepEqual(got, c.want) {
			t.Errorf("%s: got %v, want %v", c.name, got, c.want)
		}
	}
}

// one site that can't move keeps the container, so its neighbours aren't suggested either
func TestPlanPHPMergesAllOrNothing(t *testing.T) {
	f := mergeFacts{Rows: mergeRows("8.2", "8.2", "8.4"), Default: "8.4", Installed: []string{"8.2", "8.4"}, API: mergeAPI,
		Needs: func(d string, _ bool) siteNeeds {
			if d == "b.example.com" {
				return siteNeeds{Constraints: []string{"8.2.*"}}
			}
			return siteNeeds{}
		}}
	if got := planPHPMerges(f); got != nil {
		t.Errorf("got %+v", got)
	}
}

func TestComposerAllows(t *testing.T) {
	cases := []struct {
		constraint, version string
		want                bool
	}{
		{"^8.1", "8.4", true}, {"^8.1", "8.0", false}, {"^7.4|^8.0", "8.3", true}, {"^7.4 || ^8.0", "7.3", false},
		{"~8.1", "8.4", true}, {"~8.1.0", "8.2", false}, {"~8.1.0||~8.2.0", "8.2", true},
		{">=7.4", "8.4", true}, {">= 7.4", "8.4", true}, {">=7.4 <8.3", "8.3", false}, {">=7.4,<8.3", "8.2", true},
		{"8.1.*", "8.1", true}, {"8.1.*", "8.2", false}, {"8.*", "8.4", true}, {"*", "8.4", true},
		{"7.4 - 8.2", "8.2", true}, {"7.4 - 8.2", "8.0", true}, {"7.4 - 8.2", "8.3", false},
		{">=8.3.10", "8.3", true}, {"^7.2.5 || ^8.0.2", "8.0", true}, {"^7.2", "8.0", false}, {"!=8.3.1 >=8.0", "8.3", true},
		{"dev-main", "8.4", false}, {"", "8.4", false},
	}
	for _, c := range cases {
		if got := composerAllows(c.constraint, c.version); got != c.want {
			t.Errorf("composerAllows(%q, %s) = %v", c.constraint, c.version, got)
		}
	}
}

func TestReadSiteNeeds(t *testing.T) {
	dir := t.TempDir()
	write := func(name, content string) {
		p := filepath.Join(dir, name)
		if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(p, []byte(content), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	if readSiteNeeds([]string{dir}, true).known() {
		t.Error("an empty docroot has no known needs")
	}
	write("wp-includes/version.php", "<?php\n$wp_version = '6.6.2';\n$required_php_version = '7.2.24';\n")
	write("wp-content/plugins/shop/shop.php", "<?php\n/**\n * Plugin Name: Shop\n * Requires PHP: 8.1\n */")
	write("wp-content/themes/plain/style.css", "/*\nTheme Name: Plain\nRequires PHP: 7.4\n*/")
	write("composer.json", `{"require":{"php":"^8.1","ext-gd":"*"}}`)
	write("composer.lock", `{"packages":[{"name":"a/b","require":{"php":"<8.4"}},{"name":"c/d","require":[]}]}`)

	n := readSiteNeeds([]string{dir}, true)
	want := siteNeeds{Min: []string{"7.2.24", "7.4", "8.1"}, Constraints: []string{"^8.1", "<8.4"}, WordPress: []string{"6.6"}}
	if !reflect.DeepEqual(n, want) {
		t.Fatalf("got %+v, want %+v", n, want)
	}
	for v, ok := range map[string]bool{"8.0": false, "8.1": true, "8.3": true, "8.4": false} {
		if n.allows(v) != ok {
			t.Errorf("allows(%s) = %v", v, !ok)
		}
	}
	if m := readSiteNeeds([]string{dir}, false).Min; !reflect.DeepEqual(m, []string{"7.2.24"}) {
		t.Errorf("plugins are only read for an older version, got %v", m)
	}
	// WordPress before 5.6 doesn't run on PHP 8
	if (siteNeeds{WordPress: []string{"5.5"}}).allows("8.0") || !(siteNeeds{WordPress: []string{"5.5"}}).allows("7.4") {
		t.Error("WordPress 5.5 has to stay on PHP 7")
	}
}

func TestMergeDifferences(t *testing.T) {
	if got := missingExtensions(map[string]bool{"gd": true, "imap": true, "redis": true, "the ioncube php loader + ioncube24": true}, map[string]bool{"gd": true}); !reflect.DeepEqual(got, []string{"imap", "redis"}) {
		t.Errorf("got %v", got)
	}
	got := iniDifferences(
		iniFile{Set: map[string]string{"memory_limit": "512M", "display_errors": "Off", "a": `"x"`, "sid_length": "26"}, Stock: map[string]string{"memory_limit": "256M", "sid_length": "26"}},
		iniFile{Set: map[string]string{"memory_limit": "256M", "display_errors": "off", "a": "x", "b": "1"}, Stock: map[string]string{"memory_limit": "256M"}})
	if !reflect.DeepEqual(got, []string{"b - → 1", "memory_limit 512M → 256M"}) {
		t.Errorf("got %v", got)
	}
}
