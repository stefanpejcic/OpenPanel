package crons

import (
	"log"
	"net/http"
	"time"

	appctx "gist.github.com/stefanpejcic/openpanel/internal/app"
	"gist.github.com/stefanpejcic/openpanel/internal/modules/php"
	"gist.github.com/stefanpejcic/openpanel/internal/web"
)

var (
	cronjobsPage    = web.LoadPage("system/cronjobs.html")
	cronjobsNewPage = web.LoadPage("system/cronjobs_new.html")
)

// CronjobsPageData is system/cronjobs.html's template context, covering both view=table and view=code
type CronjobsPageData struct {
	web.LayoutData
	LogJob         string
	View           string
	Service        string
	CrontabContent string
	Services       []string
	CronJobs       []CronJob
	ScheduleIssues []ScheduleIssue
	Summary        CronSummary
	Timezones      []string
	UserContext    string
	Created        string // name of the job just added, its row is highlighted
}

// CronRow is what a jobs table row shows on top of the job itself
type CronRow struct {
	Text    string // the schedule in words, "" when there's no short way to say it
	NextRun string // RFC3339, "" when paused or the schedule doesn't parse
	Invalid bool
}

// Row describes one job for the table, run times in the cron time zone
func (d CronjobsPageData) Row(j CronJob) CronRow {
	row := CronRow{Text: describeSchedule(d.T, j.Schedule)}
	loc, err := time.LoadLocation(d.Summary.TimeZone)
	if err != nil {
		loc = time.UTC
	}
	runs, err := nextJobRuns(d.UserContext, j, time.Now(), 1, loc)
	if err != nil {
		row.Invalid = true
		return row
	}
	if !j.Disabled && len(runs) > 0 {
		row.NextRun = runs[0].Format(time.RFC3339)
	}
	return row
}

func renderCronjobsCodePage(a *appctx.App, w http.ResponseWriter, r *http.Request, userContext, crontabContent string) {
	layout, _, err := web.BuildLayoutData(a, w, r, "Cron file editor")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	data := CronjobsPageData{LayoutData: layout, View: "code", Service: serviceBar(userContext), CrontabContent: crontabContent}
	if err := cronjobsPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("CRONS - code view template render error: %v", err)
	}
}

// renderCronjobsLogsPage renders the Logs tab, job preselects the job filter
func renderCronjobsLogsPage(a *appctx.App, w http.ResponseWriter, r *http.Request, userContext string, cronJobs []CronJob, job string) {
	layout, _, err := web.BuildLayoutData(a, w, r, "Cron job logs")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	data := CronjobsPageData{LayoutData: layout, View: "logs", Service: serviceBar(userContext), CronJobs: cronJobs, LogJob: job}
	if err := cronjobsPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("CRONS - logs view template render error: %v", err)
	}
}

func renderCronjobsTablePage(a *appctx.App, w http.ResponseWriter, r *http.Request, userContext string, services []string, cronJobs []CronJob, scheduleIssues []ScheduleIssue, loc *time.Location) {
	layout, _, err := web.BuildLayoutData(a, w, r, "Cron jobs")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	layout.BulkActions = cronBulkActions(layout.T, services)
	data := CronjobsPageData{
		LayoutData: layout, View: "table", UserContext: userContext, Service: serviceBar(userContext), Services: services, CronJobs: cronJobs,
		ScheduleIssues: scheduleIssues, Summary: cronSummary(userContext, cronJobs, time.Now(), loc), Timezones: php.AvailableTimezones(),
	}
	if c := r.URL.Query().Get("created"); c != "" {
		for _, j := range cronJobs {
			if j.Comment == c {
				data.Created = c
				break
			}
		}
	}
	if err := cronjobsPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("CRONS - table view template render error: %v", err)
	}
}

// CronjobsNewPageData is system/cronjobs_new.html's template context.
type CronjobsNewPageData struct {
	web.LayoutData
	Service    string
	Containers []string
	// the form picks these when the command looks like PHP or a MySQL/MariaDB client, "" when the user doesn't have them
	PHPContainer string
	DBContainer  string
	JobNames     []string // existing names, a typed name can't repeat one
	TimeZone     string
}

func renderCronjobsNewPage(a *appctx.App, w http.ResponseWriter, r *http.Request, userContext string, containers []string, phpContainer, dbContainer string, names []string, tz string) {
	layout, _, err := web.BuildLayoutData(a, w, r, "New cron job")
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	data := CronjobsNewPageData{LayoutData: layout, Service: serviceBar(userContext), Containers: containers, PHPContainer: phpContainer, DBContainer: dbContainer, JobNames: names, TimeZone: tz}
	if err := cronjobsNewPage.Render(w, http.StatusOK, data); err != nil {
		log.Printf("CRONS - new template render error: %v", err)
	}
}
