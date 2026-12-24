package explain

import (
	"net/url"
	"slices"
	"strings"
)

// Hint is one thing to do about a failure. The rules only name the action, the routes and pages are here, so a line in the rules file can't send an agent to a route of its choice.
type Hint struct {
	Action string `json:"action"`
	Label  string `json:"label"`
	Steps  []Step `json:"steps,omitempty"`
	Page   string `json:"page,omitempty"`
}

// Step is one API call, a null in Body is for the caller to fill in
type Step struct {
	API  string         `json:"api"`
	Body map[string]any `json:"body,omitempty"`
}

// App is what the hints need to know about the app
type App struct {
	// Site is example.com or example.com/blog
	Site string
	// RepoURL is empty for an app that wasn't deployed from git
	RepoURL string
	// InstallsDeps is true when dependencies are already installed on every start
	InstallsDeps bool
	// Keep are settings a new deploy of the app should get again: version, mem_limit, cpu_limit
	Keep map[string]string
	// NotInstalled is an install that failed, the panel has removed the app again
	NotInstalled bool
	// Allowed says if the caller may use a feature
	Allowed func(feature string) bool
}

type action struct {
	label string
	steps func(app App) []Step
	// tab is the tab of the app's page, page any other page
	tab, page string
	feature   string
}

var actions = map[string]action{
	"raise_memory_limit": {label: "Raise the memory limit", tab: "options", steps: setting("ram", "mem_limit")},
	"change_version":     {label: "Change the version", tab: "options", steps: setting("version", "version")},
	// the start command is written into the compose file at install, PATCH /api/pm2 can't change it
	"change_start_command": {label: "Change the startup command", tab: "options", steps: redeploy("start_cmd", nil)},
	"install_dependencies": {label: "Install packages before startup", tab: "options", steps: redeploy("install_dependencies", true)},
	"set_env_var":          {label: "Set environment variables", tab: "envvars"},
	"fix_code_and_restart": {label: "Fix the code and restart", steps: func(app App) []Step {
		if app.NotInstalled {
			return []Step{{API: "POST /api/deploy"}}
		}
		return []Step{restart(app)}
	}},
	"free_disk_space": {label: "See what uses disk space", page: "/disk-usage/", feature: "disk_usage", steps: func(App) []Step {
		return []Step{{API: "GET /api/disk-usage"}}
	}},
}

func restart(app App) Step { return Step{API: "POST /api/pm2/" + app.Site + "/restart"} }

// setting changes one setting of an installed app, or gives it to the next deploy
func setting(field, deployField string) func(App) []Step {
	return func(app App) []Step {
		if app.NotInstalled {
			return []Step{{API: "POST /api/deploy", Body: map[string]any{deployField: nil}}}
		}
		return []Step{{API: "PATCH /api/pm2/" + app.Site, Body: map[string]any{field: nil}}, restart(app)}
	}
}

// redeploy is for what can't be changed on an installed app
func redeploy(field string, value any) func(App) []Step {
	return func(app App) []Step {
		body := map[string]any{field: value}
		if app.NotInstalled {
			return []Step{{API: "POST /api/deploy", Body: body}}
		}
		if app.RepoURL == "" {
			return nil
		}
		domain, subdirectory, _ := strings.Cut(app.Site, "/")
		for name, value := range app.Keep {
			if _, set := body[name]; !set {
				body[name] = value
			}
		}
		body["repo_url"], body["domain"] = nil, domain
		// a token in the address isn't repeated
		if u, err := url.Parse(app.RepoURL); err == nil && u.User == nil {
			body["repo_url"] = app.RepoURL
		}
		if subdirectory != "" {
			body["subdirectory"] = subdirectory
		}
		return []Step{{API: "DELETE /api/pm2/" + app.Site}, {API: "POST /api/deploy", Body: body}}
	}
}

// Hints are the finding's actions for this app, without the ones that can't help it
func (f *Finding) Hints(app App) []Hint {
	hints := []Hint{}
	for _, name := range f.Actions {
		act, ok := actions[name]
		if !ok || (act.feature != "" && app.Allowed != nil && !app.Allowed(act.feature)) {
			continue
		}
		if name == "install_dependencies" && app.InstallsDeps {
			continue
		}
		h := Hint{Action: name, Label: act.label, Page: act.page}
		if act.steps != nil {
			h.Steps = act.steps(app)
		}
		if act.tab != "" && !app.NotInstalled {
			h.Page = "/website?domain=" + url.QueryEscape(app.Site) + "&tab=" + act.tab
		}
		if len(h.Steps) == 0 && h.Page == "" {
			continue
		}
		hints = append(hints, h)
	}
	return hints
}

// ActionNames are the actions a rule can use
func ActionNames() []string {
	names := make([]string, 0, len(actions))
	for name := range actions {
		names = append(names, name)
	}
	slices.Sort(names)
	return names
}
