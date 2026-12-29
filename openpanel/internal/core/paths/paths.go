// Package paths makes sure a user-supplied path can't escape their home dir. Security-critical, be careful changing this.
package paths

import (
	"errors"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strings"
)

// Error is returned when SecureUserPath rejects a path.
type Error struct {
	Code    int
	Message string
}

func (e *Error) Error() string { return e.Message }

func abort(code int, message string) error {
	return &Error{Code: code, Message: message}
}

var controlCharsRE = regexp.MustCompile(`[\x00-\x1f\x7f-\x9f<>:"|?*]`)

// dangerousPatterns are blocked substrings, checked against the lowercased path.
var dangerousPatterns = []string{
	"..", "/..", "\\..", "../", "..\\",
	"%2e%2e", "%252e%252e", "..%2f", "..%5c",
	"…..", "..%c0%af", "..%c1%9c",
}

// homeVolumeOverride lets tests point HOME at a temp dir instead of the real /home.
var homeVolumeOverride string

// htmlRootOverride is the same thing but for the HTML root.
var htmlRootOverride string

// baseDir resolves "HOME" or "HTML" to the user's root dir. A missing HOME volume is a 404, not a 403 - it just isn't provisioned yet.
func baseDir(kind, context string) (string, error) {
	switch strings.ToUpper(kind) {
	case "HTML":
		htmlRoot := htmlRootOverride
		if htmlRoot == "" {
			htmlRoot = "/var/www/html"
		}
		// non-strict since this dir might not exist yet
		return filepath.Join(htmlRoot, context), nil
	case "HOME":
		var dir string
		if homeVolumeOverride != "" {
			dir = filepath.Join(homeVolumeOverride, context)
		} else {
			dir = "/home/" + context + "/docker-data/volumes/" + context + "_html_data/_data"
		}
		resolved, err := evalDir(dir)
		if err != nil {
			return "", abort(404, "Volume is not yet created. Please add a domain name first.")
		}
		return resolved, nil
	default:
		return "", abort(403, "Invalid base directory")
	}
}

// splitUserPath runs the lexical checks on a user-supplied path and returns its non-empty parts
func splitUserPath(userInputPath string) ([]string, error) {
	return splitPath(userInputPath, 200)
}

func splitPath(userInputPath string, maxPathLength int) ([]string, error) {
	if len(userInputPath) > maxPathLength {
		return nil, abort(403, "Path too long")
	}

	var parts []string
	for _, part := range strings.Split(strings.ReplaceAll(userInputPath, "\\", "/"), "/") {
		if part == "" || part == "." {
			continue
		}
		if controlCharsRE.MatchString(part) {
			return nil, abort(403, "Invalid characters in filename")
		}
		parts = append(parts, part)
	}

	lowered := strings.ToLower(userInputPath)
	for _, pattern := range dangerousPatterns {
		if strings.Contains(lowered, pattern) {
			return nil, abort(403, "Suspicious path pattern detected")
		}
	}
	return parts, nil
}

// SecureUserPath resolves a user path inside HOME/HTML, blocking traversal and symlink escapes. The returned string is only safe to show or check, anything that opens or writes it as root should go through OpenUserRoot instead
func SecureUserPath(base, context, userInputPath string, checkExists bool) (string, error) {
	if context == "" || strings.ContainsAny(context, "/\\") {
		return "", abort(403, "Invalid context")
	}

	userHome, err := baseDir(base, context)
	if err != nil {
		return "", err
	}

	if userInputPath == "" {
		// HOME always exists here, this fallback is really just for HTML
		if filepath.Base(userHome) == context {
			if _, statErr := os.Stat(userHome); statErr != nil {
				return filepath.EvalSymlinks("/var/www/html")
			}
		}
		resolved, err := EvalSymlinks(userHome)
		if err != nil {
			return "", abort(404, "User root directory not found")
		}
		return resolved, nil
	}

	nonEmptyParts, err := splitUserPath(userInputPath)
	if err != nil {
		return "", err
	}

	// walk the path and reject any symlink along the way, even if the end result would land inside userHome anyway
	current := userHome
	for _, part := range nonEmptyParts {
		current = filepath.Join(current, part)
		if info, statErr := lstatAny(current); statErr == nil && info.Mode()&os.ModeSymlink != 0 {
			return "", abort(403, "Symlinks are not allowed")
		}
	}

	targetPath := filepath.Join(append([]string{userHome}, nonEmptyParts...)...)

	var resolvedTarget string
	if checkExists {
		resolvedTarget, err = EvalSymlinks(targetPath)
		if err != nil {
			return "", abort(404, "Not found")
		}
	} else {
		resolvedTarget, err = resolveNonStrict(targetPath)
		if err != nil {
			return "", abort(403, "Forbidden")
		}
	}

	if resolvedTarget != userHome && !isWithin(userHome, resolvedTarget) {
		return "", abort(403, "Path traversal or symlink escape detected")
	}

	if checkExists {
		// through the account's agent: the panel itself can't walk into a home
		if _, statErr := statAny(resolvedTarget); statErr != nil {
			return "", abort(404, "File or directory not found")
		}
	}

	return resolvedTarget, nil
}

// ErrNotSymlink is returned by RemoveUserSymlink when the target exists but isn't a symlink.
var ErrNotSymlink = errors.New("not a symlink")

// RemoveUserSymlink unlinks a symlink inside HOME/HTML without ever following it, the parent chain still can't contain symlinks.
func RemoveUserSymlink(base, context, userInputPath string) (string, error) {
	if len(userInputPath) > 200 {
		return "", abort(403, "Path too long")
	}
	lowered := strings.ToLower(userInputPath)
	for _, pattern := range dangerousPatterns {
		if strings.Contains(lowered, pattern) {
			return "", abort(403, "Suspicious path pattern detected")
		}
	}

	dir, name := path.Split(strings.Trim(strings.ReplaceAll(userInputPath, "\\", "/"), "/"))
	if name == "" || name == "." || controlCharsRE.MatchString(name) {
		return "", abort(403, "Invalid path")
	}

	userHome, err := SecureUserPath(base, context, "", false)
	if err != nil {
		return "", err
	}
	parent, err := SecureUserPath(base, context, dir, true)
	if err != nil {
		return "", err
	}
	rel, err := filepath.Rel(userHome, filepath.Join(parent, name))
	if err != nil || rel == "." || strings.HasPrefix(rel, "..") {
		return "", abort(403, "Path traversal or symlink escape detected")
	}

	// os.Root keeps every op inside userHome even if something gets swapped under us mid-request
	root, err := OpenRoot(userHome)
	if err != nil {
		return "", abort(404, "User root directory not found")
	}
	defer root.Close()

	info, err := root.Lstat(rel)
	if err != nil {
		return "", abort(404, "File or directory not found")
	}
	if info.Mode()&os.ModeSymlink == 0 {
		return "", ErrNotSymlink
	}
	if err := root.Remove(rel); err != nil {
		return "", err
	}
	return filepath.Join(userHome, rel), nil
}

// isWithin reports whether target is a strict descendant of home.
func isWithin(home, target string) bool {
	rel, err := filepath.Rel(home, target)
	if err != nil {
		return false
	}
	return rel != "." && !strings.HasPrefix(rel, ".."+string(filepath.Separator)) && rel != ".."
}

// resolveNonStrict resolves symlinks as far as the path actually exists, then just appends what's left.
func resolveNonStrict(path string) (string, error) {
	clean := filepath.Clean(path)
	if resolved, err := EvalSymlinks(clean); err == nil {
		return resolved, nil
	}

	dir, base := filepath.Split(clean)
	dir = strings.TrimSuffix(dir, string(filepath.Separator))
	if dir == "" || dir == clean {
		return clean, nil
	}
	resolvedDir, err := resolveNonStrict(dir)
	if err != nil {
		return "", err
	}
	return filepath.Join(resolvedDir, base), nil
}

// SetHomeVolumeForTest points HOME lookups at dir for other packages' tests, call the returned func to undo
func SetHomeVolumeForTest(dir string) func() {
	old := homeVolumeOverride
	homeVolumeOverride = dir
	return func() { homeVolumeOverride = old }
}

var subdirPartRE = regexp.MustCompile(`^[A-Za-z0-9._-]+$`)

// CleanSubdir checks a subfolder someone picked for an install or clone, "" means the docroot itself and anything with .. is refused
func CleanSubdir(s string) (string, error) {
	s = strings.Trim(strings.TrimSpace(s), "/")
	if s == "" {
		return "", nil
	}
	if len(s) > 200 {
		return "", abort(400, "Subdirectory is too long")
	}
	for _, part := range strings.Split(s, "/") {
		if part == "" || part == "." || part == ".." || !subdirPartRE.MatchString(part) {
			return "", abort(400, "Invalid subdirectory: only letters, numbers, dots, dashes and underscores are allowed")
		}
	}
	return s, nil
}
