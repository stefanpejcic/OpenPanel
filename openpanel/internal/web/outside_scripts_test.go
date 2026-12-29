package web

import (
	"io/fs"
	"os"
	"regexp"
	"strings"
	"testing"
)

var outsideAsset = regexp.MustCompile(`(?i)(<script[^>]+src|<link[^>]+href|<img[^>]+src|import[^"'\n]*from|import\(|\.src)\s*=?\s*["'\x60](https?:)?//([^/"'\x60]+)[^"'\x60]*["'\x60]`)

// a page may only load captcha scripts from outside, everything else ships with the panel
func TestPagesLoadNothingFromOutside(t *testing.T) {
	check := func(name string, raw []byte) {
		for _, m := range outsideAsset.FindAllStringSubmatch(string(raw), -1) {
			if strings.HasPrefix(strings.ToLower(m[0]), "<link") && !strings.Contains(m[0], "stylesheet") {
				continue
			}
			switch m[3] {
			case "www.google.com", "www.recaptcha.net", "challenges.cloudflare.com":
			default:
				t.Errorf("%s loads %s", name, m[0])
			}
		}
	}
	n := 0
	if err := fs.WalkDir(templateFS, "templates", func(p string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return err
		}
		raw, err := templateFS.ReadFile(p)
		n++
		// mail apps can only show the logo from a public address
		if p != "templates/user/email_template.html" {
			check(p, raw)
		}
		return err
	}); err != nil || n == 0 {
		t.Fatal("templates not read", err)
	}
	files, _ := os.ReadDir("../../static/js")
	for _, f := range files {
		if strings.HasSuffix(f.Name(), ".js") {
			raw, _ := os.ReadFile("../../static/js/" + f.Name())
			check(f.Name(), raw)
		}
	}
}
