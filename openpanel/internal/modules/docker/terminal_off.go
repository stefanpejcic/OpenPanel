package docker

import (
	"log"
	"net/http"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

var terminalOffPage = web.MustLoadPage(
	"base.html",
	"partials/_header.html",
	"partials/_footer.html",
	"partials/_service.html",
	"partials/_search.html",
	"partials/_impersonate.html",
	"partials/_service_js.html",
	"partials/punnycode.html",
	"partials/theme_switcher.html",
	"docker/terminal_off.html",
)

// TerminalOffPageData is terminal_off.html's template context.
type TerminalOffPageData struct {
	web.LayoutData
	Reason string
}

// terminalOffReason is the text in the flag file, the admin can write there why the terminal is off
func terminalOffReason(raw []byte) string {
	reason := []rune(strings.Join(strings.Fields(strings.ToValidUTF8(string(raw), "")), " "))
	if len(reason) > 300 {
		reason = append(reason[:300], '…')
	}
	return string(reason)
}

func renderTerminalOffPage(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	layout, _, err := web.BuildLayoutData(a, w, r, "Terminal")
	if err != nil {
		http.Error(w, "Web Terminal access is disabled.", http.StatusForbidden)
		return
	}
	raw, _ := tenantfs.ReadFile(disableTerminalFlagFile)
	data := TerminalOffPageData{LayoutData: layout, Reason: terminalOffReason(raw)}
	if err := terminalOffPage.Render(w, http.StatusForbidden, data); err != nil {
		log.Printf("DOCKER - terminal off template render error: %v", err)
	}
}
