package validators

import (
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
	err := cmd.Run()
	var exitErr *exec.ExitError
	if errors.As(err, &exitErr) && exitErr.ExitCode() == 1 {
		return true
	}
	// any other failure (opencli missing, timeout, API down) lets the password through
	if err != nil {
		log.Printf("password breach check skipped: %v", err)
	}
	return false
}
