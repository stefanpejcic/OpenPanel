package php

import (
	"testing"
	"time"
)

func TestParseVersionsAPI(t *testing.T) {
	got := parseVersionsAPI([]byte(`{"data":{"87":{"name":"8.7","statusLabel":"Upcoming Release","isFutureVersion":true,"eolDate":null},"86":{"name":"8.6","statusLabel":"Supported (Latest)","isLatestVersion":true,"releaseDate":"2026-11-19","eolDate":"2030-12-31"}}}`))
	now := time.Date(2026, 12, 31, 0, 0, 0, 0, time.UTC)
	v := got["8.6"]
	if !v.IsLatestVersion || !v.released(now) || supportUntil(v.EOLDate, now) != "Dec 2030" {
		t.Errorf("8.6 = %+v", v)
	}
	if got["8.7"].released(now) || supportUntil(got["8.7"].EOLDate, now) != "" {
		t.Errorf("8.7 = %+v", got["8.7"])
	}
	if !hasEOLDates(got) || hasEOLDates(map[string]VersionInfo{"8.6": {ReleaseDate: ""}}) {
		t.Error("a saved file without dates has to be read again")
	}
	if parseVersionsAPI([]byte("<html>")) != nil {
		t.Error("expected nothing from a bad answer")
	}
}
