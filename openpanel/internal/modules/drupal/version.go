package drupal

import (
	"strconv"
	"strings"
)

// maxMajor is the newest Drupal release line the installer offers: no stable Drush installs on Drupal 12 (Symfony 8),
// and the login, cache, maintenance and update actions all run drush. Keep in sync with manager/drupal_install.html
const maxMajor = 11

func versionSupported(version string) bool {
	if version == "" || version == "latest" {
		return true
	}
	major, err := strconv.Atoi(strings.SplitN(strings.TrimLeft(version, "^~>=v "), ".", 2)[0])
	return err == nil && major <= maxMajor
}

// projectConstraintFor gives composer the picked version, or the newest one of the supported release line
func projectConstraintFor(version string) string {
	if version == "" || version == "latest" {
		version = "^" + strconv.Itoa(maxMajor)
	}
	return "drupal/recommended-project:" + version
}
