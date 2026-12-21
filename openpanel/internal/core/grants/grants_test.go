package grants

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"testing"
	"time"
)

func fake(user, ctx, kind string, exp time.Time) string {
	b, _ := json.Marshal(map[string]any{"u": user, "c": ctx, "k": kind, "exp": exp.Unix(), "id": 1})
	return "g1." + base64.RawURLEncoding.EncodeToString(b) + ".c2ln"
}

func TestReadLiveStore(t *testing.T) {
	Socket = ""
	g := fake("ana", "ana_ctx", "full", time.Now().Add(time.Hour))
	if !Live(g, "ana") || Live(g, "bob") || Live(fake("ana", "", "half", time.Now().Add(time.Hour)), "ana") || Live(fake("ana", "", "full", time.Now().Add(-time.Second)), "ana") {
		t.Fatal("Live")
	}
	if _, ok := Read("g1.x"); ok {
		t.Fatal("Read of a broken grant")
	}
	Use(context.Background(), g)
	if For("ana") != g || ForContext("ana_ctx") != g || ForContext("nobody") != "" {
		t.Fatal("store")
	}
	if len(All()) != 1 {
		t.Fatal("All")
	}
	// an older grant doesn't replace a newer one
	Use(context.Background(), fake("ana", "ana_ctx", "full", time.Now().Add(time.Minute)))
	if For("ana") != g {
		t.Fatal("older grant replaced the newer one")
	}
	if _, err := Call(context.Background(), Request{Op: "register"}); err != ErrUnavailable {
		t.Fatal("no broker must be ErrUnavailable")
	}
}
