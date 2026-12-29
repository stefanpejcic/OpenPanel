package phpbb

import (
	"strings"
	"testing"
)

func TestCloneAddressQueries(t *testing.T) {
	for site, want := range map[string][]string{
		"example.com":          {"'example.com' WHERE config_name = 'server_name'", "'/' WHERE config_name = 'script_path'", "'https://'", "'443'", "'example.com' WHERE config_name = 'cookie_domain'", "'1' WHERE config_name = 'cookie_secure'", "'phpbb3_ab1'"},
		"example.com/forum":    {"'example.com' WHERE config_name = 'server_name'", "'/forum' WHERE config_name = 'script_path'", "'example.com' WHERE config_name = 'cookie_domain'"},
		"www.example.com/a/b/": {"'www.example.com' WHERE config_name = 'server_name'", "'/a/b' WHERE config_name = 'script_path'", "'.example.com' WHERE config_name = 'cookie_domain'"},
		"abc.onion":            {"'http://'", "'80'", "'0' WHERE config_name = 'cookie_secure'"},
	} {
		got := strings.Join(cloneAddressQueries("bb_", site, "ab1"), "\n")
		for _, w := range want {
			if !strings.Contains(got, "UPDATE `bb_config` SET config_value = ") || !strings.Contains(got, w) {
				t.Errorf("%s: no %s in\n%s", site, w, got)
			}
		}
	}
}

func TestInstallerConfigAddress(t *testing.T) {
	for site, want := range map[string]string{
		"example.com/forum": "cookie_secure: true\n        server_protocol: 'https://'\n        force_server_vars: true\n        server_name: 'example.com'\n        server_port: 443\n        script_path: '/forum'\n",
		"abc.onion":         "cookie_secure: false\n        server_protocol: 'http://'\n        force_server_vars: true\n        server_name: 'abc.onion'\n        server_port: 80\n        script_path: '/'\n",
	} {
		if got := phpbbInstallerConfig(phpbbInstallParams{site: site}); !strings.Contains(got, want) {
			t.Errorf("%s:\n%s", site, got)
		}
	}
}

func TestTablePrefix(t *testing.T) {
	for in, want := range map[string]string{
		"$table_prefix = 'bb_';": "bb_", "$table_prefix = \"x1_\" ;": "x1_", "$table_prefix = '';": "",
		// anything else could end the name in the query
		"$table_prefix = 'a`; DROP';": "phpbb_", "": "phpbb_",
	} {
		if got := tablePrefix(in); got != want {
			t.Errorf("%s: %q, want %q", in, got, want)
		}
	}
}
