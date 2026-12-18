package appinstall

import (
	"encoding/json"
	"net/http"
	"path"
	"path/filepath"
	"sort"
	"strconv"
	"strings"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/auth"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/cmsapp"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

// finds Node apps uploaded by hand, nothing is installed here, the install form does that once the user confirms

const scanHTMLRoot = "/var/www/html"

// scanMaxFolders caps how many folders of one docroot get looked at
const scanMaxFolders = 200

// FoundApp is a Node app on disk that Site Manager doesn't list yet, with what the install form needs to run it
type FoundApp struct {
	Site         string   `json:"site"`
	DomainID     int      `json:"domain_id"`
	Domain       string   `json:"domain"`
	Subdirectory string   `json:"subdirectory"`
	Path         string   `json:"path"`
	Name         string   `json:"name,omitempty"`
	AppType      string   `json:"app_type"`
	Framework    string   `json:"framework"`
	StartupFile  string   `json:"startup_file,omitempty"`
	StartCmd     string   `json:"start_cmd,omitempty"`
	Port         int      `json:"port,omitempty"`
	Version      string   `json:"version,omitempty"`
	Install      bool     `json:"install_dependencies"`
	ServiceName  string   `json:"service_name,omitempty"`
	Notes        []string `json:"notes,omitempty"`
	Blocked      string   `json:"blocked,omitempty"`
	// Built means a finished build is already on disk, so the first start skips npm run build
	Built bool `json:"built"`
}

var scanSkipFolders = map[string]bool{"node_modules": true, "backups": true, "cache": true, "tmp": true, "vendor": true}

// PHP projects keep a package.json for their frontend assets, those aren't Node apps
var scanPHPMarkers = []string{"artisan", "composer.json", "wp-config.php", "index.php"}

// same types the installer treats as a root app that answers every address on the domain
var scanProxiedTypes = map[string]bool{"nodejs": true, "python": true, "ruby": true, "java": true, "dotnet": true, "docker": true}

// findNodeApps checks each docroot and the folders right under it, the only places the install form can point an app at
func findNodeApps(volumeDir string, domains []appctx.Domain, tracked map[string]string, serviceTaken func(string) bool) []FoundApp {
	apps := []FoundApp{}
	docroots := map[string]bool{}
	for _, d := range domains {
		docroots[path.Clean(d.Docroot)] = true
	}
	used := map[string]bool{}

	check := func(d appctx.Domain, sub, hostDir, containerDir string) {
		if !has(hostDir, "package.json") {
			return
		}
		site := d.DomainURL
		if sub != "" {
			site += "/" + sub
		}
		if _, ok := tracked[site]; ok {
			return
		}
		for _, marker := range scanPHPMarkers {
			if has(hostDir, marker) {
				return
			}
		}

		app := FoundApp{Site: site, DomainID: d.DomainID, Domain: d.DomainURL, Subdirectory: sub, Path: containerDir, AppType: "nodejs", Framework: "node"}
		var pkg struct {
			Name string `json:"name"`
		}
		_ = json.Unmarshal([]byte(readSmall(hostDir, "package.json")), &pkg)
		if len(pkg.Name) <= 80 {
			app.Name = pkg.Name
		}

		isGit := has(hostDir, ".git")
		wrap := buildUnlessBuilt
		if isGit {
			wrap = func(build, _ string) string { return buildOnce(build) }
		}
		plan, err := detectNodeWith(hostDir, wrap)
		if err != nil {
			msg := err.Error()
			if i := strings.LastIndexByte(msg, '\n'); i >= 0 {
				msg = msg[i+1:]
			}
			app.Blocked = msg
			apps = append(apps, app)
			return
		}

		app.Framework, app.StartCmd, app.Port, app.Version, app.Install = plan.Framework, plan.StartCmd, plan.Port, plan.Version, plan.Install
		if plan.StartupFile != "" {
			app.StartupFile = containerDir + "/" + strings.TrimPrefix(plan.StartupFile, scanHTMLRoot+"/")
		}
		for _, note := range plan.Notes {
			if !isGit && strings.Contains(note, "commit changed") {
				app.Built = has(hostDir, plan.BuildMarker)
				note = "npm run build runs on the first start only. Use Rebuild after you upload new code."
				if app.Built {
					note = "An existing build was found and will be used. Use Rebuild after you upload new code."
				}
			}
			app.Notes = append(app.Notes, note)
		}

		switch {
		case sub == "" && hasSiteUnder(tracked, d.DomainURL):
			app.Blocked = "This domain has sites in subfolders, an app at the domain root would take over their addresses."
		case sub != "" && scanProxiedTypes[tracked[d.DomainURL]]:
			app.Blocked = "The app at the domain root already answers every address on this domain."
		}

		base := defaultServiceName(d.DomainURL, sub)
		name := base
		for i := 2; (used[name] || serviceTaken(name)) && i < 100; i++ {
			name = base + strconv.Itoa(i)
		}
		used[name] = true
		app.ServiceName = name
		apps = append(apps, app)
	}

	for _, d := range domains {
		docroot := path.Clean(d.Docroot)
		rel, ok := strings.CutPrefix(docroot, scanHTMLRoot+"/")
		if !ok || rel == "" || strings.Contains(rel, "..") {
			continue
		}
		hostRoot := filepath.Join(volumeDir, filepath.FromSlash(rel))
		check(d, "", hostRoot, docroot)

		entries, err := tenantfs.ReadDir(hostRoot)
		if err != nil {
			continue
		}
		looked := 0
		for _, e := range entries {
			name := e.Name()
			// the installer lowercases the subfolder, so a folder with capitals can't be picked there
			if !e.IsDir() || strings.HasPrefix(name, ".") || scanSkipFolders[name] || name != strings.ToLower(name) || !cmsapp.IsValidSubdirectory(name) {
				continue
			}
			// another domain's docroot gets its own turn
			if docroots[docroot+"/"+name] {
				continue
			}
			if looked++; looked > scanMaxFolders {
				break
			}
			check(d, name, filepath.Join(hostRoot, name), docroot+"/"+name)
		}
	}

	sort.Slice(apps, func(i, j int) bool { return apps[i].Site < apps[j].Site })
	return apps
}

func htmlVolumeDir(userContext string) string {
	return "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data"
}

func hasSiteUnder(tracked map[string]string, domain string) bool {
	for site := range tracked {
		if strings.HasPrefix(site, domain+"/") {
			return true
		}
	}
	return false
}

// HandleFoundApps lists Node apps on disk that aren't in Site Manager, ?site= narrows it to one
func HandleFoundApps(a *appctx.App, w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	userID, _ := auth.UserID(r)
	_, userContext, err := injectedContext(a, r)
	if err != nil || userContext == "" {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": "internal error"})
		return
	}
	domains, err := a.AllDomainsForUser(ctx, userID)
	if err != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": "Could not list domains."})
		return
	}

	tracked := map[string]string{}
	rows, err := a.DB.QueryContext(ctx, "SELECT site_name, type FROM sites WHERE domain_id IN (SELECT domain_id FROM domains WHERE user_id = ?)", userID)
	if err != nil {
		web.WriteJSON(w, http.StatusInternalServerError, map[string]string{"error": "Could not list sites."})
		return
	}
	for rows.Next() {
		var site, typ string
		if rows.Scan(&site, &typ) == nil {
			tracked[site] = strings.ToLower(typ)
		}
	}
	_ = rows.Close()

	// same test the installer runs before it adds a service
	compose, _ := tenantfs.ReadFile("/home/" + userContext + "/docker-compose.yml")
	serviceTaken := func(name string) bool { return strings.Contains(string(compose), name+":") }

	apps := findNodeApps(htmlVolumeDir(userContext), domains, tracked, serviceTaken)

	if want := strings.ToLower(strings.Trim(r.URL.Query().Get("site"), "/")); want != "" {
		one := []FoundApp{}
		for _, app := range apps {
			if app.Site == want {
				one = append(one, app)
			}
		}
		apps = one
	}
	web.WriteJSON(w, http.StatusOK, map[string]any{"apps": apps})
}
