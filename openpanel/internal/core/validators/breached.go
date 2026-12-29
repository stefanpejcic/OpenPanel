package validators

import (
	"bytes"
	"context"
	"errors"
	"log"
	"os"
	"os/exec"
	"strings"
	"time"
)

// OpencliBin is mounted read-only into the container, a var so tests can swap it
var OpencliBin = "/usr/local/opencli/opencli"

// IsBreachedPassword asks `opencli password_breach_check`, which looks the password up in Have I Been Pwned when password_breach_check is on; a var so tests can stub it
var IsBreachedPassword = func(ctx context.Context, password string) bool {
	ctx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, OpencliBin, "password_breach_check")
	// only matters without the broker, opencli then skips its log, hooks and cluster routing in the container
	cmd.Env = append(os.Environ(), "OPENCLI_RAW=1")
	cmd.Stdin = strings.NewReader(password + "\n")
	var stderr bytes.Buffer
	cmd.Stderr = &stderr
	err := cmd.Run()
	msg := strings.TrimSpace(stderr.String())
	var exitErr *exec.ExitError
	// opencli also exits with 1 when it can't reach the broker or isn't root, it then says why, for a breached password it prints nothing (#1532)
	if errors.As(err, &exitErr) && exitErr.ExitCode() == 1 && msg == "" {
		return true
	}
	// any other failure (opencli missing, no broker, timeout) lets the password through
	if err != nil {
		log.Printf("password breach check skipped: %v %s", err, msg)
	}
	return false
}
