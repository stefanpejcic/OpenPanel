package waf

import (
	"encoding/json"
	"os"
	"strings"
	"syscall"
	"testing"
	"time"
)

func sharedEntry(host, uri string, interrupted bool, at time.Time) string {
	b := map[bool]string{true: "true", false: "false"}[interrupted]
	return `{"transaction":{"timestamp":"` + at.Format("2006/01/02 15:04:05") + `","server_id":"` + host + `","is_interrupted":` + b + `,"request":{"uri":"` + uri + `"}}}`
}

func useLogDir(t *testing.T) {
	t.Helper()
	orig := wafLogDir
	wafLogDir = t.TempDir() + "/"
	t.Cleanup(func() { wafLogDir = orig })
}

func writeLines(t *testing.T, path string, lines ...string) {
	t.Helper()
	if err := os.WriteFile(path, []byte(strings.Join(lines, "\n")+"\n"), 0o644); err != nil {
		t.Fatal(err)
	}
}

func uris(entries []json.RawMessage) string {
	var out []string
	for _, e := range entries {
		s := string(e)
		i := strings.Index(s, `"uri":"`) + 7
		out = append(out, s[i:i+strings.Index(s[i:], `"`)])
	}
	return strings.Join(out, ",")
}

func TestDomainEntriesComeFromSharedLogOnly(t *testing.T) {
	useLogDir(t)
	now := time.Now()
	writeLines(t, wafLogPath("a.com"), sharedEntry("a.com", "/old", true, now.Add(-2*time.Hour)))
	writeLines(t, wafSharedLogPath(),
		sharedEntry("b.com", "/b1", true, now),
		sharedEntry("a.com", "/a1", false, now),
		sharedEntry("WWW.A.com", "/a2", true, now),
		sharedEntry("ba.com", "/x", true, now),
		sharedEntry("a.com.evil.net", "/y", true, now),
		sharedEntry("a.com", "/a3", true, now.Add(-48*time.Hour)))
	if got := uris(domainLogTail("a.com", 100)); got != "/a3,/a2,/a1,/old" {
		t.Fatalf("tail %s", got)
	}
	if got := uris(domainLogTail("a.com", 2)); got != "/a3,/a2" {
		t.Fatalf("tail 2 %s", got)
	}
	// newest first, so the 48h old one ends the 24h window
	_ = os.WriteFile(wafSharedLogPath(), []byte(strings.Join([]string{
		sharedEntry("a.com", "/a3", true, now.Add(-48*time.Hour)),
		sharedEntry("a.com", "/a1", false, now),
		sharedEntry("b.com", "/b1", true, now),
		sharedEntry("www.a.com", "/a2", true, now),
	}, "\n")+"\n"), 0o644)
	if s := domainWAFStats("a.com", 86400); s.Checks != 2 || s.Blocks != 1 {
		t.Fatalf("stats %+v", s)
	}
	if s := domainWAFStats("b.com", 86400); s.Checks != 1 || s.Blocks != 1 {
		t.Fatalf("b stats %+v", s)
	}
	sizes, seen := wafLogSizes([]string{"a.com", "b.com", "c.com"})
	want := int64(len(sharedEntry("a.com", "/a3", true, now.Add(-48*time.Hour))) + len(sharedEntry("a.com", "/a1", false, now)) + len(sharedEntry("www.a.com", "/a2", true, now)) + 3)
	legacy, _ := os.Stat(wafLogPath("a.com"))
	if !seen || sizes["a.com"] != want+legacy.Size() || sizes["b.com"] != int64(len(sharedEntry("b.com", "/b1", true, now))+1) || sizes["c.com"] != 0 {
		t.Fatalf("sizes %v seen %v", sizes, seen)
	}
}

func TestPurgeDomainLogKeepsOthersAndInode(t *testing.T) {
	useLogDir(t)
	now := time.Now()
	writeLines(t, wafLogPath("a.com"), sharedEntry("a.com", "/old", true, now))
	writeLines(t, wafSharedLogPath(), sharedEntry("a.com", "/a1", true, now), sharedEntry("b.com", "/b1", true, now), sharedEntry("www.a.com", "/a2", true, now))
	st, _ := os.Stat(wafSharedLogPath())
	ino := st.Sys().(*syscall.Stat_t).Ino
	if err := purgeDomainLog("a.com"); err != nil {
		t.Fatal(err)
	}
	st, _ = os.Stat(wafSharedLogPath())
	if st.Sys().(*syscall.Stat_t).Ino != ino {
		t.Fatal("all.log got a new inode, caddy would keep writing to the old one")
	}
	if got := uris(domainLogTail("a.com", 100)); got != "" {
		t.Fatalf("a.com entries left: %s", got)
	}
	if got := uris(domainLogTail("b.com", 100)); got != "/b1" {
		t.Fatalf("b.com entries: %s", got)
	}
}

func TestRuleIDsAllLinesSorted(t *testing.T) {
	content := "directives `\n            SecRuleRemoveById 007\n            SecRuleRemoveById 942550\n            SecRuleRemoveById 933150 942550\n            SecRuleRemoveByTag \"example\"\n`\ndirectives `\n            SecRuleRemoveById 007 942550 933150\n            SecRuleRemoveByTag \"example\"\n`\n"
	rules, _ := parseWAFRemovals(content)
	if strings.Join(rules, " ") != "933150 942550" {
		t.Fatalf("rules %v", rules)
	}
	out := rewriteDirectivesBlock(content, append([]string{excludedRuleID}, append(rules, "1100")...), []string{excludedTag})
	if strings.Count(out, "SecRuleRemoveById 007 1100 933150 942550\n") != 2 || strings.Count(out, "SecRuleRemoveById") != 2 {
		t.Fatalf("rewrite:\n%s", out)
	}
}
