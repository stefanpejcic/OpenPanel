package waf

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/core/i18n"
)

func TestEngineStatusAndSet(t *testing.T) {
	if engineStatus(testProfilesConf) != "On" {
		t.Fatal("expected On")
	}
	monitor := setEngine(testProfilesConf, engineMonitor)
	if engineStatus(monitor) != engineMonitor || strings.Count(monitor, "SecRuleEngine DetectionOnly") != 2 {
		t.Fatalf("monitor not set in both blocks:\n%s", monitor)
	}
	if off := setEngine(monitor, "Off"); engineStatus(off) != "Off" || strings.Contains(off, "DetectionOnly") {
		t.Fatal("monitor -> off failed")
	}
	if engineStatus("nothing here") != "Unknown" || validEngine("on") || !validEngine(engineMonitor) {
		t.Fatal("unknown/valid checks")
	}
}

func TestSetWAFForDomainsIncludesMonitor(t *testing.T) {
	path, _ := withTestDomain(t)
	writeProfilesConf(t, path)
	content, _ := readFile(path)
	if err := writeFile(path, setEngine(content, engineMonitor)); err != nil {
		t.Fatal(err)
	}
	if changed, _, _ := setWAFForDomains(t.Context(), []string{"example.com"}, true); changed != 1 {
		t.Fatal("monitor domain should be switched to On by the all-domains switch")
	}
	content, _ = readFile(path)
	if engineStatus(content) != "On" {
		t.Fatal("not On")
	}
}

// a bulk switch is one reload for the whole selection, and every conf goes back when caddy refuses it
func TestSetEngineForDomainsReloadsOnce(t *testing.T) {
	path, reloads := withTestDomain(t)
	dir := filepath.Dir(path)
	names := []string{"example.com", "a.example.com", "b.example.com"}
	for _, n := range names[1:] {
		if err := writeFile(filepath.Join(dir, n+".conf"), testDomainConf); err != nil {
			t.Fatal(err)
		}
	}
	before, _ := readFile(path)
	to := "Off"
	if engineStatus(before) == "Off" {
		to = "On"
	}
	changed, failed, err := setEngineForDomains(t.Context(), append(names, "missing.com"), to)
	if err != nil || len(changed) != 3 || strings.Join(failed, ",") != "missing.com" || *reloads != 1 {
		t.Fatalf("changed=%v failed=%v err=%v reloads=%d", changed, failed, err, *reloads)
	}
	for _, n := range names {
		if c, _ := readFile(filepath.Join(dir, n+".conf")); engineStatus(c) != to {
			t.Fatalf("%s not switched to %s", n, to)
		}
	}

	reloadCaddy = func(context.Context) error { return errors.New("refused") }
	changed, _, err = setEngineForDomains(t.Context(), names, engineMonitor)
	if err == nil || len(changed) != 3 {
		t.Fatalf("changed=%v err=%v", changed, err)
	}
	for _, n := range names {
		if c, _ := readFile(filepath.Join(dir, n+".conf")); engineStatus(c) != to {
			t.Fatalf("%s not put back after the refused reload", n)
		}
	}
}

func TestWAFBulkActionsOrder(t *testing.T) {
	withTestPlugins(t)
	mgr := i18n.NewManager(t.TempDir(), nil)
	acts := wafBulkActions(mgr.Translator("en"))
	var keys []string
	for _, a := range acts {
		keys = append(keys, a.Key)
	}
	if strings.Join(keys, ",") != "set_level,apply_profile,enable,disable" {
		t.Fatalf("order: %v", keys)
	}
	if len(acts[0].Input.Options) != 3 || acts[0].Input.Initial() != "standard" {
		t.Fatalf("level options: %+v", acts[0].Input)
	}
	if acts[1].Input.Options[0].Value != "none" || len(acts[1].Input.Options) != 3 {
		t.Fatalf("profile options should be none + installed plugins: %+v", acts[1].Input.Options)
	}
}

func readFile(path string) (string, error) {
	b, err := os.ReadFile(path)
	return string(b), err
}

func writeFile(path, content string) error { return os.WriteFile(path, []byte(content), 0o644) }
