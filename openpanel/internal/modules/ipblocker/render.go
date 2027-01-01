package ipblocker

import (
	"log"
	"net/http"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

var ipBlockerPage = web.LoadPage("system/ip_blocker.html")

// IPBlockerPageData is system/ip_blocker.html's template context.
type IPBlockerPageData struct {
	web.LayoutData
	IPs    []string
	YourIP string
}

func renderIPBlockerPage(a *appctx.App, w http.ResponseWriter, r *http.Request, ips []string) {
	layout, _, err := web.BuildLayoutData(a, w, r, "IP blocker")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	data := IPBlockerPageData{LayoutData: layout, IPs: ips, YourIP: reqip.ClientIP(r)}
	if err := ipBlockerPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("IPBLOCKER - template render error: %v", err)
	}
}
