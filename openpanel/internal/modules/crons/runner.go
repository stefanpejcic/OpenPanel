package crons

import (
	"hash/fnv"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"

	"gopkg.in/yaml.v3"

	"gist.github.com/stefanpejcic/openpanel/internal/core/tenantfs"
)

// opencli docker-crons on the server runs the jobs every minute, accounts it couldn't take over still have their own cron container (ofelia)

// CronLogDir has one log per account, written by opencli docker-crons
var CronLogDir = "/var/log/openpanel/user/cron"

// OwnService is true while the account has its own cron container, that one reads seconds first and has to be restarted after changes
var OwnService = func(userContext string) bool {
	raw, err := tenantfs.ReadFile(filepath.Join("/home", userContext, "docker-compose.yml"))
	return err == nil && hasCronService(raw)
}

func hasCronService(compose []byte) bool {
	var doc struct {
		Services map[string]yaml.Node `yaml:"services"`
	}
	if yaml.Unmarshal(compose, &doc) != nil {
		return false
	}
	_, ok := doc.Services["cron"]
	return ok
}

// serviceBar is the service shown under the page, empty hides it
func serviceBar(userContext string) string {
	if OwnService(userContext) {
		return "cron"
	}
	return ""
}

// normalizeSchedule is the 5 field form, seconds of an older 6 field schedule are dropped and @every is rounded up to minutes
func normalizeSchedule(s string) string {
	f := strings.Fields(s)
	if len(f) == 2 && f[0] == "@every" {
		if d, err := time.ParseDuration(f[1]); err == nil && d > 0 && d%time.Minute != 0 {
			return "@every " + strconv.Itoa(everyMinutes(d)) + "m"
		}
	}
	if len(f) == 6 && !strings.HasPrefix(f[0], "@") {
		f = f[1:]
	}
	return strings.Join(f, " ")
}

func everyMinutes(d time.Duration) int {
	return max(1, int((d+time.Minute-1)/time.Minute))
}

var scheduleLineRE = regexp.MustCompile(`(?m)^([ \t]*#?[ \t]*schedule[ \t]*=[ \t]*)([^\r\n]*?)[ \t]*(\r?)$`)

func eachSchedule(content string, fn func(string) string) string {
	return scheduleLineRE.ReplaceAllStringFunc(content, func(l string) string {
		m := scheduleLineRE.FindStringSubmatch(l)
		return m[1] + fn(m[2]) + m[3]
	})
}

// normalizeCronFile turns every schedule in crons.ini into the 5 field form, those of disabled jobs too
func normalizeCronFile(content string) string { return eachSchedule(content, normalizeSchedule) }

// cronFileFor is content the way the account's runner reads it
func cronFileFor(userContext, content string) string {
	content = normalizeCronFile(content)
	if !OwnService(userContext) {
		return content
	}
	return eachSchedule(content, func(s string) string {
		if !strings.HasPrefix(s, "@") && len(strings.Fields(s)) == 5 {
			return "0 " + s
		}
		return s
	})
}

// saveCrons replaces the account's crons.ini
func saveCrons(userContext, content string) error {
	return tenantfs.WriteFile(cronFilePath(userContext), []byte(cronFileFor(userContext, content)), 0o644)
}

// nextJobRuns is nextCronRuns for a saved job, @every is counted from the epoch with an offset from the job's name like docker-crons does it
func nextJobRuns(userContext string, j CronJob, from time.Time, n int, loc *time.Location) ([]time.Time, error) {
	runs, err := nextCronRuns(j.Schedule, from, n, loc)
	every, ok := strings.CutPrefix(normalizeSchedule(j.Schedule), "@every ")
	if err != nil || !ok {
		return runs, err
	}
	d, err := time.ParseDuration(every)
	if err != nil {
		return nil, err
	}
	h := fnv.New32a()
	h.Write([]byte(userContext + "/" + j.Comment))
	step, offset := int64(everyMinutes(d)), int64(h.Sum32())
	minute := from.Unix()/60 + 1
	minute += (step - (minute+offset)%step) % step
	runs = runs[:0]
	for ; len(runs) < n; minute += step {
		runs = append(runs, time.Unix(minute*60, 0).In(loc))
	}
	return runs, nil
}

// readRunLog is the account's log, with the rotated part in front
func readRunLog(userContext string) (string, error) {
	path := filepath.Join(CronLogDir, filepath.Base(userContext)+".log")
	old, _ := os.ReadFile(path + ".1")
	now, err := os.ReadFile(path)
	if err != nil && len(old) == 0 {
		return "", err
	}
	return string(old) + string(now), nil
}

// RunLog is the part of the log between from and to, in the same format the cron container printed
func RunLog(userContext string, from, to time.Time) string {
	log, err := readRunLog(userContext)
	if err != nil {
		return ""
	}
	var b strings.Builder
	for _, l := range strings.Split(log, "\n") {
		ts, _, _ := strings.Cut(l, " ")
		if t, err := time.Parse(time.RFC3339, ts); err == nil && !t.Before(from) && t.Before(to) {
			b.WriteString(l + "\n")
		}
	}
	return b.String()
}
