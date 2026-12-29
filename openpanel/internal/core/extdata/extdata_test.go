package extdata

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"testing"
	"time"
)

func setup(t *testing.T, settings string) {
	t.Helper()
	oldPath, oldDir, oldMaster := ConfigPath, savedDir, fromMaster
	t.Cleanup(func() { ConfigPath, savedDir, fromMaster = oldPath, oldDir, oldMaster })
	d := t.TempDir()
	ConfigPath, savedDir = filepath.Join(d, "openpanel.config"), filepath.Join(d, "versions")
	fromMaster = func(context.Context, string, time.Duration) ([]byte, error) { return nil, errNoMaster }
	if err := os.WriteFile(ConfigPath, []byte("[PANEL]\n"+settings), 0o600); err != nil {
		t.Fatal(err)
	}
}

func TestOff(t *testing.T) {
	setup(t, "")
	if Off("image_versions") || VersionsOff("nodejs") || EOLBase() != DefaultEOLURL {
		t.Error("a missing setting has to be on")
	}
	setup(t, "eol_url=off\n")
	if !VersionsOff("python") || VersionsOff("ruby") || EOLBase() != "" {
		t.Error("eol_url=off is for Node.js and Python only")
	}
	setup(t, "image_versions=no\n")
	if !VersionsOff("python") || !VersionsOff("ruby") {
		t.Error("image_versions=no is for every app")
	}
}

func TestGetAsksTheMasterFirst(t *testing.T) {
	setup(t, "")
	direct := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		direct++
		_, _ = w.Write([]byte("direct"))
	}))
	defer srv.Close()
	for _, c := range []struct {
		body   string
		err    error
		want   string
		direct int
	}{
		{"master", nil, "master", 0},
		{"", ErrNotFound, "", 0},
		{"", errNoMaster, "direct", 1},
	} {
		direct = 0
		fromMaster = func(context.Context, string, time.Duration) ([]byte, error) { return []byte(c.body), c.err }
		b, err := Get(context.Background(), srv.URL, time.Second)
		if string(b) != c.want || direct != c.direct || errors.Is(c.err, ErrNotFound) != errors.Is(err, ErrNotFound) {
			t.Errorf("%+v: %q %v, direct %d", c, b, err, direct)
		}
	}
}

func TestSavedKeepsTheLastAnswer(t *testing.T) {
	setup(t, "")
	want := []string{"3.14.1", "3.13.9"}
	for _, f := range []func() ([]string, error){
		func() ([]string, error) { return want, nil },
		func() ([]string, error) { return nil, errors.New("down") },
		func() ([]string, error) { return nil, nil },
	} {
		if got, err := Saved("python", f); err != nil || !slices.Equal(got, want) {
			t.Errorf("got %v %v", got, err)
		}
	}
	if _, err := Saved("ruby", func() ([]string, error) { return nil, errors.New("down") }); err == nil {
		t.Error("nothing saved and the service down has to be an error")
	}
}
