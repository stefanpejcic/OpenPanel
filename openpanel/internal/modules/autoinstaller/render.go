package autoinstaller

import (
	"log"
	"net/http"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/aiassistant"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/dockertemplates"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

var autoinstallerPage = web.LoadPage("manager/autoinstaller.html", "manager/_app_icons.html", "manager/_autoinstaller_ai.html")

// AutoinstallerPageData is manager/autoinstaller.html's template context.
type AutoinstallerPageData struct {
	web.LayoutData
	Domains []appctx.Domain
	Counts  map[string]int

	// UpsellAllowed/UpsellPlanName/UpsellURL are for apps the plan doesn't have, the ones in UpsellAllowed get an upgrade link
	UpsellAllowed  map[string]bool
	UpsellPlanName string
	UpsellURL      string

	DockerTemplates []dockertemplates.Template

	Apps         []app
	Featured     []app // big cards on top
	Categories   []categoryCount
	Total        int
	LockedCount  int
	UpsellApps   string
	DisabledApps string

	AskAI bool // the panel's own assistant is set up and may make changes
}

func renderAutoinstallerPage(a *appctx.App, w http.ResponseWriter, r *http.Request, domains []appctx.Domain, counts map[string]int, upsell upsellData) {
	layout, _, err := web.BuildLayoutData(a, w, r, "New website")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	data := AutoinstallerPageData{
		LayoutData: layout, Domains: domains, Counts: counts,
		UpsellAllowed: upsell.Allowed, UpsellPlanName: upsell.PlanName, UpsellURL: upsell.URL,
	}
	// only fetched for users who can actually run containers
	if layout.UserAllowed["docker"] {
		// hidden_docker_apps lists the apps the admin took off this page, new apps from the list still show
		data.DockerTemplates = dockertemplates.WithoutHidden(dockertemplates.Load(r.Context(), a), a.Config.Get("hidden_docker_apps", ""))
	}
	data.AskAI = layout.UserAllowed["ai_assistant"] && aiassistant.LoadSettings(a.Config).CanMakeChanges()
	data.setApps()
	if err := autoinstallerPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("AUTOINSTALLER - template render error: %v", err)
	}
}
