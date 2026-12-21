package wordpress

import (
	"archive/tar"
	"compress/gzip"
	"encoding/json"
	"errors"
	"io"
	"regexp"
	"strconv"
	"strings"

	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

// archiveFacts is what an install has to know about a release before unpacking it
type archiveFacts struct {
	// Bytes and Entries are the unpacked size and the number of files and folders
	Bytes       int64
	Entries     int64
	Version     string
	RequiredPHP string
}

var requiredPHPRE = regexp.MustCompile(`\$required_php_version\s*=\s*'([0-9][0-9.]*)'`)

// inspectArchive reads a WordPress release archive without unpacking it
func inspectArchive(archivePath string) (archiveFacts, error) {
	var facts archiveFacts
	f, err := tenantfs.Open(archivePath)
	if err != nil {
		return facts, err
	}
	defer f.Close()
	gz, err := gzip.NewReader(f)
	if err != nil {
		return facts, err
	}
	defer gz.Close()
	tr := tar.NewReader(gz)
	for {
		hdr, nextErr := tr.Next()
		if errors.Is(nextErr, io.EOF) {
			return facts, nil
		}
		if nextErr != nil {
			return facts, nextErr
		}
		facts.Entries++
		if hdr.Typeflag != tar.TypeReg {
			continue
		}
		facts.Bytes += hdr.Size
		if strings.HasSuffix(hdr.Name, "/wp-includes/version.php") && strings.Count(hdr.Name, "/") == 2 {
			data, _ := io.ReadAll(io.LimitReader(tr, 64<<10))
			if m := wpVersionRE.FindSubmatch(data); m != nil {
				facts.Version = string(m[1])
			}
			if m := requiredPHPRE.FindSubmatch(data); m != nil {
				facts.RequiredPHP = string(m[1])
			}
		}
	}
}

// phpTooOld compares major.minor only, the domain's PHP version has no patch number. An unreadable version on either side is never too old.
func phpTooOld(have, need string) bool {
	h, hok := majorMinor(have)
	n, nok := majorMinor(need)
	if !hok || !nok {
		return false
	}
	return h[0] < n[0] || (h[0] == n[0] && h[1] < n[1])
}

func majorMinor(v string) ([2]int, bool) {
	var out [2]int
	parts := strings.SplitN(strings.TrimSpace(v), ".", 3)
	if len(parts) < 2 {
		return out, false
	}
	for i := 0; i < 2; i++ {
		n, err := strconv.Atoi(parts[i])
		if err != nil || n < 0 {
			return out, false
		}
		out[i] = n
	}
	return out, true
}

// quotaReportPath is the report opencli user-quota refreshes every few minutes, a var so tests can point it elsewhere
var quotaReportPath = "/etc/openpanel/openpanel/quota_report.json"

// installReserveKB is kept free on top of the files, for the database and the first uploads
const installReserveKB = 10 * 1024

// quotaRoom returns how much disk (KB) and how many inodes the account has left under its hard limits, -1 where there is no limit or no reading
func quotaRoom(userContext string) (freeKB, freeInodes int64) {
	freeKB, freeInodes = -1, -1
	data, err := tenantfs.ReadFile(quotaReportPath)
	if err != nil {
		return
	}
	var report struct {
		Users []struct {
			Username   string `json:"username"`
			DiskUsed   int64  `json:"disk_used"`
			DiskHard   int64  `json:"disk_hard"`
			InodesUsed int64  `json:"inodes_used"`
			InodesHard int64  `json:"inodes_hard"`
		} `json:"users"`
	}
	if json.Unmarshal(data, &report) != nil {
		return
	}
	for _, u := range report.Users {
		if u.Username != userContext {
			continue
		}
		if u.DiskHard > 0 {
			freeKB = max(u.DiskHard-u.DiskUsed, 0)
		}
		if u.InodesHard > 0 {
			freeInodes = max(u.InodesHard-u.InodesUsed, 0)
		}
		return
	}
	return
}

// neededKB is the unpacked size as the quota will count it, a block per file on top of the bytes, plus the reserve
func (f archiveFacts) neededKB() int64 {
	return (f.Bytes+f.Entries*4096)/1024 + installReserveKB
}

const (
	blockNone = iota
	blockPHP
	blockDisk
	blockInodes
)

// installBlock picks the first thing that stops an install. A free value below zero means no limit or no reading, and never blocks.
func installBlock(facts archiveFacts, phpVersion string, freeKB, freeInodes int64) int {
	switch {
	case phpTooOld(phpVersion, facts.RequiredPHP):
		return blockPHP
	case freeKB >= 0 && freeKB < facts.neededKB():
		return blockDisk
	case freeInodes >= 0 && freeInodes < facts.Entries:
		return blockInodes
	}
	return blockNone
}
