package phpsnuffleupagus

import (
	"os"
	"reflect"
	"strings"
	"testing"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
)

// lines as php-fpm 8.5 wrote them to podman logs on the test server
const sampleLogs = `2026-12-15T14:45:44Z NOTICE: PHP message: PHP Warning:  [snuffleupagus][127.0.0.1][disabled_function][simulation] Aborted execution on call of the function 'shell_exec', because of the the rule 'Shell command from a file in an upload folder' in /var/www/html/example.com/wp-content/uploads/2026/12/s.php on line 1
2026-12-15T14:45:44Z NOTICE: PHP message: PHP Warning:  [snuffleupagus][127.0.0.1][eval][simulation] A call to 'system' was tried in eval. logging it. in /var/www/html/example.com/e.php(1) : eval()'d code on line 1
2026-12-15T14:45:44Z NOTICE: PHP message: PHP Fatal error:  Uncaught Error: Undefined constant "X" in /var/www/html/example.com/e.php:1
2026-12-15T14:46:10Z NOTICE: PHP message: PHP Fatal error:  [snuffleupagus][127.0.0.1][disabled_function][drop] Aborted execution on call of the function 'putenv', because its argument '$assignment' content (LD_PRELOAD%3D%2Fx) matched the rule 'putenv() of LD_ or GCONV_ variables (disable_functions bypass)' in /var/www/html/shop.example.com/x.php on line 7
2026-12-15T14:46:11Z NOTICE: PHP message: PHP Warning:  [snuffleupagus][0.0.0.0][config][log] Invalid configuration; all Snuffleupagus protections are disabled in Unknown on line 0
`

func TestParseHits(t *testing.T) {
	hits := parseHits("8.5", sampleLogs)
	if len(hits) != 3 {
		t.Fatalf("want 3 hits, got %d: %+v", len(hits), hits)
	}
	h := hits[0]
	if h.Action != "logged" || h.Function != "shell_exec" || h.Rule != "Shell command from a file in an upload folder" ||
		h.File != "/var/www/html/example.com/wp-content/uploads/2026/12/s.php" || h.Line != 1 || !h.Allowable || h.Time.IsZero() {
		t.Errorf("upload hit parsed wrong: %+v", h)
	}
	e := hits[1]
	if e.Feature != "eval" || e.Function != "system" || e.Rule != EvalRule || !e.InEval || e.File != "/var/www/html/example.com/e.php" || e.Allowable {
		t.Errorf("eval hit parsed wrong: %+v", e)
	}
	p := hits[2]
	if p.Action != "blocked" || p.Function != "putenv" || p.Line != 7 || !strings.HasPrefix(p.Rule, "putenv()") {
		t.Errorf("blocked hit parsed wrong: %+v", p)
	}
}

func TestWithDomains(t *testing.T) {
	hits := parseHits("8.5", sampleLogs)
	withDomains(hits, []appctx.Domain{
		{DomainURL: "example.com", Docroot: "/var/www/html/example.com"},
		{DomainURL: "shop.example.com", Docroot: "/var/www/html/shop.example.com/"},
	})
	if hits[0].Domain != "example.com" || hits[2].Domain != "shop.example.com" {
		t.Errorf("domains: %q %q", hits[0].Domain, hits[2].Domain)
	}
}

func TestMountsRoundTrip(t *testing.T) {
	vols := []any{"./sockets/php:/run/php", "html_data:/var/www/html/"}

	on := withMounts(vols, "8.4", ModeLog)
	if enabled, mode := modeFromVolumes(on); !enabled || mode != ModeLog {
		t.Fatalf("after enabling: %v %q", enabled, mode)
	}
	block := withMounts(on, "8.4", ModeBlock)
	if len(block) != len(on) {
		t.Errorf("switching mode should replace the mounts, not add more: %d vs %d", len(block), len(on))
	}
	if _, mode := modeFromVolumes(block); mode != ModeBlock {
		t.Errorf("mode after switch: %q", mode)
	}
	off := withMounts(block, "8.4", "")
	if !reflect.DeepEqual(off, vols) {
		t.Errorf("turning off should leave the other mounts as they were: %v", off)
	}
	if enabled, _ := modeFromVolumes(off); enabled {
		t.Error("still enabled after turning off")
	}
}

func TestRulesErrorMessage(t *testing.T) {
	out := "\nFatal error: [snuffleupagus][0.0.0.0][config][log] Unexpected keyword 'nonsense' in /etc/snuffleupagus/.check.rules:1 in /etc/snuffleupagus/.check.rules on line 1\n\nFatal error: [snuffleupagus][0.0.0.0][config][log] Invalid configuration file in /etc/snuffleupagus/.check.rules on line 1\nCould not startup.\n"
	if got := rulesErrorMessage(out); got != "Unexpected keyword 'nonsense' in line 1" {
		t.Errorf("got %q", got)
	}
}

func TestAllowRule(t *testing.T) {
	r, err := AllowRule("shell_exec", "/var/www/html/example.com/wp-content/uploads/s.php")
	if err != nil || r != `sp.disable_function.function("shell_exec").filename("/var/www/html/example.com/wp-content/uploads/s.php").allow();` {
		t.Errorf("got %q %v", r, err)
	}
	for _, bad := range [][2]string{
		{"system", "/etc/passwd"},
		{"system", `/var/www/html/a").drop();sp.x("`},
		{"sys tem", "/var/www/html/a.php"},
	} {
		if _, err := AllowRule(bad[0], bad[1]); err == nil {
			t.Errorf("accepted %q %q", bad[0], bad[1])
		}
	}
}

func TestDedupe(t *testing.T) {
	live := parseHits("8.5", sampleLogs)
	saved := parseHits("8.5", sampleLogs)
	if got := dedupe(append(live, saved...)); len(got) != len(live) {
		t.Errorf("saved and live copies of the same hits should merge: %d, want %d", len(got), len(live))
	}
}

func TestOurRules(t *testing.T) {
	dir := t.TempDir()
	old := sharedDir
	sharedDir = dir
	t.Cleanup(func() { sharedDir = old })
	os.MkdirAll(dir+"/rules.d", 0o755)
	os.WriteFile(dir+"/rules.d/README.rules", []byte("# sp.disable_function.function(\"x\").drop();\n"), 0o644)
	os.WriteFile(dir+"/rules.d/50-server.rules", []byte("sp.disable_function.function(\"curl_init\").allow();\nsp.disable_function.function(\"phpinfo\").drop().alias(\"No phpinfo\");\n"), 0o644)
	os.WriteFile(dir+"/enforce.rules", []byte("sp.log_media(\"php\");\nsp.disable_function.function(\"curl_init\").param(\"url\").value_r(\"^file://\").drop().alias(\"file://\");\nsp.disable_function.function(\"curl_setopt\").param(\"value\").value_r(\"^file://\").drop().alias(\"file://\");\nsp.eval_blacklist.list(\"system\");\n"), 0o644)

	rules := OurRules()
	if len(rules) != 3 {
		t.Fatalf("got %d rows: %+v", len(rules), rules)
	}
	if rules[0].Name != "No phpinfo" || !rules[0].Server {
		t.Errorf("admin drop should come first, marked: %+v", rules[0])
	}
	if rules[1].Name != "file://" || strings.Count(rules[1].Raw, "\n") != 1 || rules[1].Server {
		t.Errorf("same alias should merge into one row: %+v", rules[1])
	}
	if rules[2].Name != EvalRule {
		t.Errorf("eval row: %+v", rules[2])
	}
}

func TestRuleFunctions(t *testing.T) {
	text := `# sp.disable_function.function("commented").drop();
sp.disable_function.function("system").filename_r("/uploads/").drop();
sp.disable_function.function("system").param("command").value("x").drop();
sp.disable_function.function("PDO::query").drop(); sp.disable_function.function("main>base64_decode").drop();
sp.disable_function.function("include").filename_r("/uploads/").drop();
sp.eval_blacklist.list("system,exec");`
	names, regex := ruleFunctions(text)
	if regex || strings.Join(names, ",") != "system,PDO::query,base64_decode" {
		t.Fatalf("got %v %v", names, regex)
	}
	if _, regex := ruleFunctions(`sp.disable_function.function_r("^(a|b)$").drop();`); !regex {
		t.Fatal("function_r not found")
	}
}
