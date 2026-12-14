package web

import (
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"

	"github.com/gorilla/sessions"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
)

func TestTrKeepsEnglishForAgents(t *testing.T) {
	dir := t.TempDir()
	po := filepath.Join(dir, "sr", "LC_MESSAGES", "messages.po")
	if err := os.MkdirAll(filepath.Dir(po), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(po, []byte("msgid \"\"\nmsgstr \"\"\n\"Content-Type: text/plain; charset=UTF-8\\n\"\n\nmsgid \"Domain not found.\"\nmsgstr \"Domen nije pronađen.\"\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	a := &appctx.App{I18n: i18n.NewManager(dir, nil), Sessions: sessions.NewCookieStore([]byte("0123456789abcdef0123456789abcdef"))}

	// put the locale in the session so the test doesn't need the redis backed locale list
	seed := httptest.NewRequest("GET", "/", nil)
	sess, _ := a.Sessions.Get(seed, session.CookieName)
	sess.Values["locale"] = "sr"
	rec := httptest.NewRecorder()
	if err := sess.Save(seed, rec); err != nil {
		t.Fatal(err)
	}
	r := httptest.NewRequest("GET", "/", nil)
	for _, c := range rec.Result().Cookies() {
		r.AddCookie(c)
	}
	if got := Tr(a, r, "Domain not found."); got != "Domen nije pronađen." {
		t.Fatalf("browser request: got %q", got)
	}
	if got := Tr(a, auth.WithAIAssistant(r, 0), "Domain not found."); got != "Domain not found." {
		t.Fatalf("AI request should stay English: got %q", got)
	}
}
