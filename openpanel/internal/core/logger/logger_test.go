package logger

import (
	"os"
	"strings"
	"testing"

	"gist.github.com/stefanpejcic/openpanel/internal/core/config"
)

// activityLogDir is a const system path we can't redirect in tests, so this only runs if it's writable (e.g. root in a container) and skips otherwise
func TestRecordUserAction(t *testing.T) {
	testUser := "go-migration-test-user"
	if err := os.MkdirAll(activityLogDir+"/"+testUser, 0o755); err != nil {
		t.Skipf("%s not writable in this environment: %v", activityLogDir, err)
	}
	logFile := activityLogDir + "/" + testUser + "/activity.log"
	t.Cleanup(func() { os.RemoveAll(activityLogDir + "/" + testUser) })

	cfg := config.Config{}
	if err := RecordUserAction(cfg, testUser, "logged in", "1.2.3.4"); err != nil {
		t.Fatalf("RecordUserAction: %v", err)
	}

	data, err := os.ReadFile(logFile)
	if err != nil {
		t.Fatalf("reading log file: %v", err)
	}
	if !strings.Contains(string(data), "1.2.3.4 User "+testUser+" logged in") {
		t.Errorf("log entry missing expected content: %q", data)
	}
}

func TestRecordUserActionStripsSuspendedPrefix(t *testing.T) {
	testUser := "go-migration-test-user2"
	if err := os.MkdirAll(activityLogDir+"/"+testUser, 0o755); err != nil {
		t.Skipf("%s not writable in this environment: %v", activityLogDir, err)
	}
	t.Cleanup(func() { os.RemoveAll(activityLogDir + "/" + testUser) })

	cfg := config.Config{}
	if err := RecordUserAction(cfg, "SUSPENDED_"+testUser, "logged in", "1.2.3.4"); err != nil {
		t.Fatalf("RecordUserAction: %v", err)
	}

	if _, err := os.Stat(activityLogDir + "/" + testUser + "/activity.log"); err != nil {
		t.Errorf("expected log file for stripped username %q: %v", testUser, err)
	}
}

func TestJoinNames(t *testing.T) {
	if got := JoinNames([]string{"a", "b"}); got != "a, b" {
		t.Errorf("JoinNames = %q", got)
	}
	names := make([]string, 12)
	for i := range names {
		names[i] = "x"
	}
	if got := JoinNames(names); !strings.HasSuffix(got, "x and 2 more") {
		t.Errorf("JoinNames = %q", got)
	}
}

func TestRecordUserActionKeepsOneLine(t *testing.T) {
	testUser := "go-migration-test-user3"
	if err := os.MkdirAll(activityLogDir+"/"+testUser, 0o755); err != nil {
		t.Skipf("%s not writable in this environment: %v", activityLogDir, err)
	}
	t.Cleanup(func() { os.RemoveAll(activityLogDir + "/" + testUser) })
	if err := RecordUserAction(config.Config{}, testUser, "created token x\r\n2020-01-01 00:00:00  9.9.9.9 User admin deleted it", "1.2.3.4"); err != nil {
		t.Fatal(err)
	}
	b, _ := os.ReadFile(activityLogDir + "/" + testUser + "/activity.log")
	if strings.Count(string(b), "\n") != 1 || strings.Contains(string(b), "\r") {
		t.Fatalf("forged a line: %q", b)
	}
}
