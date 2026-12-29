package drupal

import (
	"regexp"
	"strings"
)

var (
	removeDBNameRE = regexp.MustCompile(`'database'\s*=>\s*'([^']*)'`)
	removeDBUserRE = regexp.MustCompile(`'username'\s*=>\s*'([^']*)'`)
)

// stripPHPCommentLines drops lines starting with *, the examples in settings.php would match before the real values
func stripPHPCommentLines(content string) string {
	var codeLines []string
	for _, line := range strings.Split(content, "\n") {
		if strings.HasPrefix(strings.TrimSpace(line), "*") {
			continue
		}
		codeLines = append(codeLines, line)
	}
	return strings.Join(codeLines, "\n")
}
