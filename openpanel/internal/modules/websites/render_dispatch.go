package websites

import (
	"database/sql"
	"log"
	"net/http"
	"sort"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/core/appdeploy"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/domains"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// pageData has the fields the shared partials need on every app type
type pageData struct {
	web.LayoutData
	CurrentDomain        string
	Docroot              string
	PagespeedAPIKeyValue string
	DiskUsageHref        string // points into the disk-usage/inodes-explorer browsers at this site's docroot, built from the account's home directory not the container-side Docroot path, computed once in handleWebsiteDispatch (see explorerHref)
	InodesExplorerHref   string
}

// PagespeedAPIKey satisfies the field name the pagespeed_panel partial reads, without colliding with the PagespeedAPIKeyValue field name used by every dispatch branch's literal struct above.
func (p pageData) PagespeedAPIKey() string { return p.PagespeedAPIKeyValue }

var phpAppPage = loadPage("manager/php_app.html")

// PHPAppPageData is manager/php_app.html's template context.
type PHPAppPageData struct {
	pageData
	Container                  ContainerInfo
	PHPVersion                 string
	InitialProject             string
	AutorunComposerInstall     bool
	ComposerOptimizeAutoloader bool
	ComposerRows               []ComposerRow // composer.json requirements next to composer.lock's installed versions
	Packages                   []ComposerPackage
	Files                      []SiteEntry
	HiddenFiles                int
	WebServer                  string
	SSLState, SSLExpires       string // see sslState
}

func renderPHPAppPage(a *appctx.App, w http.ResponseWriter, r *http.Request, data PHPAppPageData) {
	layout, _, err := web.BuildLayoutData(a, w, r, data.CurrentDomain)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	data.LayoutData = layout
	// the classic site page has its own tabs, so its area bar above the heading is left out
	if web.Theme(r) == web.ThemeClassic {
		data.PageTabs = nil
	}
	if err := phpAppPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("WEBSITES - php_app template render error: %v", err)
	}
}

var websiteBuilderPage = loadPage("manager/websitebuilder.html")

// WebsiteBuilderPageData is manager/websitebuilder.html's template context.
type WebsiteBuilderPageData struct {
	pageData
	Container   ContainerInfo
	IndexSource string // index.html as saved by the editor, shown read-only
	HasSource   bool
	BlankPage   bool // index.html has an empty body, the editor hasn't added anything yet
	Files       []SiteEntry
	SSLState    string // see sslState
	SSLExpires  string
}

func renderWebsiteBuilderPage(a *appctx.App, w http.ResponseWriter, r *http.Request, data WebsiteBuilderPageData) {
	layout, _, err := web.BuildLayoutData(a, w, r, data.CurrentDomain)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	data.LayoutData = layout
	// the classic site page has its own tabs, so its area bar above the heading is left out
	if web.Theme(r) == web.ThemeClassic {
		data.PageTabs = nil
	}
	if err := websiteBuilderPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("WEBSITES - websitebuilder template render error: %v", err)
	}
}

// SecurityToggle is one row of the Security tab's hardening-rule list - the rule IDs come from `opencli websites-secure`, but their labels/tech details are only defined here.
type SecurityToggle struct {
	ID, Label, TechDetails string
}

var wpSecurityToggles = []SecurityToggle{
	{"wp_manager_disable_wp_admin", "Disable wp-admin",
		"Returns a 401 error for requests to /wp-admin, completely blocking access to the WordPress dashboard. admin-ajax.php and admin-post.php stay reachable so forms and plugins on the site keep working. Turn it off again to log in to wp-admin."},
	{"wp_manager_mitigate_spam_logins", "Mitigate spam logins and comments",
		"Drops POST requests to wp-login.php and wp-comments-post.php that don't come with a Referer from the same site, stopping bots that submit logins and comments directly."},
	{"wp_manager_wp_config", "Block access to wp-config.php",
		"Directly blocks any HTTP requests to the wp-config.php file, preventing exposure of database credentials even if PHP processing fails."},
	{"wp_manager_uploads_php", "Disable PHP in uploads",
		"Scans for any .php files within /wp-content/uploads/ and blocks them. Essential for preventing malicious shells from running after an unauthorized file upload."},
	{"wp_manager_xmlrpc", "Block access to xmlrpc.php",
		"Returns a 403 error for all xmlrpc.php requests. Disables XML-based remote publishing and Pingbacks to prevent DDoS and brute-force amplification."},
	{"wp_manager_env_files", "Protect environment files",
		"Blocks public access to .env (including .env.local, .env.production and similar), .htaccess, and .htpasswd files in any folder, which often contain high-value secrets and server configurations."},
	{"wp_manager_sensitive_files", "Protect sensitive files",
		"Uses Regex to block access to backup files (.bak, .swp), readme/license files, and dangerous extensions like .log, .sh, or .exe."},
	{"wp_manager_author_scan", "Block author enumeration",
		"Blocks requests containing the \"author=\" query parameter and the REST API users list (/wp-json/wp/v2/users), stopping bots from discovering valid administrative usernames. Logged in users can still use the users endpoint, so the block editor keeps working."},
	{"wp_manager_bad_bots", "Block malicious bots",
		"Uses a User-Agent filter to block aggressive scrapers and security scanners like AhrefsBot, SemrushBot, MJ12bot, and Nikto."},
	{"wp_manager_wp_includes_php", "Restrict wp-includes PHP",
		"Blocks all PHP execution in the wp-includes folder, with a specific exclusion for wp-tinymce.php to ensure the editor keeps working."},
	{"wp_manager_cache_php", "Disable PHP in cache",
		"Prevents the execution of PHP scripts stored within cache directories, stopping \"cache poisoning\" or \"file inclusion\" exploits."},
	{"wp_manager_admin_script_concat", "Disable script concatenation",
		"Blocks access to load-scripts.php and load-styles.php. This prevents a common ReDoS vulnerability used to spike server CPU via the admin dashboard."},
}

// WPSinglePageData is manager/wp/single.html's template context.
type WPSinglePageData struct {
	pageData
	Domains              []appctx.Domain
	Container            ContainerInfo
	BackupFilesAvailable bool
	IsSubdirectory       bool
	MainDomain           string
	CurrentPHPVersion    string
	AvailablePHPVersions []string
	SecurityToggles      []SecurityToggle
	Suspended            bool
	SSLState             string            // valid, expiring, expired, missing, pending or empty when unknown
	SSLExpires           string            // 2006-01-02
	RedisOn              bool              // the Redis Object Cache drop-in is in wp-content
	TakenSites           map[string]string // every site on the account by name, the Clone tab won't copy onto one
	UpdatePrefsLocked    bool              // the admin set wp_auto_update_lock, the Updates tab shows the preferences read-only
}

// sslState turns the domain's HTTPS mode and certificate into the header badge
func sslState(https string, cert domains.SSLCertInfo) string {
	switch {
	case https == "Unknown":
		return ""
	case cert.Problem == "missing" && https == "Automatic":
		return "pending"
	case cert.Problem == "unreadable":
		return "missing"
	case cert.Problem != "":
		return cert.Problem
	}
	return "valid"
}

// appBuildFailed looks for the note a failed build leaves in the app folder, same file name as appinstall's buildFailedFile
func appBuildFailed(userContext, workdir string) bool {
	rel := strings.TrimPrefix(workdir, "/var/www/html/")
	if rel == workdir || rel == "" || strings.Contains(rel, "..") {
		return false
	}
	_, err := tenantfs.Lstat("/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/" + rel + "/.op-build-failed")
	return err == nil
}

// wpRedisDropinOn reads the site's object-cache.php drop-in like the Cache tab does, a file read so the header can show it without asking Redis
func wpRedisDropinOn(userContext, docroot string) bool {
	rel := strings.TrimPrefix(docroot, "/var/www/html/")
	if rel == docroot || strings.Contains(rel, "..") {
		return false
	}
	b, err := tenantfs.ReadFile("/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/" + rel + "/wp-content/object-cache.php")
	return err == nil && strings.Contains(string(b), redisDropinMarker)
}

// accountSites maps every site name on the account to its app type
func accountSites(r *http.Request, a *appctx.App, userID int) map[string]string {
	out := map[string]string{}
	rows, err := a.DB.QueryContext(r.Context(), "SELECT site_name, type FROM sites WHERE domain_id IN (SELECT domain_id FROM domains WHERE user_id = ?)", userID)
	if err != nil {
		return out
	}
	defer rows.Close()
	for rows.Next() {
		var name, typ sql.NullString
		if rows.Scan(&name, &typ) == nil && name.String != "" {
			out[name.String] = typ.String
		}
	}
	return out
}

func renderWPSinglePage(a *appctx.App, w http.ResponseWriter, r *http.Request, data WPSinglePageData) {
	layout, _, err := web.BuildLayoutData(a, w, r, data.CurrentDomain)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	// a WordPress site lives under /website, but it belongs to the WordPress tab
	if web.Theme(r) == web.ThemeModern {
		layout.ActivateTab("/wordpress")
	}
	data.LayoutData = layout
	// the classic site page has its own tabs, so its area bar above the heading is left out
	if web.Theme(r) == web.ThemeClassic {
		data.PageTabs = nil
	}
	data.SecurityToggles = wpSecurityToggles
	data.UpdatePrefsLocked = WPUpdatePrefsLocked(a.Config)
	sort.Sort(sort.Reverse(sort.StringSlice(data.AvailablePHPVersions)))
	if err := wpSinglePage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("WEBSITES - wp single template render error: %v", err)
	}
}

var wpSinglePage = loadPage("manager/wp/single.html", "manager/wp/_shared.html", "manager/wp/_caching.html", "manager/wp/_tools.html")

var pythonNodeAppsPage = loadPage("manager/python_node_apps.html")

// PythonNodeAppsPageData is manager/python_node_apps.html's template context.
type PythonNodeAppsPageData struct {
	pageData
	Container                                                                   ContainerInfo
	Service                                                                     string // container.container.split('_')[0] verbatim, the pm2/docker process id used throughout the page's JS
	PM2Data                                                                     map[string]string
	Type                                                                        string // Container.Type lowercased ("python" or "nodejs")
	PM2Status                                                                   string // pm2_data.status stringified ("true"/"false"/"unknown")
	CPU, RAM, PIDs, StartupFile, CustomCmd, Workdir, CurrentVersion, GitRepoURL string
	RequirementsSelected                                                        bool
	BuildFailed                                                                 bool            // the last build failed, the container idles as running so the status alone can't show it
	CanRebuild                                                                  bool            // the start command has the build step Rebuild reruns
	SavedStartupFile                                                            string          // STARTUP_FILE as stored, empty when the app runs the default file or a custom command
	EnvVars                                                                     string          // the service's current `environment:` list from docker-compose.yml, one "KEY=VALUE" per line, for the Env Vars tab's textarea - empty if none set yet
	Domains                                                                     []appctx.Domain // every domain the user owns, for the Clone tab's target domain dropdown - same list appinstall's own install page uses
	StartCommand                                                                string          // the service's compose command without its sh -c wrapper
	Manifest                                                                    Manifest
	SSLState, SSLExpires                                                        string // see sslState
	WebServer                                                                   string // WEB_SERVER from the account's .env
	Image                                                                       string // the service's image, e.g. node:24.22.2
	Files                                                                       []SiteEntry
	HiddenFiles                                                                 int
	LastRestart                                                                 *appdeploy.State // nil when there is nothing to tell about it
}

// lastRestart is how the last restart of an app with a git repo went, nil for other apps and for a restart that worked
func lastRestart(userContext, workdir, gitURL string) *appdeploy.State {
	if gitURL == "" {
		return nil
	}
	dir, ok := appdeploy.Folder(userContext, workdir)
	if !ok {
		return nil
	}
	s, ok := dir.Load()
	if !ok || (!s.Running() && !s.Bad()) {
		return nil
	}
	return &s
}

func renderPythonNodeAppsPage(a *appctx.App, w http.ResponseWriter, r *http.Request, data PythonNodeAppsPageData) {
	layout, _, err := web.BuildLayoutData(a, w, r, data.CurrentDomain)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	data.LayoutData = layout
	// the classic site page has its own tabs, so its area bar above the heading is left out
	if web.Theme(r) == web.ThemeClassic {
		data.PageTabs = nil
	}

	prefix := data.PM2Data["prefix"]
	pm2val := func(key string) string {
		return strings.Trim(data.PM2Data[prefix+key], `"`)
	}

	data.Type = strings.ToLower(data.Container.Type)
	switch data.PM2Data["status"] {
	case "true":
		data.PM2Status = "true"
	case "false":
		data.PM2Status = "false"
	default:
		data.PM2Status = "unknown"
	}
	data.CPU = pm2val("CPU")
	data.RAM = strings.TrimSuffix(strings.TrimSuffix(pm2val("RAM"), "g"), "G")
	data.PIDs = pm2val("PIDS")
	if data.PIDs == "" {
		data.PIDs = "100"
	}
	data.StartupFile = pm2val("STARTUP_FILE")
	data.SavedStartupFile = data.StartupFile
	if data.StartupFile == "" {
		// empty means the compose template's default, so show that
		switch data.Type {
		case "nodejs":
			data.StartupFile = "index.js"
		case "ruby":
			data.StartupFile = "app.rb"
		case "java":
			data.StartupFile = "Main.java"
		case "dotnet":
			data.StartupFile = "App.dll"
		default:
			data.StartupFile = "app.py"
		}
	}
	data.CustomCmd = pm2val("CUSTOM_CMD")
	// same markers as appinstall.CanRebuild, which this package can't import
	data.CanRebuild = strings.Contains(data.CustomCmd, ".op-rebuild") || strings.Contains(data.CustomCmd, ".git/op-built")
	data.Workdir = pm2val("WORKDIR")
	data.CurrentVersion = pm2val("TAG")
	data.GitRepoURL = pm2val("GIT_URL")
	data.RequirementsSelected = pm2val("REQUIREMENTS") == "1"

	if idx := strings.Index(data.Container.Container, "_"); idx != -1 {
		data.Service = data.Container.Container[:idx]
	} else {
		data.Service = data.Container.Container
	}

	if err := pythonNodeAppsPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("WEBSITES - python_node_apps template render error: %v", err)
	}
}

// CMSAppPageData is manager/<type>_app.html's template context for every one-click CMS site
type CMSAppPageData struct {
	pageData
	Domains              []appctx.Domain
	Container            ContainerInfo
	Version              string
	PHPVersion           string
	MySQLVersion         string
	MySQLType            string
	DBInfo               map[string]string
	IsSubdirectory       bool
	MainDomain           string
	CurrentPHPVersion    string
	AvailablePHPVersions []string
	HasPhotos            bool
	App                  web.AppNames
	SSLState, SSLExpires string // see sslState
	Switch               []SiteOption
}

// SiteOption is one entry in a manager's site switcher
type SiteOption struct {
	Name string
	App  string
}

// cmsPage is how the /website dispatcher reads one CMS type, dbInfo is nil for apps without a database
type cmsPage struct {
	name    string
	page    *web.Page
	dbInfo  func(userContext, docroot string) map[string]string
	version func(userContext, docroot string) string
}

var cmsPages = map[string]cmsPage{
	"drupal":           {name: "Drupal", page: loadPage("manager/_cms_app_shared.html", "manager/drupal_app.html"), dbInfo: extractDrupalDatabaseInfo, version: getDrupalVersion},
	"flarum":           {name: "Flarum", page: loadPage("manager/_cms_app_shared.html", "manager/flarum_app.html"), dbInfo: extractFlarumDatabaseInfo, version: getFlarumVersion},
	"sofawiki":         {name: "SofaWiki", page: loadPage("manager/_cms_app_shared.html", "manager/sofawiki_app.html"), dbInfo: nil, version: nil},
	"tinyphotogallery": {name: "TinyPhotoGallery", page: loadPage("manager/_cms_app_shared.html", "manager/tinyphotogallery_app.html"), dbInfo: nil, version: nil},
	"tinyfilemanager":  {name: "TinyFileManager", page: loadPage("manager/_cms_app_shared.html", "manager/tinyfilemanager_app.html"), dbInfo: nil, version: nil},
	"phpbb":            {name: "phpBB", page: loadPage("manager/_cms_app_shared.html", "manager/phpbb_app.html"), dbInfo: extractPhpbbDatabaseInfo, version: getPhpbbVersion},
	"dokuwiki":         {name: "DokuWiki", page: loadPage("manager/_cms_app_shared.html", "manager/dokuwiki_app.html"), dbInfo: nil, version: getDokuwikiVersion},
	"joomla":           {name: "Joomla", page: loadPage("manager/_cms_app_shared.html", "manager/joomla_app.html"), dbInfo: extractJoomlaDatabaseInfo, version: getJoomlaVersion},
	"opencart":         {name: "OpenCart", page: loadPage("manager/_cms_app_shared.html", "manager/opencart_app.html"), dbInfo: extractOpenCartDatabaseInfo, version: getOpenCartVersion},
	"prestashop":       {name: "PrestaShop", page: loadPage("manager/_cms_app_shared.html", "manager/prestashop_app.html"), dbInfo: extractPrestashopDatabaseInfo, version: getPrestashopVersion},
	"nextcloud":        {name: "Nextcloud", page: loadPage("manager/_cms_app_shared.html", "manager/nextcloud_app.html"), dbInfo: extractNextcloudDatabaseInfo, version: getNextcloudVersion},
	"matomo":           {name: "Matomo", page: loadPage("manager/_cms_app_shared.html", "manager/matomo_app.html"), dbInfo: extractMatomoDatabaseInfo, version: getMatomoVersion},
	"moodle":           {name: "Moodle", page: loadPage("manager/_cms_app_shared.html", "manager/moodle_app.html"), dbInfo: extractMoodleDatabaseInfo, version: getMoodleVersion},
	"ojs":              {name: "OJS", page: loadPage("manager/_cms_app_shared.html", "manager/ojs_app.html"), dbInfo: extractOJSDatabaseInfo, version: nil},
	"mediawiki":        {name: "MediaWiki", page: loadPage("manager/_cms_app_shared.html", "manager/mediawiki_app.html"), dbInfo: extractMediaWikiDatabaseInfo, version: getMediaWikiVersion},
}

func renderCMSAppPage(a *appctx.App, w http.ResponseWriter, r *http.Request, cmsType string, data CMSAppPageData) {
	layout, _, err := web.BuildLayoutData(a, w, r, data.CurrentDomain)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	data.LayoutData = layout
	// the classic site page has its own tabs, so its area bar above the heading is left out
	if web.Theme(r) == web.ThemeClassic {
		data.PageTabs = nil
	}
	data.App = web.NewAppNames(cmsType, cmsPages[cmsType].name)
	sort.Sort(sort.Reverse(sort.StringSlice(data.AvailablePHPVersions)))
	if err := cmsPages[cmsType].page.Render(w, http.StatusOK, data); err != nil {
		log.Printf("WEBSITES - %s_app template render error: %v", cmsType, err)
	}
}
