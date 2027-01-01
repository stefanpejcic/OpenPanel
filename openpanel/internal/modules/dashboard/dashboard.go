package dashboard

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"html/template"
	"log"
	"maps"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/gorilla/csrf"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/cache"
	"gist.github.com/stefanpejcic/openpanel/internal/core/config"
	"gist.github.com/stefanpejcic/openpanel/internal/core/flash"
	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/core/mysqlmanager"
	"gist.github.com/stefanpejcic/openpanel/internal/core/session"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/core/traffic"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/emails"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

var dashboardPage = web.MustLoadPage(
	"base.html",
	"partials/_header.html",
	"partials/_footer.html",
	"partials/_service.html",
	"partials/_search.html",
	"partials/_impersonate.html",
	"partials/_service_js.html",
	"partials/punnycode.html",
	"partials/theme_switcher.html",
	"dashboard/dashboard.html",
	"dashboard/_tools.html",
	"dashboard/_quick.html",
	"manager/_app_icons.html",
	"dashboard/custom_message.html",
	"dashboard/custom_section.html", // only for the external themes, they bring their own copy
	"dashboard/twofa.html",
	"dashboard/information.html",
	"dashboard/usage.html",
	"dashboard/howto.html",
	"dashboard/onboarding.html",
)

// read once at startup, openadmin flags a restart after the setting changes
var dashboardAppKeys []string

// Register always runs since mainModules forces dashboard on, not through the enabled_modules table
func Register(mux *http.ServeMux, a *appctx.App) {
	dashboardAppKeys = parseAppKeys(a.Config.Get("applications_dashboard_items", ""))
	mux.Handle("/json/resource_usage", auth.RequireLogin(a, "usage")(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		handleResourceUsage(a, w, r)
	})))
	mux.Handle("/json/disk_inodes", auth.RequireLogin(a, "dashboard")(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		handleDiskInodes(a, w, r)
	})))
	mux.HandleFunc("/openpanel", func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, "/", http.StatusFound)
	})
	// "/" catches every unknown path, visitors without a session get the login for it like for any other page
	unknown := auth.RequireLogin(a)(http.HandlerFunc(http.NotFound))
	rootHandler := auth.RequireLogin(a, "dashboard")(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, "/dashboard", http.StatusFound)
	}))
	mux.Handle("/", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/" {
			if (r.Method == http.MethodGet || r.Method == http.MethodHead) && !strings.HasPrefix(r.URL.Path, "/api/") {
				unknown.ServeHTTP(w, r)
				return
			}
			http.NotFound(w, r)
			return
		}
		rootHandler.ServeHTTP(w, r)
	}))
	mux.Handle("POST /dashboard/tour/complete", auth.RequireLogin(a, "dashboard")(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		handleTourComplete(a, w, r)
	})))
	mux.Handle("GET /dashboard/quick.json", auth.RequireLogin(a, "dashboard")(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { handleQuickState(a, w, r) })))
	mux.Handle("GET /dashboard/tour/i18n", auth.RequireLogin(a, "dashboard")(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		handleTourI18n(a, w, r)
	})))
	mux.Handle("POST /dashboard/onboarding/complete", auth.RequireLogin(a, "dashboard")(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		handleOnboardingComplete(a, w, r)
	})))
	mux.Handle("/dashboard", auth.RequireLogin(a, "dashboard")(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		handleDashboard(a, w, r)
	})))
	mux.Handle("GET /dashboard/upgrade", auth.RequireLogin(a, "dashboard")(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		handleUpgrade(a, w, r)
	})))
}

func handleDashboard(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)

	injected, err := a.InjectData(ctx, userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	data, err := buildDashboardData(a, ctx, userID, injected)
	if err != nil {
		log.Printf("DASHBOARD - failed to build dashboard data: %v", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	// the setup wizard shows this page behind itself after a theme pick, without the wizard, tour and yesterday's summary notice
	preview := r.URL.Query().Get("preview") == "1"
	if preview {
		data.OnboardingShow, data.TourShow = false, false
	}
	page := buildDashboardPageData(a, w, r, injected, data)
	if preview {
		page.UserAllowed = maps.Clone(page.UserAllowed)
		delete(page.UserAllowed, "summary")
	}
	if err := dashboardPage.Render(w, http.StatusOK, page); err != nil {
		log.Printf("DASHBOARD - template render error: %v", err)
	}
}

// buildDashboardPageData assembles the shared app-shell data (nav, flashes, branding) plus the dashboard page's own template data into one DashboardPageData
func buildDashboardPageData(a *appctx.App, w http.ResponseWriter, r *http.Request, injected map[string]any, d DashboardData) DashboardPageData {
	ctx := r.Context()
	sess, _ := a.Sessions.Get(r, session.CookieName)

	userAllowedSlice, _ := injected["user_allowed"].([]string)
	userAllowed := make(map[string]bool, len(userAllowedSlice))
	for _, m := range userAllowedSlice {
		userAllowed[m] = true
	}

	upsellAllowedSlice, _ := injected["user_upsell_allowed"].([]string)
	upsellAllowed := make(map[string]bool, len(upsellAllowedSlice))
	for _, m := range upsellAllowedSlice {
		upsellAllowed[m] = true
	}
	upsellPlanName, _ := injected["upsell_plan_name"].(string)
	upsellURL, _ := injected["upsell_url"].(string)

	currentUsername, _ := injected["current_username"].(string)
	userContext, _ := injected["context"].(string)
	sessionLocale, _ := sess.Values["locale"].(string)
	userLocale := i18nUserLocale(injected)
	locale := a.I18n.ResolveLocale(ctx, sessionLocale, userLocale, r.Header.Get("Accept-Language"))
	t := a.I18n.Translator(locale)

	adminPort, _ := sess.Values["admin_port"].(string)
	if adminPort == "" {
		adminPort = "2087"
	}
	_, impersonating := sess.Values["impersonate"]

	hostingPlanName, _ := injected["hosting_plan_name"].(string)
	avatarType, _ := injected["avatar_type"].(string)
	gravatarURL, _ := injected["gravatar_image_url"].(string)
	panelVersion, _ := injected["panel_version"].(string)
	isEnterprise, _ := injected["is_enterprise"].(bool)

	menuStyle := web.ReadMenuStyle(a, r)
	var (
		navItems  []web.NavItem
		navGroups []web.NavGroup
		navTrail  []web.NavLink
	)
	if menuStyle == "modern" {
		navItems = web.BuildSidebarNavKit(web.WithPrivacy(userAllowed), upsellAllowed, web.NavPath(r), web.Theme(r))
		navTrail = []web.NavLink{{Label: "Dashboard"}}
	} else {
		navGroups = web.BuildClassicSidebarNavKit(web.WithPrivacy(userAllowed), upsellAllowed, web.NavPath(r), web.Theme(r))
	}

	layout := web.LayoutData{
		Title:             "Dashboard",
		CSRFToken:         csrf.Token(r),
		PanelDir:          i18n.TextDir(locale),
		Lang:              locale,
		PanelVersion:      panelVersion,
		CustomCSS:         a.CustomCSS,
		CustomJS:          true, // matches base.html's always-true url_for() guard - not tied to a.CustomJS on purpose
		MenuStyle:         menuStyle,
		NavItems:          navItems,
		NavGroups:         navGroups,
		PageTabs:          web.DashboardTabs(r.URL.Path, upsellPlanName != "" && upsellURL != ""),
		NavTrail:          navTrail,
		UserAllowed:       userAllowed,
		UserAllowedJSON:   web.UserAllowedList(userAllowed),
		SidebarFavorites:  web.SidebarFavorites(r.Context(), a, userAllowed, currentUsername),
		UpsellAllowed:     upsellAllowed,
		UpsellPlanName:    upsellPlanName,
		UpsellURL:         upsellURL,
		IsEnterprise:      isEnterprise,
		CurrentUsername:   currentUsername,
		HostingPlanName:   hostingPlanName,
		AvatarType:        avatarType,
		GravatarURL:       gravatarURL,
		RequestPath:       r.URL.Path,
		Flashes:           web.BuildFlashDisplay(flash.Pop(a.Sessions, w, r, sess)),
		Impersonating:     impersonating,
		AdminPort:         adminPort,
		DashboardIconView: web.ReadDashboardIconView(r),
		T:                 t,
	}
	web.ApplyBranding(&layout, a, userContext)
	web.ApplyTheme(&layout, r)

	// classic keeps a Dashboard tab without an upsell, its bar also holds the Overview/Tools switch
	if web.Theme(r) == web.ThemeClassic {
		layout.PageTabs = dashboardTabs(r.URL.Path, upsellPlanName != "" && upsellURL != "")
	}

	limitReached := anyPlanLimitReached(d)
	var upgradePlanName, upgradeURL string
	if limitReached && upsellImprovesReachedLimit(d) {
		upgradePlanName = d.Plan.UpsellPlanName
		upgradeURL = d.Plan.UpsellURL
	}

	showSites := sitesAllowed(userAllowed)
	var altList *DashboardList
	if !showSites {
		uid, _ := auth.UserID(r)
		altList = dashboardAltList(r.Context(), a, uid, currentUsername, userContext, userAllowed, d.Domains)
		if altList != nil {
			altList.setLinks(userAllowed)
		}
	}
	page := DashboardPageData{
		LayoutData:            layout,
		View:                  dashboardView(r),
		Sections:              buildDashboardSections(t, web.WithPrivacy(userAllowed), upsellAllowed, menuStyle, dashboardAppKeys, web.Theme(r)),
		TourShow:              d.TourShow,
		OnboardingShow:        d.OnboardingShow,
		OnboardingSkip:        d.OnboardingSkip,
		BackupsAdminManaged:   d.BackupsAdminManaged,
		CustomMessage:         template.HTML(d.CustomMessage), //nolint:gosec // matches Jinja's `custom_message|safe`: admin-authored HTML from a local file, not user input
		CustomSectionTitle:    d.CustomSectionTitle,
		CustomSectionItems:    convertCustomSectionItems(t, d.CustomSectionItems),
		CustomSectionPosition: d.CustomSectionPosition,
		TwofaEnabled:          d.TwofaEnabled,
		TwofaNag:              d.TwofaNag,
		TwofaStatusMessage:    twofaStatusMessage(t, d.TwofaEnabled),
		IPAddress:             d.IPAddress,
		LastIP:                d.LastIP,
		LastLoginAgo:          timeAgo(t, d.LastLoginTime, time.Now()),
		LastLoginTime:         d.LastLoginTime,
		IPCountyFlag:          d.IPCountyFlag,
		LastCountry:           d.LastCountry,
		NS1:                   d.NS1,
		NS2:                   d.NS2,
		NS3:                   d.NS3,
		NS4:                   d.NS4,
		HowToGuides:           d.HowToGuides,
		HowToTopics:           convertHowToTopics(d.HowToTopics),
		KnowledgeBaseLink:     d.KnowledgeBaseLink,
		UserWebsitesCount:     countedSites(d.UserWebsites),
		HasTraffic:            traffic.Ready(),
		HourTile:              userAllowed["emails"] && emails.HourTileShown(r.Context(), a.Cache, currentUsername),
		Websites:              dashboardSites(r.Context(), a, currentUsername, userContext, web.Theme(r), d.UserWebsites),
		ShowSites:             showSites,
		AltList:               altList,
		MainDomainsCount:      len(d.MainDomains),
		DBUsage:               d.DBUsage,
		EmailCount:            d.EmailCount,
		FTPCount:              d.FTPCount,
		WebsitesLimit:         atoiDefault(d.Plan.WebsitesLimit, 0),
		DomainsLimit:          atoiDefault(d.Plan.DomainsLimit, 0),
		DBLimit:               atoiDefault(d.Plan.DBLimit, 0),
		EmailLimit:            atoiDefault(d.Plan.EmailLimit, 0),
		FTPLimit:              atoiDefault(d.Plan.FTPLimit, 0),
		LimitReached:          limitReached,
		UpgradePlanName:       upgradePlanName,
		UpgradeURL:            upgradeURL,
	}
	page.Quick = buildQuick(a, page, d.Domains, d.UserWebsites, userContext)
	if web.PageHas(r, "dashboard/dashboard.html", ".Hero") {
		uid, _ := auth.UserID(r)
		page.Hero = buildHero(a, r, page, d, uid, userContext)
	}
	return page
}

// anyPlanLimitReached reports whether the user is at or over any plan limit shown on the dashboard's usage widget, so the upgrade banner only appears when it's actually relevant
func anyPlanLimitReached(d DashboardData) bool {
	atOrOver := func(usage int, limit string) bool {
		l := atoiDefault(limit, 0)
		return l != 0 && usage >= l
	}
	return atOrOver(countedSites(d.UserWebsites), d.Plan.WebsitesLimit) ||
		atOrOver(len(d.MainDomains), d.Plan.DomainsLimit) ||
		atOrOver(d.DBUsage, d.Plan.DBLimit) ||
		atOrOver(d.EmailCount, d.Plan.EmailLimit) ||
		atOrOver(d.FTPCount, d.Plan.FTPLimit)
}

// upsellImprovesReachedLimit reports whether the upsell plan actually raises the limit on at least one resource the user has hit, so the dashboard doesn't push an "upgrade" that wouldn't fix anything
func upsellImprovesReachedLimit(d DashboardData) bool {
	reachedAndImproved := func(usage int, current, upsell string) bool {
		l := atoiDefault(current, 0)
		return l != 0 && usage >= l && d.Plan.HasHigherLimit(current, upsell)
	}
	return reachedAndImproved(countedSites(d.UserWebsites), d.Plan.WebsitesLimit, d.Plan.UpsellWebsitesLimit) ||
		reachedAndImproved(len(d.MainDomains), d.Plan.DomainsLimit, d.Plan.UpsellDomainsLimit) ||
		reachedAndImproved(d.DBUsage, d.Plan.DBLimit, d.Plan.UpsellDBLimit) ||
		reachedAndImproved(d.EmailCount, d.Plan.EmailLimit, d.Plan.UpsellEmailLimit) ||
		reachedAndImproved(d.FTPCount, d.Plan.FTPLimit, d.Plan.UpsellFTPLimit)
}

func i18nUserLocale(injected map[string]any) string {
	userContext, _ := injected["context"].(string)
	return i18n.UserLocale(userContext)
}

func convertCustomSectionItems(t i18n.Translator, items []map[string]any) []CustomSectionItem {
	result := make([]CustomSectionItem, 0, len(items))
	for _, m := range items {
		url, _ := m["url"].(string)
		icon, _ := m["icon"].(string)
		label, _ := m["label"].(string)
		item := CustomSectionItem{URL: url, SectionItem: SectionItem{Href: url, Icon: icon, Label: t.Get(label)}}
		if strings.HasPrefix(icon, "bi-") {
			item.Icon = "bi " + icon
		}
		if strings.HasPrefix(url, "http") {
			item.Target = "_blank"
		}
		result = append(result, item)
	}
	return result
}

func convertHowToTopics(topics []map[string]any) []HowToTopic {
	result := make([]HowToTopic, 0, len(topics))
	for _, m := range topics {
		link, _ := m["link"].(string)
		title, _ := m["title"].(string)
		result = append(result, HowToTopic{Link: link, Title: title})
	}
	return result
}

func handleResourceUsage(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r)
	data, err := a.InjectData(r.Context(), userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	username, _ := data["current_username"].(string)
	userContext, _ := data["context"].(string)
	if username == "" {
		http.Error(w, "User not authenticated", http.StatusUnauthorized)
		return
	}

	stats, err := a.GetResourceUsage(r.Context(), username, userContext)
	if err != nil || stats == nil {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(stats)
}

func handleDiskInodes(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r)
	data, err := a.InjectData(r.Context(), userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	// quota_report.json is keyed by the system user, which is the context and stays the same after a rename
	userContext, _ := data["context"].(string)
	if userContext == "" {
		writeJSONError(w, http.StatusNotFound, web.Tr(a, r, "User ID not found."))
		return
	}

	disk, err := getDiskAndInodesForUser(a, r.Context(), userContext)
	if err != nil || disk == nil {
		writeJSONError(w, http.StatusInternalServerError, web.Tr(a, r, "Failed to retrieve disk usage information."))
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(disk)
}

func handleTourComplete(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r)
	data, err := a.InjectData(r.Context(), userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	userContext, _ := data["context"].(string)
	tourSkipFile := fmt.Sprintf("/home/%s/skip.tour", userContext)

	if _, err := tenantfs.Stat(tourSkipFile); os.IsNotExist(err) {
		if err := tenantfs.WriteFile(tourSkipFile, nil, 0o644); err != nil {
			writeJSONError(w, http.StatusInternalServerError, web.Tr(a, r, "Could not save tour state."))
			return
		}
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]bool{"ok": true})
}

// handleOnboardingComplete hides the onboarding wizard for good
func handleOnboardingComplete(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r)
	data, err := a.InjectData(r.Context(), userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	userContext, _ := data["context"].(string)
	markerFile := fmt.Sprintf("/home/%s/onboarding.completed", userContext)

	if _, err := tenantfs.Stat(markerFile); os.IsNotExist(err) {
		if err := tenantfs.WriteFile(markerFile, nil, 0o644); err != nil {
			writeJSONError(w, http.StatusInternalServerError, web.Tr(a, r, "Could not save onboarding state."))
			return
		}
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]bool{"ok": true})
}

func writeJSONError(w http.ResponseWriter, status int, msg string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]string{"error": msg})
}

// DashboardData holds every value the dashboard page's template needs.
type DashboardData struct {
	TwofaEnabled          bool
	TwofaNag              string
	DBUsage               int
	IPAddress             string
	IPCountyFlag          string
	HowToGuides           string
	HowToTopics           []map[string]any
	KnowledgeBaseLink     string
	CustomMessage         string
	CustomSectionTitle    string
	CustomSectionItems    []map[string]any
	CustomSectionPosition string
	LastIP                string
	LastLoginTime         string
	LastCountry           string
	NS1, NS2, NS3, NS4    string
	Plan                  appctx.PlanDetails
	CPULimit              int
	RAMLimit              int
	EmailCount            int
	Domains               []appctx.Domain
	MainDomains           []appctx.MainDomain
	Subdomains            []appctx.Subdomain
	UserWebsites          []UserWebsite
	FTPCount              int
	TourShow              bool
	OnboardingShow        bool
	OnboardingSkip        OnboardingSkip
	BackupsAdminManaged   bool
}

// OnboardingSkip marks wizard steps the account has already set up, so the wizard leaves them out
type OnboardingSkip struct {
	Webserver bool
	Database  bool
	Backups   bool
	Twofa     bool
}

type UserWebsite struct {
	SiteName   string
	Type       string
	DomainURL  string
	PHPVersion string
	// compose service and port for apps in their own container
	Container string
	Ports     string
	// listed by Scan, doesn't use up the website limit
	Unmetered bool
}

// countedSites is how many of the sites use up the plan's website limit
func countedSites(sites []UserWebsite) int {
	n := 0
	for _, s := range sites {
		if !s.Unmetered {
			n++
		}
	}
	return n
}

func buildDashboardData(a *appctx.App, ctx context.Context, userID int, injected map[string]any) (DashboardData, error) {
	currentUsername, _ := injected["current_username"].(string)
	userContext, _ := injected["context"].(string)
	planID, _ := injected["hosting_plan"].(int)
	userAllowedSlice, _ := injected["user_allowed"].([]string)
	userAllowed := map[string]bool{}
	for _, m := range userAllowedSlice {
		userAllowed[m] = true
	}

	var d DashboardData
	d.IPAddress = a.GetCachedIPForUserOrPublicIPv4(ctx, currentUsername)
	d.IPCountyFlag = a.Config.Get("ip_county_flag", "yes")

	if userAllowed["mysql"] {
		d.DBUsage = getDatabaseCount(a, ctx, currentUsername, userContext)
	}

	var userDomains []appctx.Domain
	if userAllowed["domains"] || userAllowed["emails"] {
		var err error
		userDomains, err = a.AllDomainsForUser(ctx, userID)
		if err != nil {
			return DashboardData{}, err
		}
		d.Domains = userDomains
	}
	if userAllowed["domains"] {
		d.MainDomains, d.Subdomains = appctx.Categorize(userDomains)
	}
	if userAllowed["emails"] {
		domainSet := make(map[string]bool, len(userDomains))
		for _, dm := range userDomains {
			domainSet[dm.DomainURL] = true
		}
		d.EmailCount = emails.GetEmailCount(ctx, a, userID, currentUsername, domainSet)
	}

	websites, err := GetUserWebsites(a, ctx, userID)
	if err != nil {
		return DashboardData{}, err
	}
	d.UserWebsites = websites

	if userAllowed["ftp"] {
		d.FTPCount = countFTPAccounts(a, ctx, userContext)
	}

	plan, err := a.QueryPlanDetailsByID(ctx, planID)
	if err != nil {
		return DashboardData{}, err
	}
	d.Plan = plan
	d.CPULimit = atoiDefault(plan.CPU, 0) * 100
	d.RAMLimit = atoiDefault(strings.TrimRight(plan.RAM, "gG"), 0)

	d.CustomMessage = customMessageForUser(a, ctx, currentUsername)

	lastLogins, err := a.GetLastLoginData(ctx, currentUsername)
	if err != nil {
		return DashboardData{}, err
	}
	if n := len(lastLogins); n > 0 {
		// the newest entry is this login, show the one before it
		last := lastLogins[max(n-2, 0)]
		d.LastIP, d.LastLoginTime = last.IP, last.LoginTime
		// failed lookups are saved as UNKNOWN
		if d.IPCountyFlag == "yes" && len(last.CountryCode) == 2 {
			d.LastCountry = strings.ToLower(last.CountryCode)
		}
	}

	// template only checks for non-empty, so "no" has to become ""
	if a.Config.Get("how_to_guides", "") == "yes" {
		d.HowToGuides = "yes"
	}
	topics, kbLink := howToLinksForDashboard(a, ctx)
	d.HowToTopics, d.KnowledgeBaseLink = topics, kbLink

	title, items, position := customSectionForDashboard(a, ctx)
	d.CustomSectionTitle, d.CustomSectionItems, d.CustomSectionPosition = title, items, position

	if userAllowed["twofa"] && a.Config.Get("twofa_nag", "") == "yes" {
		status, err := a.Get2FAStatusForUser(ctx, userID)
		if err == nil {
			d.TwofaEnabled = status.Enabled
		}
	}
	d.TwofaNag = a.Config.Get("twofa_nag", "")
	ns := web.Nameservers(a.Config, userContext)
	d.NS1, d.NS2, d.NS3, d.NS4 = ns[0], ns[1], ns[2], ns[3]

	tourSkipFile := fmt.Sprintf("/home/%s/skip.tour", userContext)
	_, statErr := tenantfs.Stat(tourSkipFile)
	d.TourShow = os.IsNotExist(statErr)

	if a.Config.Get("onboarding", "") == "yes" {
		onboardingDoneFile := fmt.Sprintf("/home/%s/onboarding.completed", userContext)
		if _, err := tenantfs.Stat(onboardingDoneFile); os.IsNotExist(err) {
			d.OnboardingShow = true
			// admin owns the backup destination, so skip that wizard step
			d.BackupsAdminManaged = userAllowed["backups"] && web.BackupsAdminManaged(userContext)
			d.OnboardingSkip.Webserver = len(userDomains) > 0
			d.OnboardingSkip.Database = d.DBUsage > 0
			d.OnboardingSkip.Backups = userAllowed["backups"] && web.BackupDestinationConfigured(userContext)
			if userAllowed["twofa"] {
				if status, err := a.Get2FAStatusForUser(ctx, userID); err == nil {
					d.OnboardingSkip.Twofa = status.Enabled
				}
			}
		}
	}

	return d, nil
}

// PlanUsage counts what the account uses against its plan limits with the dashboard's own counters, keys are left out when the count isn't available
func PlanUsage(a *appctx.App, ctx context.Context, userID int, injected map[string]any) map[string]int {
	currentUsername, _ := injected["current_username"].(string)
	userContext, _ := injected["context"].(string)
	userAllowedSlice, _ := injected["user_allowed"].([]string)
	userAllowed := map[string]bool{}
	for _, m := range userAllowedSlice {
		userAllowed[m] = true
	}

	usage := map[string]int{}
	if sitesAllowed(userAllowed) {
		if sites, err := GetUserWebsites(a, ctx, userID); err == nil {
			usage["websites"] = len(sites)
		}
	}
	if userDomains, err := a.AllDomainsForUser(ctx, userID); err == nil {
		if userAllowed["domains"] {
			main, _ := appctx.Categorize(userDomains)
			usage["domains"] = len(main)
		}
		if userAllowed["emails"] {
			domainSet := make(map[string]bool, len(userDomains))
			for _, dm := range userDomains {
				domainSet[dm.DomainURL] = true
			}
			usage["emails"] = emails.GetEmailCount(ctx, a, userID, currentUsername, domainSet)
		}
	}
	if userAllowed["mysql"] {
		usage["databases"] = getDatabaseCount(a, ctx, currentUsername, userContext)
	}
	if userAllowed["ftp"] {
		usage["ftp"] = countFTPAccounts(a, ctx, userContext)
	}
	if disk, err := getDiskAndInodesForUser(a, ctx, userContext); err == nil && disk != nil {
		// quota numbers are 1K blocks, the soft limits are what the plan set
		usage["disk_used_kb"], usage["disk_soft_kb"] = int(disk.DiskUsed), int(disk.DiskSoft)
		usage["inodes"], usage["inodes_soft"] = int(disk.InodesUsed), int(disk.InodesSoft)
	}
	return usage
}

// restrictedDatabasesSQL renders config's mysql_restricted_databases (space-separated, optionally quoted) as a SQL string list for `NOT IN (...)`
func restrictedDatabasesSQL(cfg config.Config) string {
	raw := stripQuotes(cfg.Get("mysql_restricted_databases",
		"information_schema performance_schema mysql phpmyadmin sys mariadb.sys"))
	fields := strings.Fields(raw)
	quoted := make([]string, len(fields))
	for i, d := range fields {
		quoted[i] = "'" + strings.Trim(strings.TrimSpace(d), `"'`) + "'"
	}
	return strings.Join(quoted, ", ")
}

// stripQuotes strips one layer of surrounding quotes if the whole string is quote-wrapped
func stripQuotes(s string) string {
	s = strings.TrimSpace(s)
	if len(s) >= 2 {
		if (strings.HasPrefix(s, `"`) && strings.HasSuffix(s, `"`)) ||
			(strings.HasPrefix(s, "'") && strings.HasSuffix(s, "'")) {
			return s[1 : len(s)-1]
		}
	}
	return s
}

// getDatabaseCount is cached 1h. Connects to the user's own MySQL instance via mysqlmanager (not the panel's own DB) - returns 0 on any failure (container not running, socket not found, ...).
func getDatabaseCount(a *appctx.App, ctx context.Context, username, userContext string) int {
	// a new account's MySQL/MariaDB isn't running until first used, don't make the dashboard wait for it or cache the 0
	if !mysqlmanager.SocketExists(userContext) {
		return 0
	}
	count, _ := cache.Memoize(ctx, a.Cache, "get_database_count:"+username, time.Hour, func() (int, error) {
		query := "SELECT COUNT(*) AS total FROM information_schema.schemata WHERE schema_name NOT IN (" +
			restrictedDatabasesSQL(a.Config) + ")"
		rows, err := mysqlmanager.Exec(ctx, userContext, query, "")
		if err != nil || len(rows) == 0 || len(rows[0]) == 0 {
			return 0, nil //nolint:nilerr // any failure -> 0, not an error response
		}
		return mysqlmanager.ToInt(rows[0][0]), nil
	})
	return count
}

func GetUserWebsites(a *appctx.App, ctx context.Context, userID int) ([]UserWebsite, error) {
	return cache.Memoize(ctx, a.Cache, fmt.Sprintf("get_user_websites:%d", userID), 30*time.Second, func() ([]UserWebsite, error) {
		return queryUserWebsites(ctx, a, userID)
	})
}

func queryUserWebsites(ctx context.Context, a *appctx.App, userID int) ([]UserWebsite, error) {
	rows, err := a.DB.QueryContext(ctx, `
			SELECT s.site_name, s.type, d.domain_url, d.php_version, s.container, s.ports, s.admin_email FROM sites s
			JOIN domains d ON d.domain_id = s.domain_id
			WHERE d.user_id = ? ORDER BY s.id DESC LIMIT 1000`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var sites []UserWebsite
	for rows.Next() {
		var (
			s          UserWebsite
			siteName   sql.NullString
			siteType   sql.NullString
			domainURL  sql.NullString
			phpVersion sql.NullString
			container  sql.NullString
			ports      sql.NullString
			adminEmail sql.NullString
		)
		if err := rows.Scan(&siteName, &siteType, &domainURL, &phpVersion, &container, &ports, &adminEmail); err != nil {
			return nil, err
		}
		s.SiteName, s.Type, s.DomainURL, s.PHPVersion = siteName.String, siteType.String, domainURL.String, phpVersion.String
		s.Container, s.Ports = container.String, ports.String
		s.Unmetered = appctx.ScanListed(adminEmail.String, siteType.String)
		sites = append(sites, s)
	}
	return sites, rows.Err()
}

type quotaReport struct {
	Timestamp string      `json:"timestamp"`
	Users     []quotaUser `json:"users"`
}

type quotaUser struct {
	Username   string `json:"username"`
	InodesUsed int64  `json:"inodes_used"`
	InodesSoft int64  `json:"inodes_soft"`
	InodesHard int64  `json:"inodes_hard"`
	DiskUsed   int64  `json:"disk_used"`
	DiskSoft   int64  `json:"disk_soft"`
	DiskHard   int64  `json:"disk_hard"`
	HomePath   string `json:"home_path"`
}

func loadQuotaReport(a *appctx.App, ctx context.Context) (*quotaReport, error) {
	return cache.Memoize(ctx, a.Cache, "_load_quota_report", 1800*time.Second, func() (*quotaReport, error) {
		data, err := tenantfs.ReadFile("/etc/openpanel/openpanel/quota_report.json")
		if err != nil {
			return nil, nil //nolint:nilerr // missing/bad file -> nil, not an error
		}
		var report quotaReport
		if err := json.Unmarshal(data, &report); err != nil {
			return nil, nil //nolint:nilerr
		}
		return &report, nil
	})
}

type DiskInodes struct {
	InodesUsed int64  `json:"inodes_used"`
	InodesSoft int64  `json:"inodes_soft"`
	InodesHard int64  `json:"inodes_hard"`
	DiskUsed   int64  `json:"disk_used"`
	DiskSoft   int64  `json:"disk_soft"`
	DiskHard   int64  `json:"disk_hard"`
	Device     string `json:"device"`
	Date       string `json:"date"`
}

// getDiskAndInodesForUser takes the context, the report rows are system users
func getDiskAndInodesForUser(a *appctx.App, ctx context.Context, userContext string) (*DiskInodes, error) {
	return cache.Memoize(ctx, a.Cache, "get_disk_and_inodes_for_user:"+userContext, 1800*time.Second, func() (*DiskInodes, error) {
		report, err := loadQuotaReport(a, ctx)
		if err != nil || report == nil {
			return nil, err
		}
		for _, u := range report.Users {
			if u.Username != userContext {
				continue
			}
			device := u.HomePath
			if device == "" {
				device = "/home"
			}
			return &DiskInodes{
				InodesUsed: u.InodesUsed, InodesSoft: u.InodesSoft, InodesHard: u.InodesHard,
				DiskUsed: u.DiskUsed, DiskSoft: u.DiskSoft, DiskHard: u.DiskHard,
				Device: device, Date: report.Timestamp,
			}, nil
		}
		return nil, nil
	})
}

func countFTPAccounts(a *appctx.App, ctx context.Context, userContext string) int {
	count, _ := cache.Memoize(ctx, a.Cache, "count_ftp_accounts:"+userContext, 360*time.Second, func() (int, error) {
		path := fmt.Sprintf("/etc/openpanel/ftp/users/%s/users.list", userContext)
		data, err := tenantfs.ReadFile(path)
		if err != nil {
			return 0, nil //nolint:nilerr
		}
		lines := strings.Split(strings.TrimRight(string(data), "\n"), "\n")
		if len(data) == 0 {
			return 0, nil
		}
		return len(lines), nil
	})
	return count
}

func customMessageForUser(a *appctx.App, ctx context.Context, username string) string {
	msg, _ := cache.Memoize(ctx, a.Cache, "custom_message_for_user_on_dashboard_page:"+username, 3600*time.Second, func() (string, error) {
		path := fmt.Sprintf("/etc/openpanel/openpanel/core/users/%s/custom_message.html", username)
		data, err := tenantfs.ReadFile(path)
		if err != nil {
			return "", nil //nolint:nilerr
		}
		return string(data), nil
	})
	return msg
}

func readJSONFile(path string) map[string]any {
	data, err := tenantfs.ReadFile(path)
	if err != nil {
		return nil
	}
	var v map[string]any
	if json.Unmarshal(data, &v) != nil {
		return nil
	}
	return v
}

func howToLinksForDashboard(a *appctx.App, ctx context.Context) ([]map[string]any, string) {
	type result struct {
		Topics []map[string]any
		Link   string
	}
	r, _ := cache.Memoize(ctx, a.Cache, "how_to_links_for_dashboard_page", 86400*time.Second, func() (result, error) {
		if a.Config.Get("how_to_guides", "") != "yes" {
			return result{}, nil
		}
		kbData := readJSONFile("/etc/openpanel/openpanel/conf/knowledge_base_articles.json")
		if kbData == nil {
			// this default JSON is shipped alongside the templates/ tree, which lives at the container image's "/"
			kbData = readJSONFile("/templates/dashboard/knowledge_base_articles_default.json")
		}
		if kbData == nil {
			kbData = fetchRemoteKBData()
		}
		if kbData == nil {
			return result{}, nil
		}
		topics, _ := kbData["how_to_topics"].([]any)
		var topicMaps []map[string]any
		for _, t := range topics {
			if m, ok := t.(map[string]any); ok {
				topicMaps = append(topicMaps, m)
			}
		}
		link, _ := kbData["knowledge_base_link"].(string)
		return result{Topics: topicMaps, Link: link}, nil
	})
	return r.Topics, r.Link
}

func fetchRemoteKBData() map[string]any {
	client := &http.Client{Timeout: time.Second}
	resp, err := client.Get("https://raw.githubusercontent.com/stefanpejcic/openpanel-configuration/refs/heads/main/openpanel/conf/knowledge_base_articles.json")
	if err != nil {
		return nil
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil
	}
	var v map[string]any
	if json.NewDecoder(resp.Body).Decode(&v) != nil {
		return nil
	}
	return v
}

func customSectionForDashboard(a *appctx.App, ctx context.Context) (string, []map[string]any, string) {
	type result struct {
		Title    string
		Items    []map[string]any
		Position string
	}
	r, _ := cache.Memoize(ctx, a.Cache, "custom_section_for_dashboard_page", 28800*time.Second, func() (result, error) {
		data := readJSONFile("/etc/openpanel/openpanel/conf/custom_dashboard_section.json")
		if data == nil {
			return result{}, nil
		}
		itemsRaw, ok := data["items"]
		if !ok {
			return result{}, nil
		}
		items, _ := itemsRaw.([]any)
		var itemMaps []map[string]any
		for _, it := range items {
			if m, ok := it.(map[string]any); ok {
				itemMaps = append(itemMaps, m)
			}
		}
		title, _ := data["section_title"].(string)
		position, _ := data["section_position"].(string)
		return result{Title: title, Items: itemMaps, Position: position}, nil
	})
	return r.Title, r.Items, r.Position
}

func atoiDefault(s string, def int) int {
	n, err := strconv.Atoi(strings.TrimSpace(s))
	if err != nil {
		return def
	}
	return n
}

// dashboardTabs keeps the Dashboard tab even without an Upgrade tab, the bar also holds the Overview/Tools switch
func dashboardTabs(path string, upsell bool) []web.NavLink {
	if tabs := web.DashboardTabs(path, upsell); tabs != nil {
		return tabs
	}
	return []web.NavLink{{Href: "/dashboard", Label: "Dashboard", Active: path == "/dashboard"}}
}
