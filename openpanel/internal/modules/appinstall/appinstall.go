// Package appinstall handles the near-identical Python, NodeJS, and Ruby app install flows (generate a docker-compose entry from a shared template, start the container, wire a reverse-proxy into the vhost config), plus the always-on helper routes the install forms use. The three types differ only in a handful of string constants, captured as a Kind.
package appinstall

import (
	stdpath "path"
	"regexp"
	"strconv"
	"strings"

	"gist.github.com/stefanpejcic/openpanel/internal/core/appdeploy"
	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

// Kind captures every point where the Python, NodeJS, and Ruby install flows diverge. The values themselves live in nodejs.go/python.go/ruby.go, one file per type; the rest of the package works the same regardless of which Kind it's handed.
type Kind struct {
	AppType        string // "python" | "nodejs" | "ruby", used in URLs and the compose template filename
	DisplayAppType string // "Python" | "NodeJS" | "Ruby", stored in sites.type and shown in messages
	Name           string // shown in messages when the stored type isn't the product name, e.g. ".NET" for "DotNet"
	PyOrNode       string // "PY" | "NODE" | "RUBY", the env-var/compose-template placeholder infix
	Title          string // page title / DISPLAY_APP_TYPE-based heading

	InstallToken       string // e.g. "npm install", "pip install -r requirements.txt", "bundle install"
	InstallCmd         string // what actually runs when it differs from InstallToken, which stays as-is to match the compose template
	RunToken           string // e.g. "node", "python", "ruby"
	DefaultStartupFile string // e.g. "index.js", "app.py", "app.rb"

	// Simple marks a Kind with no startup-file/package-manager/git-deploy concept at all (currently only n8n) - it runs its own fixed entrypoint. install.go skips buildAppRunCommand's command substitution for it (the vendored template has no nested-command placeholder to replace), and pm2.go's Update tab uses the reduced validatePM2SettingsSimple/applyPM2SettingsSimple path instead of rewriting the compose service's command.
	Simple bool
	// DataVolume marks a Kind that needs its own dedicated named volume (currently only n8n, for its ~/.n8n data dir) instead of sharing the account's html_data volume - install.go declares "{service}_data" under the compose file's top-level volumes: section, and pm2.go's delete flow removes it again.
	DataVolume bool
	// NeedsWebSocket marks a Kind whose app depends on a WebSocket connection back through the reverse proxy (currently only n8n, for its real-time editor push channel) - editApacheConfig/editNginxConfig add the extra upgrade directives this needs. Plain HTTP API apps (nodejs/python/ruby/java) don't need this.
	NeedsWebSocket bool
}

// kindsByAppType resolves a sites.type value (lowercase) to its Kind, replacing what used to be a repeated switch statement at every PM2 call site
var kindsByAppType = map[string]Kind{
	NodeJS.AppType: NodeJS,
	Python.AppType: Python,
	Ruby.AppType:   Ruby,
	Java.AppType:   Java,
	DotNet.AppType: DotNet,
}

// runtimeFeatures open the app API and deploy, a caller needs at least one of them and then the one of the app it touches
var runtimeFeatures = []string{NodeJS.AppType, Python.AppType, Ruby.AppType, Java.AppType, DotNet.AppType}

// label is the name used in install messages and the activity log
func (k Kind) label() string {
	if k.Name != "" {
		return k.Name
	}
	return k.DisplayAppType
}

// kindByAppType looks up a Kind by its lowercase sites.type value.
func kindByAppType(appType string) (Kind, bool) {
	kind, ok := kindsByAppType[strings.ToLower(appType)]
	return kind, ok
}

var validServiceNameRE = regexp.MustCompile(`^[a-zA-Z0-9_-]+$`)

// isValidServiceName is deliberately looser than docker.IsValidServiceName's stricter lowercase-only regex - both python and nodejs share this looser rule
func isValidServiceName(name string) bool {
	return validServiceNameRE.MatchString(name)
}

// versionRE accepts plain dotted-numeric tags ("3.3.6", "18", "8.0") used by ruby/python/nodejs/dotnet, plus the "_NN"/"-jdk-jammy" suffixes eclipse-temurin's Java tags always carry (see shared.go's javaCleanTagRE)
var versionRE = regexp.MustCompile(`^[0-9]+(\.[0-9]+)*(_[0-9]+)?(-jdk-jammy)?$`)

func isValidVersion(version string) bool {
	return versionRE.MatchString(version)
}

// noPathTraversal normalizes the path (resolving "." and "..") then requires it lands under /var/www/html/
func noPathTraversal(p string) bool {
	if strings.ContainsAny(p, "\n\r") {
		return false
	}
	cleaned := stdpath.Clean(p)
	if !strings.HasPrefix(cleaned, "/var/www/html/") {
		return false
	}
	for _, part := range strings.Split(cleaned, "/") {
		if part == ".." {
			return false
		}
	}
	return true
}

// isValidStartupFile is shared between all app types: accepts .py, .js, .rb, .java or .dll regardless of which install form submitted it
func isValidStartupFile(path string) bool {
	if !noPathTraversal(path) {
		return false
	}
	return strings.HasSuffix(path, ".py") || strings.HasSuffix(path, ".js") || strings.HasSuffix(path, ".rb") || strings.HasSuffix(path, ".java") || strings.HasSuffix(path, ".dll")
}

func isValidCustomCommand(cmd string) bool {
	if strings.Contains(cmd, "..") {
		return false
	}
	return !strings.ContainsAny(cmd, "\n\r")
}

// isValidGitURL is deliberately restrictive - the URL ends up single-quoted in the container's startup shell command (buildAppRunCommand), so a quote would break out of it, and only https:// is supported since there's no SSH deploy-key setup. Empty is valid (git deploy is optional).
func isValidGitURL(url string) bool {
	if url == "" {
		return true
	}
	if len(url) > 500 {
		return false
	}
	if !strings.HasPrefix(url, "https://") {
		return false
	}
	return !strings.ContainsAny(url, "'\n\r \t")
}

// isValidRequirements accepts only "" (No) or "1" (Yes).
func isValidRequirements(req string) bool {
	return req == "" || req == "1"
}

// isValidWorkdir is a direct alias of noPathTraversal().
func isValidWorkdir(path string) bool {
	return noPathTraversal(path)
}

func isPositiveNumber(value string) bool {
	v, err := strconv.ParseFloat(value, 64)
	return err == nil && v > 0
}

// getValidatedFloat returns a positive float, or the parsed default (assumed valid - every call site passes a literal like "1.0")
func getValidatedFloat(value, def string) float64 {
	if v, err := strconv.ParseFloat(value, 64); err == nil && v > 0 {
		return v
	}
	d, _ := strconv.ParseFloat(def, 64)
	return d
}

// getValidatedInt returns a positive int, or the parsed default (assumed valid - every call site passes a literal like "100")
func getValidatedInt(value, def string) int {
	if v, err := strconv.Atoi(value); err == nil && v > 0 {
		return v
	}
	d, _ := strconv.Atoi(def)
	return d
}

// gitBootstrapCmd returns the shell snippet that makes sure `git` is on PATH (the official node/python images don't include it), then fetches the repo's default branch and hard-resets the working tree to it every time the container starts (see appdeploy.StartCheck for when it doesn't) - gitURL is already validated by isValidGitURL so single-quoting it is safe. Avoids `git clone` (refuses a non-empty directory) and `git pull` (needs upstream tracking info reset --hard FETCH_HEAD doesn't set up); the remote is set on every start since the folder can come with a .git of another repo, or of a parent folder's site that must stay as it is, and `fetch origin HEAD` resolves the default branch without naming it.
func gitBootstrapCmd(gitURL string) string {
	if gitURL == "" {
		return ""
	}
	return "(command -v git >/dev/null 2>&1 || (apt-get update -qq && apt-get install -y -qq git)) && " +
		"(test -e .git || git init -q) && " +
		"(git remote set-url origin '" + gitURL + "' 2>/dev/null || git remote add origin '" + gitURL + "') && " +
		appdeploy.StartCheck + " && "
}

// buildAppRunCommand assembles the container's startup shell command from kind's install/run tokens - the algorithm is identical across all three types, only the tokens differ
func buildAppRunCommand(kind Kind, requirements, customCmd, startupFile, gitURL string) string {
	var installCmd string
	if requirements == "1" {
		installCmd = kind.InstallToken + " && "
		if kind.InstallCmd != "" {
			installCmd = kind.InstallCmd + " && "
		}
	}

	defaultRun := kind.RunToken + " " + kind.DefaultStartupFile
	if startupFile != "" {
		defaultRun = kind.RunToken + " " + startupFile
	}

	runCmd := customCmd
	if runCmd == "" {
		runCmd = defaultRun
	}
	return gitBootstrapCmd(gitURL) + installCmd + runCmd
}

// normalizeRequirements maps common truthy strings to "1", everything else to ""
func normalizeRequirements(raw string) string {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "1", "on", "true", "yes":
		return "1"
	default:
		return ""
	}
}

// fileExists checks the small paths this package cares about (backup files during the install's rollback path)
func fileExists(path string) bool {
	_, err := tenantfs.Stat(path)
	return err == nil
}
