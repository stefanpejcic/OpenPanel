package wordpress

import "testing"

func TestForceSSLAdminRE(t *testing.T) {
	for in, want := range map[string]string{
		"define('FORCE_SSL_ADMIN', true);":      "define('FORCE_SSL_ADMIN', false);",
		"define( \"FORCE_SSL_ADMIN\" , TRUE );": "define( \"FORCE_SSL_ADMIN\" , false );",
		"define('FORCE_SSL_ADMIN', false);":     "define('FORCE_SSL_ADMIN', false);",
		"define('FORCE_SSL_LOGIN', true);":      "define('FORCE_SSL_LOGIN', true);",
		"if (FORCE_SSL_ADMIN) { echo 'true'; }": "if (FORCE_SSL_ADMIN) { echo 'true'; }",
	} {
		if got := forceSSLAdminRE.ReplaceAllString(in, "${1}false${2}"); got != want {
			t.Errorf("%q: %q", in, got)
		}
	}
}
