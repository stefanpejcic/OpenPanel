package wordpress

import (
	"strings"
	"testing"
)

func TestWithSalts(t *testing.T) {
	config := "<?php\n/**#@+\n * Authentication unique keys and salts, don't share them.\n */\ndefine( 'AUTH_KEY', 'put your unique phrase here' );\n/**#@-*/\n$table_prefix = 'wp_';\n"
	salts := "define( 'AUTH_KEY', 'a$0b$1c${2}d*/e$$f?>g' );"
	want := "<?php\n/**#@+*/\n" + salts + "\n/**#@-*/\n$table_prefix = 'wp_';\n"
	if got := withSalts(config, salts); got != want {
		t.Errorf("got:\n%s\nwant:\n%s", got, want)
	}
}

func TestGeneratedSaltsStayInQuotes(t *testing.T) {
	if strings.ContainsAny(saltsAlphabet, `'\\`) {
		t.Error("a quote or a backslash in a key breaks wp-config.php")
	}
	lines := strings.Split(generateSaltsLocally(), "\n")
	if len(lines) != 8 {
		t.Fatalf("got %d keys, want 8", len(lines))
	}
	for _, l := range lines {
		if parts := strings.Split(l, "'"); len(parts) != 5 || len(parts[3]) != 64 {
			t.Errorf("bad key line: %s", l)
		}
	}
}
