package web

import (
	"os"
	"regexp"
	"testing"
)

// such a :has() restyles the whole page each time a menu is set up, a list of 2000 domains was frozen for 17 seconds
func TestGraphiteHasNoSlowHas(t *testing.T) {
	css, err := os.ReadFile("themes/graphite/static/css/graphite.css")
	if err != nil {
		t.Fatal(err)
	}
	for _, m := range regexp.MustCompile(`:has\([^{]*\[(style|data-popper)[^{]*\{`).FindAllString(string(css), -1) {
		t.Errorf("use a class instead of %s", m)
	}
}
