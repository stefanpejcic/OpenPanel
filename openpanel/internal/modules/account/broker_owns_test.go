package account

import (
	"context"
	"encoding/binary"
	"encoding/json"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"path/filepath"
	"strings"
	"sync"
	"testing"

	"github.com/gorilla/sessions"

	"gist.github.com/stefanpejcic/openpanel/internal/core/config"
	"gist.github.com/stefanpejcic/openpanel/internal/core/grants"
	"gist.github.com/stefanpejcic/openpanel/internal/core/mcptokens"
)

// fakeBroker answers with reply and keeps what it was asked, the panel's database user is then the limited one
func fakeBroker(t *testing.T, reply func(grants.Request) grants.Reply) func() []grants.Request {
	sock := filepath.Join(t.TempDir(), "b.sock")
	ln, err := net.Listen("unix", sock)
	if err != nil {
		t.Fatal(err)
	}
	var mu sync.Mutex
	var got []grants.Request
	go func() {
		for {
			c, err := ln.Accept()
			if err != nil {
				return
			}
			go func() {
				defer c.Close()
				hdr := make([]byte, 5)
				if _, err := io.ReadFull(c, hdr); err != nil {
					return
				}
				b := make([]byte, binary.BigEndian.Uint32(hdr[1:]))
				io.ReadFull(c, b)
				var r grants.Request
				json.Unmarshal(b, &r)
				mu.Lock()
				got = append(got, r)
				mu.Unlock()
				out, _ := json.Marshal(reply(r))
				binary.BigEndian.PutUint32(hdr[1:], uint32(len(out)))
				c.Write(append(hdr, out...))
			}()
		}
	}()
	oldSock := grants.Socket
	grants.Socket, grants.Owns = sock, true
	t.Cleanup(func() { ln.Close(); grants.Socket, grants.Owns = oldSock, false })
	return func() []grants.Request { mu.Lock(); defer mu.Unlock(); return got }
}

func TestLoginChangesGoThroughTheBroker(t *testing.T) {
	a, store := newFakeApp(t, nil, map[int]*fakeUser{2: {username: "victim", email: "v@example.com"}})
	store.scoped = true
	refuse := false
	asked := fakeBroker(t, func(r grants.Request) grants.Reply {
		if refuse || r.Grant != "the-grant" {
			return grants.Reply{Err: "invalid"}
		}
		return grants.Reply{ID: 2, User: "victim", Secret: "NEWKEY"}
	})
	ctx := grants.With(context.Background(), "the-grant")
	sess := &sessions.Session{Values: map[interface{}]interface{}{}}
	const pw = "Tq8!vLm#Zr4@Wx9$Pb2^"

	if r := updatePasswordByID(ctx, a, sess, 2, pw); r != "" {
		t.Fatal(r)
	}
	if err := updateEmailByID(ctx, a, 2, "new@example.com"); err != nil {
		t.Fatal(err)
	}
	if k, err := startTwofa(ctx, a, 2); err != nil || k != "NEWKEY" {
		t.Fatal(k, err)
	}
	if ok, err := confirmTwofa(ctx, a, 2, "NEWKEY", "123456"); !ok || err != nil {
		t.Fatal(ok, err)
	}
	if err := stopTwofa(ctx, a, 2); err != nil {
		t.Fatal(err)
	}
	raw, err := mcptokens.CreateTokenForUser(ctx, a.DB, 2, "ci", mcptokens.Scope{Mode: mcptokens.ModeModify, Features: []string{"dns"}}, 7)
	if err != nil {
		t.Fatal(err)
	}
	var ops []string
	for _, r := range asked() {
		ops = append(ops, r.Op)
		if b, _ := json.Marshal(r); strings.Contains(string(b), raw) {
			t.Error("the raw token was sent")
		}
	}
	if s := strings.Join(ops, " "); s != "set-password set-email 2fa-setup 2fa-confirm 2fa-off mcp-add" {
		t.Fatal(s)
	}
	for _, q := range store.execs {
		if strings.Contains(q, "UPDATE users") || strings.HasPrefix(q, "INSERT") {
			t.Errorf("written by the panel: %s", q)
		}
	}

	// a refusal is a failure for the user, not a silent success
	refuse = true
	if r := updatePasswordByID(ctx, a, sess, 2, pw); r != errPasswordSave {
		t.Fatalf("%q", r)
	}
	if ok, _ := confirmTwofa(ctx, a, 2, "NEWKEY", "123456"); ok {
		t.Fatal("refused code turned 2FA on")
	}
	if updateEmailByID(ctx, a, 2, "x@example.com") == nil || stopTwofa(ctx, a, 2) == nil {
		t.Fatal("refusal not reported")
	}
}

func TestResetThroughTheBroker(t *testing.T) {
	cfg := config.Config{"mail_server": "127.0.0.1", "mail_port": "1", "mail_default_sender": "p@example.com"}
	a, store := newFakeApp(t, cfg, map[int]*fakeUser{2: {username: "victim", email: "victim@example.com"}})
	asked := fakeBroker(t, func(r grants.Request) grants.Reply {
		if r.Op != "reset-request" && r.Secret != "good" {
			return grants.Reply{Err: "invalid"}
		}
		return grants.Reply{ID: 2, User: "victim"}
	})
	mux := http.NewServeMux()
	RegisterPasswordReset(mux, a)
	postReset(mux, "198.51.100.7", "victim@example.com")
	if g := asked(); len(g) != 1 || g[0].Op != "reset-request" || g[0].Email != "victim@example.com" || g[0].Texts["Reset password"] == "" {
		t.Fatalf("%+v", g)
	}
	post := func(tok string) *httptest.ResponseRecorder {
		f := url.Values{"password": {"Tq8!vLm#Zr4@Wx9$Pb2^"}, "confirm_password": {"Tq8!vLm#Zr4@Wx9$Pb2^"}}
		req := httptest.NewRequest("POST", "/reset_password/"+tok, strings.NewReader(f.Encode()))
		req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, req)
		return rec
	}
	// a link this panel could have signed itself is worth nothing now
	if rec := post(signResetToken(a.SecretKey, 2)); rec.Code == http.StatusFound {
		t.Fatal("the panel's own token was taken")
	}
	if rec := post("good"); rec.Code != http.StatusFound || rec.Header().Get("Location") != "/login" {
		t.Fatalf("%d %s", rec.Code, rec.Header().Get("Location"))
	}
	for _, q := range store.execs {
		if strings.Contains(q, "UPDATE users") {
			t.Errorf("written by the panel: %s", q)
		}
	}
}

func TestLoginNeedsTheBrokerWhenItOwnsLogins(t *testing.T) {
	a, _ := newFakeApp(t, nil, map[int]*fakeUser{2: {username: "victim"}})
	grants.Owns = true
	t.Cleanup(func() { grants.Owns = false })
	if _, msg := verifyPassword(a, context.Background(), "victim", "x", a.I18n.Translator("en")); msg == "" {
		t.Fatal("logged in without the broker")
	}
}
