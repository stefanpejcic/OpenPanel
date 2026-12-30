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

func fakeSID(user, sid string, exp time.Time) string {
	b, _ := json.Marshal(map[string]any{"u": user, "c": user + "_ctx", "k": "full", "exp": exp.Unix(), "id": 1, "sid": sid})
	return "g1." + base64.RawURLEncoding.EncodeToString(b) + ".c2ln"
}

func TestLoginsOfOneAccount(t *testing.T) {
	Socket = ""
	ctx := context.Background()
	long, short := fakeSID("eva", "a", time.Now().Add(9*time.Hour)), fakeSID("eva", "b", time.Now().Add(time.Hour))
	Use(ctx, long)
	Use(ctx, short)
	if For("eva") != long || len(AllForContext("eva_ctx")) != 2 {
		t.Fatal("both logins are kept, the longer one is used")
	}
	// logged out: the other login goes first, what still runs keeps its grant
	Revoke(ctx, long, true)
	if For("eva") != short || len(AllForContext("eva_ctx")) != 2 {
		t.Fatal("logout")
	}
	Revoke(ctx, long, false)
	if l := AllForContext("eva_ctx"); len(l) != 1 || l[0] != short {
		t.Fatal("ended login still sent")
	}
	mcp.m["h"] = short
	Drop(short)
	if For("eva") != "" || mcp.m["h"] != "" {
		t.Fatal("refused grant kept")
	}
}

func TestKeepIsForItsOwnAccount(t *testing.T) {
	b, _ := json.Marshal(Claims{User: "keepana", Ctx: "keepana1", Kind: "full", Exp: time.Now().Add(time.Hour).Unix(), SID: "keep"})
	g := "g1." + base64.RawURLEncoding.EncodeToString(b) + ".x"
	Keep(g)
	defer Drop(g)
	if l := AllForContext("keepana1"); len(l) != 1 || l[0] != g {
		t.Fatalf("got %v", l)
	}
	if l := AllForContext("keepbob"); len(l) != 0 {
		t.Fatalf("another account got %v", l)
	}
	Keep("junk")
}
