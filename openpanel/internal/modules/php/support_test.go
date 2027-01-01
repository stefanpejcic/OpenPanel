package php

import (
	"testing"
	"time"
)

func TestApplySupport(t *testing.T) {
	api := map[string]VersionInfo{
		"8.6": {StatusLabel: "Supported (Latest)", IsLatestVersion: true, IsSecureVersion: true, ActiveSupportEndDate: "2028-12-31", EOLDate: "2030-12-31"},
		"8.5": {StatusLabel: "Supported", IsSecureVersion: true, ActiveSupportEndDate: "2027-12-31", EOLDate: "2029-12-31"},
		"8.4": {StatusLabel: "Supported", IsSecureVersion: true, ActiveSupportEndDate: "2026-12-31", EOLDate: "2028-12-31"},
		"8.2": {StatusLabel: "Security-Fixes Only", IsSecureVersion: true, EOLDate: "2026-12-31"},
		"8.1": {StatusLabel: "Unsupported", IsEOLVersion: true, EOLDate: "2025-12-31"},
	}
	day := time.Date(2027, 1, 1, 12, 0, 0, 0, time.UTC)
	ours := map[string]bool{"8.6": true, "8.5": true, "8.2": true, "8.1": true, "5.6": true}
	check := func(data map[string]VersionInfo, want map[string]string) {
		t.Helper()
		for v, level := range want {
			if got, label := classifyPHPVersionLevel(v, data); got != level || (level == "patched") != (statusLabelText(label) == patchedLabel) {
				t.Errorf("PHP %s = %s %q, want %s", v, got, label, level)
			}
		}
	}
	check(applySupport(api, ours, day), map[string]string{"8.6": "good", "8.5": "good", "8.4": "secure", "8.2": "patched", "8.1": "patched", "5.6": "patched", "7.0": "unsupported"})
	// a custom or LiteSpeed image keeps the official status
	check(applySupport(api, nil, day), map[string]string{"8.5": "good", "8.2": "unsupported", "8.1": "unsupported", "5.6": "unsupported"})
	// the last day of support still counts
	check(applySupport(api, ours, day.AddDate(0, 0, -1)), map[string]string{"8.4": "good", "8.2": "secure"})
	if api["8.1"].Patched || api["8.4"].StatusLabel != "Supported" {
		t.Error("the shared list was changed")
	}
	if got := applySupport(nil, ours, day); len(got) != 0 {
		t.Errorf("without the list nothing is known, got %v", got)
	}
}

func TestOurPHPImages(t *testing.T) {
	got := ourPHPImages(`services:
  php-fpm-8.1:
    image: openpanel/php-fpm:8.1
  php-fpm-8.0:
    image: "docker.io/openpanel/php-fpm:8.0"
  php-fpm-7.4:
    image: shinsenter/php:7.4-fpm
  php-fpm-7.2:
    image: openpanel/php-fpm:7.2
    build: .
  nginx:
    image: openpanel/php-fpm:8.2
`)
	if len(got) != 2 || !got["8.1"] || !got["8.0"] {
		t.Errorf("ourPHPImages = %v, want 8.1 and 8.0", got)
	}
}
