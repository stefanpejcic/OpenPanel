package emails

import (
	"context"
	"database/sql"
	"os"
	"path/filepath"
	"testing"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
)

// a list read while the new one is still being fetched must not keep a deleted alias in the cache
func TestAliasListReadDuringInvalidate(t *testing.T) {
	v9Once.Do(func() { sql.Register("v9fake", v9Driver{}) })
	db, _ := sql.Open("v9fake", "x")
	a := &appctx.App{Cache: cache.New(v9StartRedis(t)), DB: db}
	ctx := context.Background()
	old := aliasesUsersDir
	aliasesUsersDir = t.TempDir() + "/"
	t.Cleanup(func() { aliasesUsersDir = old })
	os.MkdirAll(aliasesUsersDir+"u", 0o755)
	os.WriteFile(aliasesCacheFile("u"), []byte("* gone@mine.test a@example.org\n"), 0o644)

	// opencli says it's running, then waits for the reader before it answers with an empty list
	bin, sync := t.TempDir(), t.TempDir()
	script := "#!/bin/sh\ntouch " + sync + "/started\ni=0; while [ ! -e " + sync + "/read ] && [ $i -lt 100 ]; do sleep 0.05; i=$((i+1)); done\n"
	os.WriteFile(filepath.Join(bin, "opencli"), []byte(script), 0o755)
	t.Setenv("PATH", bin+":"+os.Getenv("PATH"))

	mine := map[string]bool{"mine.test": true}
	done := make(chan struct{})
	go func() { InvalidateAliasCache(ctx, a, 1, "u"); close(done) }()
	for i := 0; i < 100; i++ {
		if _, err := os.Stat(sync + "/started"); err == nil {
			break
		}
		time.Sleep(20 * time.Millisecond)
	}
	if got := GetAliasList(ctx, a, 1, "u", mine); len(got) != 1 {
		t.Fatalf("the read in between should still see the old list, got %v", got)
	}
	os.WriteFile(sync+"/read", nil, 0o644)
	<-done
	if got := GetAliasList(ctx, a, 1, "u", mine); len(got) != 0 {
		t.Errorf("deleted alias is still listed: %v", got)
	}
}
