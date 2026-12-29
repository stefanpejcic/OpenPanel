package crons

import (
	"context"
	"errors"
	"os"
	"strings"

	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/docker"
)

// AddJob adds a job to crons.ini and restarts cron, comment has to be unique (e.g. "moodle-" + domain) so RemoveJobByComment can find it
func AddJob(ctx context.Context, userContext, comment, schedule, container, command string, noOverlap bool) error {
	// callers build these from request params, a newline would let them write extra [job-exec] blocks
	for _, v := range []string{comment, schedule, container, command} {
		if strings.ContainsAny(v, "\r\n\x00") {
			return errors.New("cron job fields can't contain line breaks")
		}
	}
	if strings.ContainsAny(comment, "\"]") {
		return errors.New("cron job name can't contain quotes or brackets")
	}
	// same rule as the cron form: docker-proxy holds the podman socket and cron is the runner itself
	if excludedServicesForCrons[strings.TrimSpace(container)] {
		return errors.New("container " + container + " can't run cron jobs")
	}
	path := cronFilePath(userContext)
	block := "[job-exec \"" + comment + "\"]\n" +
		"schedule = " + schedule + "\n" +
		"container = " + container + "\n" +
		"command = " + command
	if noOverlap {
		block += "\nno-overlap"
	}
	if err := writeCronFile(path, block, false); err != nil {
		return err
	}
	restartOrActivateCron(ctx, userContext)
	return nil
}

// RemoveJobByComment removes a job and restarts cron, a missing job or file is fine
func RemoveJobByComment(ctx context.Context, userContext, comment string) error {
	path := cronFilePath(userContext)
	content, err := tenantfs.ReadFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			return nil
		}
		return err
	}

	blocks := splitCronBlocks(string(content))
	kept := make([]string, 0, len(blocks))
	found := false
	for _, block := range blocks {
		headerMatch := cronJobHeaderRE.FindStringSubmatch(block)
		if headerMatch != nil && strings.TrimSpace(headerMatch[1]) == comment {
			found = true
			continue
		}
		kept = append(kept, block)
	}
	if !found {
		return nil
	}

	newContent := strings.Join(kept, "\n\n")
	if newContent != "" {
		newContent += "\n\n"
	}
	if writeErr := tenantfs.WriteFile(path, []byte(newContent), 0o644); writeErr != nil {
		return writeErr
	}
	restartOrActivateCron(ctx, userContext)
	return nil
}

// HasJob reports whether userContext's crons.ini has an enabled [job-exec "<comment>"] block
func HasJob(userContext, comment string) bool {
	content, err := tenantfs.ReadFile(cronFilePath(userContext))
	if err != nil {
		return false
	}
	for _, j := range ParseCronFile(string(content)) {
		if j.Comment == comment && !j.Disabled {
			return true
		}
	}
	return false
}

// Reload applies userContext's crons.ini after something else rewrote it (a backup restore), cron only gets started when the file has jobs
func Reload(ctx context.Context, userContext string) {
	content, _ := tenantfs.ReadFile(cronFilePath(userContext))
	if strings.Contains(string(content), "[job-exec") {
		restartOrActivateCron(ctx, userContext)
	} else if docker.IsServiceRunning(ctx, userContext, "cron") {
		docker.ComposeContainer(ctx, userContext, "cron", "restart")
	}
}
