package dns

import (
	"bytes"
	"context"
	"errors"
	"os/exec"
	"strings"
	"time"
)

// CheckZone runs named-checkzone on content in the shared dns container through opencli, code is its exit code (1 = bad zone, others = the check couldn't run)
func CheckZone(ctx context.Context, domain, content string) (out string, code int) {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, "opencli", "panel-svc", "dns-check", domain)
	cmd.Stdin = strings.NewReader(content)
	var b bytes.Buffer
	cmd.Stdout, cmd.Stderr = &b, &b
	err := cmd.Run()
	var ee *exec.ExitError
	switch {
	case err == nil:
		return b.String(), 0
	case errors.As(err, &ee):
		return b.String(), ee.ExitCode()
	default:
		return err.Error(), -1
	}
}

// ReloadZone tells named in the shared dns container to load the domain's zone again
func ReloadZone(ctx context.Context, domain string) ([]byte, error) {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	return exec.CommandContext(ctx, "opencli", "panel-svc", "dns-reload", domain).CombinedOutput()
}
