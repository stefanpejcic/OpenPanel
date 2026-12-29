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

// aliasRefresh sets up a user with one alias in its list and an opencli that runs script, $D is a dir for its marker files
func aliasRefresh(t *testing.T, script string) (*appctx.App, string) {
	t.Helper()
	v9Once.Do(func() { sql.Register("v9fake", v9Driver{}) })
	db, _ := sql.Open("v9fake", "x")
	old := aliasesUsersDir
	aliasesUsersDir = t.TempDir() + "/"
	t.Cleanup(func() { aliasesUsersDir = old })
	os.MkdirAll(aliasesUsersDir+"u", 0o755)
	os.WriteFile(aliasesCacheFile("u"), []byte("* gone@mine.test a@example.org\n"), 0o644)
	bin, dir := t.TempDir(), t.TempDir()
	os.WriteFile(filepath.Join(bin, "opencli"), []byte("#!/bin/sh\nD="+dir+"\n"+script), 0o755)
	t.Setenv("PATH", bin+":"+os.Getenv("PATH"))
	return &appctx.App{Cache: cache.New(v9StartRedis(t)), DB: db}, dir
}

func waitFor(t *testing.T, path string) {
	t.Helper()
	for range 200 {
		if _, err := os.Stat(path); err == nil {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatalf("%s didn't show up", path)
}

// a list read while the new one is still being fetched must not keep a deleted alias in the cache
func TestAliasListReadDuringRefresh(t *testing.T) {
	a, dir := aliasRefresh(t, "touch $D/started; sleep 0.3\n")
	ctx, mine := context.Background(), map[string]bool{"mine.test": true}
	done := make(chan struct{})
	go func() { InvalidateAliasCache(ctx, a, 1, "u"); close(done) }()
	waitFor(t, dir+"/started")
	GetAliasList(ctx, a, 1, "u", mine)
	<-done
	if got := GetAliasList(ctx, a, 1, "u", mine); len(got) != 0 {
		t.Errorf("deleted alias is still listed: %v", got)
	}
}

// two refreshes at once: the first one read the list before the delete and is slower, it must not put the alias back
func TestAliasListTwoRefreshes(t *testing.T) {
	a, dir := aliasRefresh(t, `if mkdir $D/first 2>/dev/null; then
  i=0; while [ ! -e $D/second ] && [ $i -lt 10 ]; do sleep 0.05; i=$((i+1)); done
  sleep 0.2; echo "* gone@mine.test a@example.org"
else
  touch $D/second
fi
`)
	ctx, mine := context.Background(), map[string]bool{"mine.test": true}
	done := make(chan struct{})
	go func() { InvalidateAliasCache(ctx, a, 1, "u"); close(done) }()
	waitFor(t, dir+"/first")
	InvalidateAliasCache(ctx, a, 1, "u")
	<-done
	if got := GetAliasList(ctx, a, 1, "u", mine); len(got) != 0 {
		t.Errorf("the older refresh put the alias back: %v", got)
	}
}

// the browser leaving the page must not leave the old list cached
func TestAliasListRefreshCanceled(t *testing.T) {
	a, _ := aliasRefresh(t, "exit 0\n")
	mine := map[string]bool{"mine.test": true}
	if got := GetAliasList(context.Background(), a, 1, "u", mine); len(got) != 1 {
		t.Fatalf("got %v", got)
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	InvalidateAliasCache(ctx, a, 1, "u")
	if got := GetAliasList(context.Background(), a, 1, "u", mine); len(got) != 0 {
		t.Errorf("canceled refresh kept the old list: %v", got)
	}
}

// a failed list read is tried again right away
func TestAliasListRetry(t *testing.T) {
	a, _ := aliasRefresh(t, "mkdir $D/once 2>/dev/null && exit 1\nexit 0\n")
	ctx, mine := context.Background(), map[string]bool{"mine.test": true}
	InvalidateAliasCache(ctx, a, 1, "u")
	if got := GetAliasList(ctx, a, 1, "u", mine); len(got) != 0 {
		t.Errorf("a failed read kept the old list: %v", got)
	}
}

// while the mail server doesn't answer the old list is shown but not cached, the next read after it's back has the new one
func TestAliasListMailServerAway(t *testing.T) {
	old := mailListRetry
	mailListRetry = time.Millisecond
	t.Cleanup(func() { mailListRetry = old })
	a, dir := aliasRefresh(t, "[ -e $D/up ]\n")
	ctx, mine := context.Background(), map[string]bool{"mine.test": true}
	InvalidateAliasCache(ctx, a, 1, "u")
	if got := GetAliasList(ctx, a, 1, "u", mine); len(got) != 1 {
		t.Fatalf("got %v", got)
	}
	os.WriteFile(dir+"/up", nil, 0o644)
	if got := GetAliasList(ctx, a, 1, "u", mine); len(got) != 0 {
		t.Errorf("still the old list: %v", got)
	}
}
