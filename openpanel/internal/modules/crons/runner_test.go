package crons

import (
	"os"
	"strings"
	"testing"
	"time"
)

func setOwn(t *testing.T, own bool) {
	old := OwnService
	t.Cleanup(func() { OwnService = old })
	OwnService = func(string) bool { return own }
}

func TestCronFileForBothRunners(t *testing.T) {
	in := "[job-exec \"a\"]\nschedule = 0 */5 * * * *\ncontainer = php\ncommand = echo schedule = 1 2 3 4 5 6\n\n#[job-exec \"b\"]\n#schedule = @every 30s\n\n[job-exec \"c\"]\nschedule = 0 3 * * *\n"
	setOwn(t, false)
	got := cronFileFor("u", in)
	if want := strings.NewReplacer("0 */5 * * * *", "*/5 * * * *", "@every 30s", "@every 1m").Replace(in); got != want {
		t.Errorf("server runs it:\n%s", got)
	}
	setOwn(t, true)
	// the cron container would read the minute as seconds
	old := cronFileFor("u", got)
	if !strings.Contains(old, "schedule = 0 */5 * * * *\n") || !strings.Contains(old, "schedule = 0 0 3 * * *\n") || !strings.Contains(old, "echo schedule = 1 2 3 4 5 6\n") {
		t.Errorf("own container:\n%s", old)
	}
	// what the user sees is the same either way
	if normalizeCronFile(old) != got {
		t.Errorf("reading it back:\n%s", normalizeCronFile(old))
	}
}

func TestOldScheduleStillFindsTheJob(t *testing.T) {
	jobs := ParseCronFile("[job-exec \"a\"]\nschedule = 0 0 3 * * *\ncontainer = php\ncommand = x\n")
	if len(jobs) != 1 || jobs[0].Schedule != "0 3 * * *" || !sameCronJob(jobs[0], "a", "0 0 3 * * *", "php", "x") || !sameCronJob(jobs[0], "a", "0 3 * * *", "php", "x") {
		t.Errorf("%+v", jobs)
	}
}

func TestHasCronService(t *testing.T) {
	if !hasCronService([]byte("services:\n  cron:\n    image: x\n")) || hasCronService([]byte("services:\n  web:\n    image: x\nnetworks:\n  cron:\n    driver: bridge\n")) {
		t.Error("wrong service")
	}
}

// opencli has the same numbers in its test, both have to agree on when @every runs
func TestEveryRunsLikeDockerCrons(t *testing.T) {
	from := time.Date(2027, 1, 1, 0, 0, 0, 0, time.UTC)
	runs, err := nextJobRuns("bob", CronJob{Comment: "backup", Schedule: "@every 30m"}, from, 2, time.UTC)
	if err != nil || len(runs) != 2 {
		t.Fatal(runs, err)
	}
	if got := runs[0].Format("15:04") + " " + runs[1].Format("15:04"); got != "00:27 00:57" {
		t.Errorf("runs at %s", got)
	}
}

func TestRunLog(t *testing.T) {
	old := CronLogDir
	t.Cleanup(func() { CronLogDir = old })
	CronLogDir = t.TempDir()
	if _, err := readRunLog("bob"); !os.IsNotExist(err) {
		t.Errorf("no log yet: %v", err)
	}
	os.WriteFile(CronLogDir+"/bob.log.1", []byte("2027-01-01T01:00:00.000Z docker-crons ▶ NOTICE one\n"), 0o640)
	os.WriteFile(CronLogDir+"/bob.log", []byte("2027-01-01T02:00:00.000Z docker-crons ▶ NOTICE two\n2027-01-02T02:00:00.000Z docker-crons ▶ NOTICE three\n"), 0o640)
	day := time.Date(2027, 1, 1, 0, 0, 0, 0, time.UTC)
	if got := RunLog("bob", day, day.AddDate(0, 0, 1)); strings.Count(got, "\n") != 2 || !strings.Contains(got, "one") || !strings.Contains(got, "two") {
		t.Errorf("%q", got)
	}
}
