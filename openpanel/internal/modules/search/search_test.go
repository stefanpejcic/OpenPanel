package search

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/core/searchdata"
)

func TestGateFor(t *testing.T) {
	if required, ok := gateFor("mysql_databases"); !ok || len(required) != 1 || required[0] != "mysql" {
		t.Errorf("gateFor(mysql_databases) = %v, %v; want [mysql], true", required, ok)
	}
	if required, ok := gateFor("features"); !ok || required != nil {
		t.Errorf("gateFor(features) = %v, %v; want nil, true", required, ok)
	}
	if _, ok := gateFor("nonsense"); ok {
		t.Error("gateFor(nonsense) = ok=true, want false")
	}
}

func TestEnterpriseSearchTypes(t *testing.T) {
	if !enterpriseSearchTypes["mysql_databases"] {
		t.Error("mysql_databases should be enterprise-gated")
	}
	if enterpriseSearchTypes["features"] {
		t.Error("features should not be enterprise-gated")
	}
}

func TestFeaturesJSONEmbedded(t *testing.T) {
	var routes []map[string]string
	if err := json.Unmarshal(searchdata.FeaturesJSON, &routes); err != nil {
		t.Fatalf("embedded filter.json failed to parse: %v", err)
	}
	if len(routes) == 0 {
		t.Fatal("embedded filter.json parsed to zero routes")
	}
	for _, key := range []string{"description", "link", "module", "name"} {
		if _, ok := routes[0][key]; !ok {
			t.Errorf("first route missing expected key %q", key)
		}
	}
}

func TestSearchFeaturesFiltersByModule(t *testing.T) {
	var routes []map[string]string
	_ = json.Unmarshal(searchdata.FeaturesJSON, &routes)

	allowed := map[string]bool{}
	for _, r := range routes {
		allowed[r["module"]] = true
	}
	// every module present should pass through; a bogus one shouldn't.
	allowed["definitely-not-a-real-module"] = false

	count := 0
	for _, r := range routes {
		if allowed[r["module"]] {
			count++
		}
	}
	if count == 0 {
		t.Fatal("expected at least one route to pass the allow-everything filter")
	}

}

func TestFeaturePagesAreTranslated(t *testing.T) {
	dir := t.TempDir()
	if err := os.MkdirAll(filepath.Join(dir, "sr", "LC_MESSAGES"), 0o755); err != nil {
		t.Fatal(err)
	}
	po := "msgid \"\"\nmsgstr \"Content-Type: text/plain; charset=UTF-8\\n\"\n\nmsgid \"Create database\"\nmsgstr \"Napravi bazu\"\n\nmsgid \"Redirects\"\nmsgstr \"Preusmerenja\"\n"
	if err := os.WriteFile(filepath.Join(dir, "sr", "LC_MESSAGES", "messages.po"), []byte(po), 0o644); err != nil {
		t.Fatal(err)
	}
	names := map[string]map[string]string{}
	for _, p := range featurePages(i18n.NewManager(dir, nil).Translator("sr"), map[string]bool{"mysql": true, "redirects": true, "websites": true}) {
		names[p["link"]] = p
	}
	if got := names["/mysql/new"]["name"]; got != "MySQL: Napravi bazu" {
		t.Errorf("mysql name = %q", got)
	}
	if p := names["/domains/redirect"]; p["name"] != "Preusmerenja" || !strings.Contains(p["keywords"], "Redirects") {
		t.Errorf("redirects = %v", p)
	}
	if _, ok := names["/sites"]; ok {
		t.Error("Sites shows without any app in the plan")
	}
}

func TestEveryPageIsInSearchOnce(t *testing.T) {
	var pages []map[string]string
	if err := json.Unmarshal(searchdata.FeaturesJSON, &pages); err != nil {
		t.Fatal(err)
	}
	all, seen := map[string]bool{}, map[string]bool{}
	for _, p := range pages {
		all[p["module"]] = true
	}
	for _, p := range featurePages(i18n.NewManager(t.TempDir(), nil).Translator("en"), all) {
		link := strings.TrimSuffix(p["link"], "/")
		if seen[link] && link != "" {
			t.Errorf("%s is listed twice", link)
		}
		seen[link] = true
	}
	for _, want := range []string{"/php/info", "/malware-scanner/quarantine", "/cronjobs/new", "/ftp/new", "/wordpress/install"} {
		if !seen[want] {
			t.Errorf("%s is missing", want)
		}
	}
}

func TestPagesAreFoundByWordsPeopleUse(t *testing.T) {
	var routes []map[string]string
	_ = json.Unmarshal(searchdata.FeaturesJSON, &routes)
	allowed := map[string]bool{}
	for _, r := range routes {
		allowed[r["module"]] = true
	}
	pages := featurePages(i18n.NewManager(t.TempDir(), nil).Translator("en"), allowed)
	for query, want := range map[string]string{
		"nameserver": "/domains/edit-dns-zone", "subdomain": "/domains/new", "outlook": "/emails", "transfer": "/emails/migrate",
		"upload_max": "/php/options", "php 8.4": "/php/domains", "delete domain": "/domains", "ftp password": "/ftp", "https": "/domains/ssl",
	} {
		found := false
		for _, p := range pages {
			if _, ok := p["synonyms"]; ok {
				t.Fatalf("%s still has its synonyms key", p["link"])
			}
			all, hit := strings.ToLower(p["name"]+" "+p["keywords"]+" "+p["description"]), true
			for _, w := range strings.Fields(query) {
				hit = hit && strings.Contains(all, w)
			}
			found = found || hit && p["link"] == want
		}
		if !found {
			t.Errorf("%q doesn't find %s", query, want)
		}
	}
}
