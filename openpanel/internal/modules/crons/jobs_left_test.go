package crons

import (
	"testing"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
)

func TestJobsLeft(t *testing.T) {
	own := "[job-exec \"own\"]\nschedule = @daily\ncontainer = php-fpm-8.3\ncommand = php /var/www/html/example.com/wp-cron.php\n\n"
	other := "[job-exec \"other\"]\nschedule = @daily\ncontainer = php-fpm-8.3\ncommand = php /var/www/html/tools/report.php\n\n"
	off := "#[job-exec \"off\"]\n#schedule = @daily\n#container = php-fpm-8.3\n#command = php /var/www/html/tools/report.php\n\n"
	moving := []appctx.Domain{{DomainURL: "example.com", Docroot: "/var/www/html/example.com"}}
	for name, c := range map[string]struct {
		content string
		want    bool
	}{
		"moves with its domain": {own, false}, "someone else's job": {own + other, true}, "disabled job": {own + off, false}, "no jobs": {"", false},
	} {
		if got := jobsLeft(c.content, "php-fpm-8.3", moving); got != c.want {
			t.Errorf("%s: got %v", name, got)
		}
	}
}
