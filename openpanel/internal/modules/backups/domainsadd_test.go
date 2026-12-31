package backups

import (
	"slices"
	"testing"
)

// without the flag domains-add makes every file in the docroot group writable, https://github.com/stefanpejcic/OpenPanel/issues/1372
func TestDomainsAddKeepsPermissions(t *testing.T) {
	want := []string{"domains-add", "example.com", "alice", "--docroot", "/var/www/html/example.com", "--keep-permissions"}
	if got := domainsAddArgs("example.com", "alice", "/var/www/html/example.com", ""); !slices.Equal(got, want) {
		t.Errorf("got %v", got)
	}
	if got := domainsAddArgs("example.com", "alice", "/var/www/html/example.com", "8.5"); !slices.Equal(got, append(want, "--php_version", "8.5")) {
		t.Errorf("got %v", got)
	}
}
