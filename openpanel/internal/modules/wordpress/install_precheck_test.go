package wordpress

import (
	"archive/tar"
	"bytes"
	"compress/gzip"
	"os"
	"path/filepath"
	"testing"
)

func writeRelease(t *testing.T, versionPHP string) string {
	t.Helper()
	var buf bytes.Buffer
	gz := gzip.NewWriter(&buf)
	tw := tar.NewWriter(gz)
	add := func(name string, body []byte, dir bool) {
		hdr := &tar.Header{Name: name, Mode: 0o644, Size: int64(len(body)), Typeflag: tar.TypeReg}
		if dir {
			hdr.Typeflag, hdr.Mode, hdr.Size = tar.TypeDir, 0o755, 0
		}
		if err := tw.WriteHeader(hdr); err != nil {
			t.Fatal(err)
		}
		if _, err := tw.Write(body); err != nil {
			t.Fatal(err)
		}
	}
	add("wordpress/", nil, true)
	add("wordpress/index.php", bytes.Repeat([]byte("x"), 1000), false)
	add("wordpress/wp-includes/", nil, true)
	add("wordpress/wp-includes/version.php", []byte(versionPHP), false)
	// a plugin carrying its own version.php must not be read as core's
	add("wordpress/wp-content/plugins/x/wp-includes/version.php", []byte("<?php $required_php_version = '9.9';"), false)
	if err := tw.Close(); err != nil {
		t.Fatal(err)
	}
	if err := gz.Close(); err != nil {
		t.Fatal(err)
	}
	p := filepath.Join(t.TempDir(), "wordpress-latest.tar.gz")
	if err := os.WriteFile(p, buf.Bytes(), 0o644); err != nil {
		t.Fatal(err)
	}
	return p
}

func TestInspectArchive(t *testing.T) {
	versionPHP := "<?php\n$wp_version = '6.8.1';\n$required_php_version = '7.2.24';\n$required_mysql_version = '5.5.5';\n"
	facts, err := inspectArchive(writeRelease(t, versionPHP))
	if err != nil {
		t.Fatal(err)
	}
	if facts.Version != "6.8.1" || facts.RequiredPHP != "7.2.24" {
		t.Fatalf("got version %q, required php %q", facts.Version, facts.RequiredPHP)
	}
	if facts.Entries != 5 {
		t.Fatalf("entries = %d, want 5", facts.Entries)
	}
	if want := int64(1000 + len(versionPHP) + len("<?php $required_php_version = '9.9';")); facts.Bytes != want {
		t.Fatalf("bytes = %d, want %d", facts.Bytes, want)
	}
	if _, err := inspectArchive(filepath.Join(t.TempDir(), "missing.tar.gz")); err == nil {
		t.Fatal("a missing archive should be an error")
	}
}

func TestPHPTooOld(t *testing.T) {
	cases := []struct {
		have, need string
		want       bool
	}{
		{"5.6", "7.2.24", true},
		{"7.1", "7.2.24", true},
		{"7.2", "7.2.24", false},
		{"8.5", "7.2.24", false},
		{"8.10", "8.9", false},
		{"", "7.2.24", false},
		{"8.3", "", false},
		{"latest", "7.2.24", false},
	}
	for _, c := range cases {
		if got := phpTooOld(c.have, c.need); got != c.want {
			t.Errorf("phpTooOld(%q, %q) = %v, want %v", c.have, c.need, got, c.want)
		}
	}
}

func TestQuotaRoom(t *testing.T) {
	orig := quotaReportPath
	t.Cleanup(func() { quotaReportPath = orig })
	quotaReportPath = filepath.Join(t.TempDir(), "quota_report.json")
	report := `{"timestamp":"x","users":[
{"username":"tight","disk_used":5100000,"disk_hard":5120000,"inodes_used":999000,"inodes_hard":1000000},
{"username":"over","disk_used":5200000,"disk_hard":5120000,"inodes_used":10,"inodes_hard":0},
{"username":"free","disk_used":10,"disk_hard":0,"inodes_used":10,"inodes_hard":0}]}`
	if err := os.WriteFile(quotaReportPath, []byte(report), 0o644); err != nil {
		t.Fatal(err)
	}
	cases := []struct {
		user         string
		disk, inodes int64
	}{
		{"tight", 20000, 1000},
		{"over", 0, -1},
		{"free", -1, -1},
		{"absent", -1, -1},
	}
	for _, c := range cases {
		if disk, inodes := quotaRoom(c.user); disk != c.disk || inodes != c.inodes {
			t.Errorf("quotaRoom(%s) = %d, %d, want %d, %d", c.user, disk, inodes, c.disk, c.inodes)
		}
	}
	quotaReportPath = filepath.Join(t.TempDir(), "missing.json")
	if disk, inodes := quotaRoom("tight"); disk != -1 || inodes != -1 {
		t.Errorf("no report should read as no limit, got %d, %d", disk, inodes)
	}
}

func TestInstallBlock(t *testing.T) {
	// about the size of a real release: 80 MB in 3400 files
	facts := archiveFacts{Bytes: 80 << 20, Entries: 3400, Version: "6.8.1", RequiredPHP: "7.2.24"}
	need := facts.neededKB()
	cases := []struct {
		name         string
		php          string
		disk, inodes int64
		want         int
	}{
		{"fits", "8.3", need, 3400, blockNone},
		{"no limits", "8.3", -1, -1, blockNone},
		{"old php", "5.6", -1, -1, blockPHP},
		{"old php wins over disk", "5.6", 0, 0, blockPHP},
		{"litespeed skips php", "", -1, -1, blockNone},
		{"one KB short", "8.3", need - 1, -1, blockDisk},
		{"already over quota", "8.3", 0, -1, blockDisk},
		{"inodes short", "8.3", -1, 3399, blockInodes},
	}
	for _, c := range cases {
		if got := installBlock(facts, c.php, c.disk, c.inodes); got != c.want {
			t.Errorf("%s: got %d, want %d", c.name, got, c.want)
		}
	}
}
