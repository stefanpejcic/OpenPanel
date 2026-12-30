package dashboard

import (
	"net/http"
	"sort"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/appkit"
	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/aiassistant"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/autoinstaller"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/git"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// QuickTile is one choice in the New website form
type QuickTile struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	Href string `json:"href"`
	Btn  string `json:"btn"`
	// Icon is for the row of a site being installed, only Direct apps get one
	Icon string `json:"icon,omitempty"`
	// Versions is where the browser gets the list, the same place the install form uses
	Versions string `json:"versions,omitempty"`
	// Direct apps install from the dashboard, others open their form filled in
	Direct bool `json:"direct,omitempty"`
}

type quickDomain struct {
	ID   int    `json:"id"`
	Name string `json:"name"`
	Root string `json:"root"`
	PHP  string `json:"php"`
}

// quickState is what changes while the page is open, also served at /dashboard/quick.json
type quickState struct {
	Domains []quickDomain     `json:"domains"`
	Sites   map[string]string `json:"sites"`
	Running []string          `json:"running"`
}

// QuickForms is everything the short forms on the dashboard need
type QuickForms struct {
	quickState
	Tiles    []QuickTile         `json:"tiles"`
	Kind     string              `json:"kind"`
	Links    []DashboardListLink `json:"links"`
	Accounts []git.AccountView   `json:"accounts"`
	Docroot  bool                `json:"docroot"`
	PHP      bool                `json:"php"`
	// AI is the panel's own assistant, MCP lets the user connect another one
	AI  bool `json:"ai"`
	MCP bool `json:"mcp"`
	// QuickFull and SitesFull are set at the plan limit, SitesLeft and QuickLeft are -1 without one
	QuickFull bool              `json:"quickFull"`
	SitesFull bool              `json:"sitesFull"`
	QuickLeft int               `json:"quickLeft"`
	SitesLeft int               `json:"sitesLeft"`
	T         map[string]string `json:"t"`
}

// GitConnected and Dock are for the template
func (q QuickForms) GitConnected() bool { return len(q.Accounts) > 0 }

const quickTiles = 3

// quickButton is the text of the submit button, all from the install forms
func quickButton(t i18n.Translator, id, name string) string {
	switch id {
	case "website-builder":
		return t.Get("Create website")
	case "nodejs":
		return t.Get("Set up Node.js application")
	case "python":
		return t.Get("Set up Python application")
	case "php":
		return t.Get("Set up PHP application")
	case "ruby":
		return t.Get("Set up Ruby application")
	case "java":
		return t.Get("Set up Java application")
	case "dotnet":
		return t.Get("Set up .NET application")
	}
	return t.Get("Install %(name)s", "name", name)
}

var quickVersions = map[string]string{
	"wordpress": "https://api.wordpress.org/core/stable-check/1.0/", "joomla": "/joomla/versions",
	"nodejs": "/docker/tags/nodejs", "python": "/docker/tags/python",
}

var quickDirect = map[string]string{"wordpress": "ri-wordpress-line", "website-builder": "ri-layout-line"}

// newQuickTiles has the apps the user has most sites of first, Git and the assistant keep their places at the end
func newQuickTiles(t i18n.Translator, allowed map[string]bool, types []string, ai bool) []QuickTile {
	room := quickTiles
	if allowed["git"] {
		room--
	}
	if ai {
		room--
	}
	apps := autoinstaller.SiteApps(allowed, types)
	sort.SliceStable(apps, func(i, j int) bool { return apps[i].Sites > apps[j].Sites })
	var out []QuickTile
	for _, ap := range firstN(apps, room) {
		icon := quickDirect[ap.ID]
		out = append(out, QuickTile{ID: ap.ID, Name: t.Get(ap.Name), Href: ap.Href, Btn: quickButton(t, ap.ID, ap.Name), Icon: icon, Versions: quickVersions[ap.ID], Direct: icon != ""})
	}
	if allowed["git"] {
		out = append(out, QuickTile{ID: "git", Name: "Git", Href: "/git", Btn: t.Get("Add repository")})
	}
	if ai {
		out = append(out, QuickTile{ID: "ai", Name: t.Get("AI Assistant")})
	}
	return out
}

func newQuickState(username string, domains []appctx.Domain, sites []UserWebsite) quickState {
	st := quickState{Domains: []quickDomain{}, Sites: map[string]string{}, Running: []string{}}
	for _, d := range domains {
		// a Tor address or a panel alias can't have an app
		if strings.HasSuffix(d.DomainURL, ".onion") {
			continue
		}
		st.Domains = append(st.Domains, quickDomain{d.DomainID, d.DomainURL, d.Docroot, d.PHPVersion})
	}
	for _, s := range sites {
		st.Sites[strings.ToLower(s.SiteName)] = s.Type
	}
	for _, target := range appkit.RunningInstalls(username) {
		// a lock on a site that's already there is an update
		if _, ok := st.Sites[target]; !ok && target != "" && !strings.HasPrefix(target, "id:") {
			st.Running = append(st.Running, target)
		}
	}
	return st
}

// left is how many more the plan takes, -1 without a limit
func left(limit, used int) int {
	if limit <= 0 {
		return -1
	}
	return max(0, limit-used)
}

// buildQuick is nil when the plan has nothing to add from the dashboard
func buildQuick(a *appctx.App, d DashboardPageData, domains []appctx.Domain, sites []UserWebsite, userContext string) *QuickForms {
	allowed := d.UserAllowed
	q := &QuickForms{
		quickState: newQuickState(d.CurrentUsername, domains, sites),
		Docroot:    allowed["docroot"], PHP: allowed["php"],
		SitesFull: d.SitesFull(), SitesLeft: left(d.WebsitesLimit, d.UserWebsitesCount), QuickLeft: -1,
		Links: []DashboardListLink{}, Accounts: []git.AccountView{}, T: quickTexts(d.T),
	}
	if allowed["autoinstaller"] && d.ShowSites {
		q.AI = allowed["ai_assistant"] && aiassistant.LoadSettings(a.Config).CanMakeChanges()
		q.MCP = allowed["mcp"] && allowed["api"]
		types := make([]string, len(sites))
		for i, s := range sites {
			types[i] = s.Type
		}
		q.Tiles = newQuickTiles(d.T, allowed, types, q.AI || q.MCP)
		if allowed["git"] {
			q.Accounts = git.ConnectedAccounts(userContext)
		}
	}
	if l := d.AltList; l != nil && !d.ShowSites {
		q.Kind = l.Kind
		if l.CanCreate() {
			q.Links = append(q.Links, l.NewRow.Links...)
		}
		switch l.Kind {
		case "emails":
			q.QuickLeft = left(d.EmailLimit, d.EmailCount)
		case "databases":
			q.QuickLeft = left(d.DBLimit, d.DBUsage)
		case "ftp":
			q.QuickLeft = left(d.FTPLimit, d.FTPCount)
		}
		q.QuickFull = q.QuickLeft == 0
	}
	if !allowed["domains"] && len(q.Tiles) == 0 && (d.AltList == nil || !d.AltList.CanCreate()) {
		return nil
	}
	return q
}

// QuickFullTitle says why the button is off
func (d DashboardPageData) QuickFullTitle() string {
	switch d.Quick.Kind {
	case "emails":
		return "Error: reached max number of email accounts on the hosting plan."
	case "databases":
		return "You have reached the maximum number of databases allowed on your plan."
	}
	return "FTP limit"
}

// quickTexts are all in the translations already, the pages these forms stand in for use them
func quickTexts(t i18n.Translator) map[string]string {
	return map[string]string{
		"invalidDomain": t.Get("Invalid domain."), "taken": t.Get("Already on this account"), "adding": t.Get("Adding domain"), "added": t.Get("added successfully."),
		"docroot": t.Get("Invalid document root. It must be a path inside /var/www/html/."), "addFailed": t.Get("Error adding domain name"),
		"select": t.Get("Select a domain"), "notFound": t.Get("Domain not found."), "badSub": t.Get("Invalid subdirectory."), "inProgress": t.Get("Install in progress for"),
		"hasSite": t.Get("A website is already installed at %(target)s. Pick another domain or a new subfolder.", "target", "{target}"),
		"loading": t.Get("Loading versions..."), "noVersions": t.Get("Error fetching versions"), "latest": t.Get("latest"), "pickRepo": t.Get("Pick a repository"), "loadingRepos": t.Get("Loading..."),
		"installing": t.Get("Installing"), "active": t.Get("Active"), "failed": t.Get("Failed"), "running": t.Get("Running"), "creating": t.Get("Creating..."),
		"lost": t.Get("Connection lost during installation."), "stopped": t.Get("The install stopped before it finished."), "netError": t.Get("A network error occurred. Please try again."),
		"wpDownload": t.Get("Downloading WordPress archive"), "wpExtract": t.Get("Extracting files to document root"), "wpDB": t.Get("Creating database & MySQL user"), "wpTables": t.Get("Importing tables into database"), "perms": t.Get("Setting file permissions & ownership"), "files": t.Get("Creating files"),
		"wpDone": t.Get("WordPress is installed"), "siteDone": t.Get("Added to Site Manager."), "loginFailed": t.Get("Failed to generate auto-login link."),
		"copy": t.Get("Copy"), "username": t.Get("Username"), "password": t.Get("Password"), "path": t.Get("Path (folder)"), "dbName": t.Get("Database name"), "dbUser": t.Get("Database user"),
		"pwLength": t.Get("Password must be between 8 and 30 characters."), "pwWeak": t.Get("Password does not meet the required strength."),
		"name31": t.Get("Only letters, numbers, and underscores are allowed (1-31 characters)."), "name63": t.Get("Only letters, numbers, and underscores are allowed (1-63 characters)."),
		"emailUser": t.Get("Username can only contain letters, numbers, and . _ % + - (no @)."), "emailTaken": t.Get("%(email)s already exists. Pick another username or domain.", "email", "{email}"),
		"ftpUser": t.Get("FTP username not provided."), "ftpPath": t.Get("The FTP path must start with %(real_path)s", "real_path", "/var/www/html"),
		"dbNeeded": t.Get("Database name is required."), "dbTaken": t.Get("A database with this name already exists."),
		"image": t.Get("Enter a valid image, for example nginx:latest or ghcr.io/owner/app:1.0."), "letter": t.Get("Must start with a letter."), "short": t.Get("Must be at least 3 characters."), "nameTaken": t.Get("A service with this name already exists."),
		"validate": t.Get("Validating container details"), "save": t.Get("Saving container to docker-compose.yml"), "pull": t.Get("Downloading image"), "start": t.Get("Starting container"),
		"terminal": t.Get("Run in a terminal."), "codex": t.Get("Add to ~/.codex/config.toml."), "cursor": t.Get("Add to ~/.cursor/mcp.json, or .cursor/mcp.json in a project."), "vscode": t.Get("Add to .vscode/mcp.json in your project."),
		"desktop": t.Get("Add to the mcpServers section of claude_desktop_config.json and restart Claude Desktop. It runs mcp-remote through npx, so Node.js has to be installed."),
	}
}

// handleQuickState answers without the 30s site cache, a site that just finished has to be in it
func handleQuickState(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, username, _, err := auth.Injected(a, r)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	domains, err := a.AllDomainsForUser(ctx, userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	sites, err := queryUserWebsites(ctx, a, userID)
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	web.WriteJSON(w, http.StatusOK, newQuickState(username, domains, sites))
}
