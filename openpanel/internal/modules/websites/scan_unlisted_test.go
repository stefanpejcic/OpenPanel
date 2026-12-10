package websites

import (
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

func writeScanFiles(t *testing.T, root string, files ...string) {
	t.Helper()
	for _, f := range files {
		p := filepath.Join(root, filepath.FromSlash(f))
		if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(p, []byte("<?php\n"), 0o644); err != nil {
			t.Fatal(err)
		}
	}
}

func TestPHPSiteCandidates(t *testing.T) {
	cases := []struct {
		name  string
		files []string
		taken []string
		want  []string
	}{
		{"php site in the docroot", []string{"index.php", "includes/index.php"}, nil, []string{""}},
		{"php endpoint without index.php", []string{"verify.php", "config.php", "releases.json"}, nil, []string{""}},
		{"default page only", []string{"index.html"}, nil, nil},
		{"empty docroot", nil, nil, nil},
		{"whmcs in a subfolder of an empty docroot", []string{"index.html", "billing/index.php", "billing/configuration.php"}, nil, []string{"billing"}},
		{"plain script in a subfolder of an empty docroot", []string{"tool/index.php"}, nil, []string{"tool"}},
		{"listed wordpress keeps its own folders", []string{"index.php", "wp-config.php", "wp-admin/index.php", "wp-content/index.php"}, []string{""}, nil},
		{"whmcs beside a listed wordpress", []string{"index.php", "wp-admin/index.php", "billing/index.php", "billing/configuration.php"}, []string{""}, []string{"billing"}},
		{"laravel beside an unlisted php site", []string{"index.php", "admin/index.php", "app2/index.php", "app2/artisan"}, nil, []string{"", "app2"}},
		{"subfolder already listed", []string{"shop/index.php", "shop/composer.json"}, []string{"shop"}, nil},
		{"dependency and cache folders", []string{"vendor/index.php", "node_modules/index.php", "cache/index.php", ".git/index.php"}, nil, nil},
		{"folder name the installer would refuse", []string{"my app/index.php"}, nil, nil},
		{"index.php is a folder", []string{"index.php/readme.txt"}, nil, nil},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			root := t.TempDir()
			writeScanFiles(t, root, tc.files...)
			got := phpSiteCandidates(root, func(sub string) bool { return slices.Contains(tc.taken, sub) })
			if !slices.Equal(got, tc.want) {
				t.Errorf("got %q, want %q", got, tc.want)
			}
		})
	}
}

func TestPHPSiteCandidatesMissingDocroot(t *testing.T) {
	if got := phpSiteCandidates(filepath.Join(t.TempDir(), "gone"), func(string) bool { return false }); got != nil {
		t.Errorf("got %q, want nothing", got)
	}
}

func TestStaticSiteRoot(t *testing.T) {
	placeholder := []byte("<html><body>Default page</body></html>\n")
	cases := []struct {
		name  string
		files map[string]string
		want  bool
	}{
		{"multi page site", map[string]string{"index.html": "<h1>Home</h1>", "about.html": "<h1>About</h1>", "assets/site.css": "body{}"}, true},
		{"single hand-made page", map[string]string{"index.html": "<h1>Coming soon</h1>"}, true},
		{"index.htm", map[string]string{"index.htm": "<h1>Old school</h1>"}, true},
		{"panel default page", map[string]string{"index.html": string(placeholder)}, false},
		{"default page without the trailing newline", map[string]string{"index.html": "<html><body>Default page</body></html>"}, false},
		{"default page plus the user's files", map[string]string{"index.html": string(placeholder), "notes.txt": "x"}, false},
		{"no index", map[string]string{"about.html": "<h1>About</h1>"}, false},
		{"php in the docroot", map[string]string{"index.html": "<h1>Home</h1>", "contact.php": "<?php"}, false},
		{"index only in a subfolder", map[string]string{"docs/index.html": "<h1>Docs</h1>"}, false},
		{"empty docroot", nil, false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			root := t.TempDir()
			for name, body := range tc.files {
				p := filepath.Join(root, filepath.FromSlash(name))
				if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
					t.Fatal(err)
				}
				if err := os.WriteFile(p, []byte(body), 0o644); err != nil {
					t.Fatal(err)
				}
			}
			if got := staticSiteRoot(root, placeholder); got != tc.want {
				t.Errorf("got %v, want %v", got, tc.want)
			}
		})
	}

	t.Run("no default page on the server", func(t *testing.T) {
		root := t.TempDir()
		writeScanFiles(t, root, "index.html")
		if !staticSiteRoot(root, nil) {
			t.Error("a docroot with an index.html should count when there is no default page to compare with")
		}
	})
}

func TestScanSummaryKeepsPickedSitesApart(t *testing.T) {
	o := &scanOutcome{found: []scanFound{{cmsType: "wordpress", path: "a.tld", version: "6.5"}}}
	got := o.summary([]scanCandidate{{SiteName: "b.tld/billing", Type: "PHP"}})
	for _, want := range []string{"Wordpress installation: a.tld\n", "Not listed yet: b.tld/billing (PHP)\n"} {
		if !strings.Contains(got, want) {
			t.Errorf("summary missing %q in %q", want, got)
		}
	}
	// older themes compare against this exact text for "nothing found"
	if empty := (&scanOutcome{}).summary(nil); strings.TrimSpace(empty) != "Scan completed. Found installations:" {
		t.Errorf("empty summary = %q", empty)
	}
}

func TestScanCMSClaims(t *testing.T) {
	all := map[string]bool{"wordpress": true, "joomla": true, "opencart": true, "nextcloud": true, "prestashop": true, "drupal": true, "matomo": true, "moodle": true, "mediawiki": true}
	write := func(dir, name, body string) {
		p := filepath.Join(dir, filepath.FromSlash(name))
		if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(p, []byte(body), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	cases := []struct {
		name  string
		files map[string]string
		want  bool
	}{
		{"wordpress", map[string]string{"wp-config.php": "<?php"}, true},
		{"joomla", map[string]string{"configuration.php": "<?php class JConfig { public $db = 'j'; }"}, true},
		{"whmcs is not joomla", map[string]string{"configuration.php": "<?php $db_name = 'whmcs';"}, false},
		{"opencart", map[string]string{"config.php": "<?php define('DB_HOSTNAME', 'localhost');", "admin/config.php": "<?php"}, true},
		{"nextcloud", map[string]string{"config/config.php": "<?php"}, true},
		{"prestashop", map[string]string{"app/config/parameters.php": "<?php"}, true},
		{"drupal", map[string]string{"sites/default/settings.php": "<?php"}, true},
		{"drupal with web root", map[string]string{"web/sites/default/settings.php": "<?php"}, true},
		{"matomo", map[string]string{"config/config.ini.php": "; <?php exit;"}, true},
		{"moodle", map[string]string{"config.php": "<?php $CFG->dbhost = 'localhost';"}, true},
		{"plain config.php", map[string]string{"config.php": "<?php $x = 1;"}, false},
		{"mediawiki", map[string]string{"LocalSettings.php": "<?php"}, true},
		{"laravel", map[string]string{"artisan": "#!/usr/bin/env php", ".env": "APP_KEY="}, false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			dir := t.TempDir()
			for n, b := range tc.files {
				write(dir, n, b)
			}
			if got := scanCMSClaims(dir, all); got != tc.want {
				t.Errorf("scanCMSClaims = %v, want %v", got, tc.want)
			}
			// a CMS the plan doesn't have is left to the PHP pass
			if scanCMSClaims(dir, map[string]bool{}) {
				t.Error("claimed with no CMS allowed")
			}
		})
	}
}

func TestScanListedFilesGone(t *testing.T) {
	root := t.TempDir()
	writeScanFiles(t, root, "php/index.php", "phpnoindex/api.php", "nophp/readme.txt", "static/index.html", "statichtm/index.htm", "staticgone/about.html")
	cases := []struct {
		dir, typ string
		want     bool
	}{
		{"php", "PHP", false},
		{"phpnoindex", "PHP", false},
		{"nophp", "PHP", true},
		{"missing", "PHP", true},
		{"static", "static", false},
		{"statichtm", "static", false},
		{"staticgone", "static", true},
		{"missing", "static", true},
	}
	for _, tc := range cases {
		if got := scanListedFilesGone(filepath.Join(root, tc.dir), tc.typ); got != tc.want {
			t.Errorf("%s (%s) gone = %v, want %v", tc.dir, tc.typ, got, tc.want)
		}
	}
	// a file where the folder should be isn't "missing", so the row stays
	if scanListedFilesGone(filepath.Join(root, "php", "index.php"), "PHP") {
		t.Error("a non-folder read error counted as gone")
	}
}
