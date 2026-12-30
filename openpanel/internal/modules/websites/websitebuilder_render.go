package websites

import (
	"log"
	"net/http"
	"net/url"
	"path"
	"regexp"
	"strconv"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/appkit"
	"gist.github.com/stefanpejcic/openpanel/internal/core/logger"
	"gist.github.com/stefanpejcic/openpanel/internal/core/reqip"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/dashboard"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

var websiteBuilderInstallPage = loadPage("manager/_install_wizard.html", "manager/websitebuilder_install.html", "domains/_shared.html")
var grapesJSEditorFragment = web.MustLoadFragment("manager/grapejs_editor.html")

// builderSubdirRE matches the install wizard's folder rule
var builderSubdirRE = regexp.MustCompile(`^[a-z0-9._-]+(/[a-z0-9._-]+)*/?$`)

func atoiDefaultWB(s string, def int) int {
	if v, err := strconv.Atoi(s); err == nil {
		return v
	}
	return def
}

// WebsiteBuilderInstallPageData is manager/websitebuilder_install.html's template context.
type WebsiteBuilderInstallPageData struct {
	web.LayoutData
	Domains []appctx.Domain
}

func renderWebsiteBuilderInstallPage(a *appctx.App, w http.ResponseWriter, r *http.Request, domains []appctx.Domain) {
	layout, _, err := web.BuildLayoutData(a, w, r, "Create website")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	data := WebsiteBuilderInstallPageData{LayoutData: layout, Domains: domains}
	if err := websiteBuilderInstallPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("WEBSITES - websitebuilder_install template render error: %v", err)
	}
}

// panel languages GrapesJS ships a translation for, sr uses its Bosnian one since both are latin
var grapesJSLocales = map[string]bool{"de": true, "es": true, "fr": true, "nl": true, "pl": true, "pt": true, "ru": true, "tr": true, "zh": true, "sv": true, "sr": true}

func grapesJSLocale(locale string) string {
	lang, _, _ := strings.Cut(strings.ToLower(locale), "-")
	if !grapesJSLocales[lang] {
		return ""
	}
	return "vendor/grapesjs/locale/" + lang + ".js"
}

// renderGrapesJSEditor renders a standalone page (no base.html layout) embedding the GrapesJS builder with the site's current HTML/CSS.
func renderGrapesJSEditor(a *appctx.App, w http.ResponseWriter, r *http.Request, currentDomain, html, css string, meta builderMeta, form builderForm) {
	layout, _, err := web.BuildLayoutData(a, w, r, "GrapesJS Website Editor")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	data := map[string]any{
		"Favicon": layout.Favicon, "BrandName": layout.BrandName, "CSRFToken": layout.CSRFToken,
		"HTML": html, "CSS": css, "T": layout.T, "SEO": meta, "Form": form,
		"Lang": layout.T.Locale(), "GJSLocale": grapesJSLocale(layout.T.Locale()),
		"BackHref": "/website?domain=" + url.QueryEscape(currentDomain),
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	if err := grapesJSEditorFragment.ExecuteTemplate(w, "grapejs_editor", data); err != nil {
		log.Printf("WEBSITES - grapejs_editor template render error: %v", err)
	}
}

// handleWebsiteBuilderInstall serves the "create website" form on GET and dispatches to createHTMLSiteStream on POST, after checking the plan's site limit.
func handleWebsiteBuilderInstall(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	r = web.QuickContext(r)
	ctx := r.Context()
	userID, _ := auth.UserID(r)

	injectedData, err := a.InjectData(ctx, userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	planID, _ := injectedData["hosting_plan"].(int)
	plan, _ := a.QueryPlanDetailsByID(ctx, planID)
	websitesLimit := atoiDefaultWB(plan.WebsitesLimit, 0)
	userWebsites, _ := dashboard.GetUserWebsites(a, ctx, userID)

	if websitesLimit != 0 && len(userWebsites) >= websitesLimit {
		// the wizard reads the POST as NDJSON, a rendered page would look like a stalled install
		if r.Method == http.MethodPost {
			w.Header().Set("Content-Type", "application/x-ndjson")
			flusher, canFlush := w.(http.Flusher)
			web.WriteNDJSON(w, flusher, canFlush, map[string]any{"error": web.Tr(a, r, "You have reached the maximum number of sites allowed.") + plan.UpgradeMessage()})
			return
		}
		web.Flash(a, w, r, "warning", "You have reached the maximum number of sites allowed.")
	} else if r.Method == http.MethodPost {
		createHTMLSiteStream(a, w, r)
		return
	}

	domains, _ := a.AllDomainsForUser(ctx, userID)
	renderWebsiteBuilderInstallPage(a, w, r, domains)
}

// createHTMLSiteStream creates a new website-builder site, streaming newline-delimited JSON status updates as each step completes.
func createHTMLSiteStream(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, currentUsername, userContext, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	flusher, canFlush := w.(http.Flusher)
	emit := func(v map[string]any) { web.WriteNDJSON(w, flusher, canFlush, v) }

	ipAddress := reqip.ClientIP(r)
	_ = r.ParseForm()
	domainID := r.Form.Get("domain_id")

	// locked on the target folder, installs into other folders run at the same time and the limit counts the sites they will add
	lockTarget := appkit.InstallTargetByID(ctx, a, domainID, strings.ReplaceAll(strings.ToLower(r.Form.Get("subdirectory")), " ", ""))
	if wErr := appkit.BeginInstall(currentUsername, lockTarget, func(running int) error {
		return a.WebsitesLimitErrorPending(ctx, userID, running)
	}); wErr != nil {
		emit(map[string]any{"error": wErr.Error()})
		return
	}
	defer appkit.RemoveLockFile(currentUsername, lockTarget)

	var selectedDomain, docroot, phpVersion string
	row := a.DB.QueryRowContext(ctx, "SELECT domain_url, docroot, php_version FROM domains WHERE domain_id = ?", domainID)
	if scanErr := row.Scan(&selectedDomain, &docroot, &phpVersion); scanErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "Domain not found.")})
		return
	}

	if !a.CheckDomainBelongsToUser(ctx, userID, selectedDomain) {
		emit(map[string]any{"error": web.Tr(a, r, "You do not own this domain.")})
		return
	}

	subdirectory := strings.ToLower(r.Form.Get("subdirectory"))
	installPath := docroot
	if subdirectory != "" {
		subdirectory = strings.ReplaceAll(subdirectory, " ", "")
		if strings.Contains(subdirectory, "..") || strings.HasPrefix(subdirectory, "/") || !builderSubdirRE.MatchString(subdirectory) {
			emit(map[string]any{"error": web.Tr(a, r, "Invalid subdirectory.")})
			return
		}
		installPath = docroot + "/" + subdirectory
		selectedDomain = selectedDomain + "/" + subdirectory
	}

	cleanedInstallPath := strings.TrimPrefix(installPath, "/var/www/html/")
	volume := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/" + cleanedInstallPath

	filesToCheck := []struct{ name, errMsg string }{
		{".htaccess", "Error: .htaccess file already exists. Website creation cannot proceed!"},
		{"index.html", "Error: index.html file already exists in " + installPath + " - Website creation cannot proceed!"},
		{"index.php", "Error: index.php file already exists in " + installPath + " - Website creation cannot proceed!"},
	}
	for _, fc := range filesToCheck {
		if _, statErr := tenantfs.Stat(path.Join(volume, fc.name)); statErr == nil {
			emit(map[string]any{"error": fc.errMsg})
			return
		}
	}

	emit(map[string]any{"status": "Creating files.."})
	if mkErr := tenantfs.MkdirAll(volume, 0o755); mkErr != nil {
		emit(map[string]any{"error": mkErr.Error()})
		return
	}

	const cssContent = `* { box-sizing: border-box; } body {margin: 0;}`
	starter := []struct{ name, content string }{
		{"index.html", builderDocument("", builderMeta{Title: selectedDomain, Lang: "en"})},
		{"style.css", cssContent},
		{"tailwind.css", ""},
	}
	for _, f := range starter {
		if wErr := tenantfs.WriteFile(path.Join(volume, f.name), []byte(f.content), 0o644); wErr != nil {
			emit(map[string]any{"error": wErr.Error()})
			return
		}
	}

	emit(map[string]any{"status": "Setting files permissions to '755'"})
	_ = tenantfs.ChmodR(volume, 0o755)

	emit(map[string]any{"status": "Setting files owner to '" + userContext + "'"})
	if uid, uidErr := a.GetUID(ctx, userContext); uidErr == nil {
		_ = tenantfs.ChownR(volume, uid, uid)
	}

	emit(map[string]any{"status": "Saving website information to SiteManager"})
	if _, insertErr := a.DB.ExecContext(ctx, "INSERT INTO sites (site_name, domain_id, type) VALUES (?, ?, ?)", selectedDomain, domainID, "websitebuilder"); insertErr != nil {
		emit(map[string]any{"error": web.Tr(a, r, "An error occurred while saving data: %(error)s", "error", insertErr.Error())})
		return
	}

	_ = a.Cache.Delete(ctx, cacheKeyUserWebsites(userID))

	_ = logger.RecordUserAction(a.Config, currentUsername, "installed Website Builder on "+selectedDomain, ipAddress)
	emit(appkit.InstallDoneEvent("Website creation completed!", selectedDomain, appkit.InstallInfo{}))
}

func cacheKeyUserWebsites(userID int) string {
	return "get_user_websites:" + strconv.Itoa(userID)
}
