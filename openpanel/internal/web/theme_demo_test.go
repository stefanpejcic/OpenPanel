package web

import (
	"net/http/httptest"
	"testing"
)

func TestDemoThemeStaysInTheBrowser(t *testing.T) {
	origAllow, origDemo := AllowUserTheme, DemoMode
	t.Cleanup(func() { AllowUserTheme, DemoMode = origAllow, origDemo })
	newTheme(t, "kit")
	AllowUserTheme, DemoMode = true, true

	w := httptest.NewRecorder()
	if !SetDemoTheme(w, "kit") {
		t.Fatal("installed theme refused")
	}
	r := httptest.NewRequest("GET", "/dashboard", nil)
	for _, c := range w.Result().Cookies() {
		r.AddCookie(c)
	}
	if got := RequestTheme(r).folder(); got != "kit" {
		t.Errorf("with the cookie: theme %q, want kit", got)
	}
	if got := RequestTheme(httptest.NewRequest("GET", "/dashboard", nil)).folder(); got == "kit" {
		t.Error("another visitor got the theme too")
	}

	for _, bad := range []string{"", "nope", "../kit", `..\kit`} {
		w := httptest.NewRecorder()
		if SetDemoTheme(w, bad) || len(w.Result().Cookies()) != 0 {
			t.Errorf("%q was accepted", bad)
		}
	}

	// a normal server ignores both the link and a leftover cookie
	DemoMode = false
	if SetDemoTheme(httptest.NewRecorder(), "kit") || RequestTheme(r).folder() == "kit" {
		t.Error("demo theme used outside demo mode")
	}
}
