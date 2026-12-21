package account

import (
	"context"
	"net/http"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/auth"
)

// turning 2FA off logs the account out everywhere else, a login made under 2FA shouldn't outlive it
func TestTwofaOffEndsOtherSessions(t *testing.T) {
	ctxDir := featureContext(t, "mcp", "api", "twofa")
	a, store := newFakeApp(t, nil, map[int]*fakeUser{
		8: {username: "enrolled", context: ctxDir, twofa: true},
		9: {username: "plain", context: ctxDir},
	})
	a.SetEnabledModulesForTest("twofa", "mcp", "api")
	enrolledToken := "op_mcp_enrolled000000000000000000000000000000000"
	store.addToken(8, enrolledToken, false)
	store.addToken(9, rwToken, false)

	ctx := context.Background()
	for _, k := range []string{"session:8:laptop", "session:8:phone", "session:9:laptop"} {
		a.Cache.Raw().HSet(ctx, k, "user_id", "x")
	}

	mux := http.NewServeMux()
	RegisterTwofaAPI(mux, a)
	h := auth.LoadUser(a)(mux)

	// 2FA was never on for this account, so nothing changed and its sessions stay
	if rec := bearer(h, "DELETE", "/api/account/2fa", rwToken, ""); rec.Code != http.StatusOK {
		t.Fatalf("disable without 2FA: got %d %s", rec.Code, rec.Body)
	}
	if n, _ := a.Cache.Raw().Exists(ctx, "session:9:laptop").Result(); n != 1 {
		t.Fatalf("a no-op disable ended the account's sessions")
	}

	if rec := bearer(h, "DELETE", "/api/account/2fa", enrolledToken, ""); rec.Code != http.StatusOK {
		t.Fatalf("disable: got %d %s", rec.Code, rec.Body)
	}
	for k, want := range map[string]bool{"session:8:laptop": false, "session:8:phone": false, "session:9:laptop": true} {
		n, _ := a.Cache.Raw().Exists(ctx, k).Result()
		if (n == 1) != want {
			t.Fatalf("%s exists=%v, want %v", k, n == 1, want)
		}
	}
}
