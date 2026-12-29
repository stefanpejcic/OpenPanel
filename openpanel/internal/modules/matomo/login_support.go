package matomo

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"path/filepath"
	"regexp"
	"strings"

	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

// generateSecretToken returns a long random hex string used as the login-helper's shared secret (see login_php.go)
func generateSecretToken() string {
	b := make([]byte, 32)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

// matomoCredentials keeps the admin login for auto-login, root-only and outside the webroot, Matomo's form needs the real password
type matomoCredentials struct {
	Login    string `json:"login"`
	Password string `json:"password"`
	Token    string `json:"token"`
}

func credentialsPath(selectedDomain string) string {
	safe := strings.NewReplacer("/", "__", " ", "_").Replace(selectedDomain)
	return filepath.Join("/etc/openpanel/matomo/credentials", safe+".json")
}

func saveMatomoCredentials(selectedDomain, login, password string) (matomoCredentials, error) {
	creds := matomoCredentials{Login: login, Password: password, Token: generateSecretToken()}
	dir := filepath.Dir(credentialsPath(selectedDomain))
	if err := tenantfs.MkdirAll(dir, 0o700); err != nil {
		return creds, err
	}
	b, err := json.Marshal(creds)
	if err != nil {
		return creds, err
	}
	return creds, tenantfs.WriteFile(credentialsPath(selectedDomain), b, 0o600)
}

func loadMatomoCredentials(selectedDomain string) (matomoCredentials, error) {
	var creds matomoCredentials
	b, err := tenantfs.ReadFile(credentialsPath(selectedDomain))
	if err != nil {
		return creds, err
	}
	err = json.Unmarshal(b, &creds)
	return creds, err
}

func removeMatomoCredentials(selectedDomain string) {
	_ = tenantfs.Remove(credentialsPath(selectedDomain))
}

var (
	matomoDBNameRE   = regexp.MustCompile(`(?m)^dbname\s*=\s*"([^"]*)"`)
	matomoDBPrefixRE = regexp.MustCompile(`(?m)^tables_prefix\s*=\s*"([^"]*)"`)
)

// extractMatomoDatabaseInfoForBackup reads the database settings from config.ini.php
func extractMatomoDatabaseInfoForBackup(userContext, docroot string) map[string]string {
	const wwwPrefix = "/var/www/html/"
	if !strings.HasPrefix(docroot, wwwPrefix) {
		return map[string]string{"error": "invalid docroot"}
	}
	mappedDir := "/home/" + userContext + "/docker-data/volumes/" + userContext + "_html_data/_data/" + strings.TrimPrefix(docroot, wwwPrefix)
	content, err := tenantfs.ReadFile(filepath.Join(mappedDir, "config", "config.ini.php"))
	if err != nil {
		return map[string]string{"error": "config/config.ini.php not found"}
	}
	text := string(content)

	nameMatch := matomoDBNameRE.FindStringSubmatch(text)
	if nameMatch == nil {
		return map[string]string{"error": "No database information found in config/config.ini.php"}
	}
	info := map[string]string{"database_name": nameMatch[1], "database_prefix": "matomo_"}
	if prefixMatch := matomoDBPrefixRE.FindStringSubmatch(text); prefixMatch != nil {
		info["database_prefix"] = prefixMatch[1]
	}
	return info
}
