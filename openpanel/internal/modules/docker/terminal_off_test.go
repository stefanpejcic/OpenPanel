package docker

import (
	"net/http/httptest"
	"strings"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
)

func TestTerminalOffPage(t *testing.T) {
	mgr := i18n.NewManager(t.TempDir(), nil)
	for raw, want := range map[string]string{
		"":                                   "Your hosting provider turned it off",
		"  Off for\n maintenance <b>now</b>": "Off for maintenance &lt;b&gt;now&lt;/b&gt;",
	} {
		w := httptest.NewRecorder()
		data := TerminalOffPageData{LayoutData: baseLayout(mgr, "/containers/terminal"), Reason: terminalOffReason([]byte(raw))}
		if err := terminalOffPage.Render(w, 403, data); err != nil {
			t.Fatal(err)
		}
		if body := w.Body.String(); w.Code != 403 || !strings.Contains(body, want) || !strings.Contains(body, "The terminal is turned off on this server") {
			t.Errorf("%q: code %d or text missing", raw, w.Code)
		}
	}
	if got := terminalOffReason([]byte(strings.Repeat("š", 400))); len([]rune(got)) != 301 {
		t.Errorf("long reason kept %d characters", len([]rune(got)))
	}
}
