---
sidebar_position: 7
---

# Cron jobs

**Server > Scheduled actions** lets Administrators view the scheduled cron tasks used by OpenPanel, modify their schedules, or enable/disable logging to the file `/var/log/openpanel-cron.log`.

The schedule has 5 fields: minute, hour, day, month and weekday (0-6, 0 is Sunday). Below them it says in words when the job runs, like *Every 5 minutes* or *Every day at 06:15*, and changes while you type. Click a field to see which one it is and what it accepts, a value cron wouldn't accept turns red. A date that doesn't exist, like February 31st, shows the job as *Disabled*. Click **Save** to apply the changes.

Each job shows a one-line description of what that command does and a **Learn more** link to its [OpenCLI](/docs/opencli/intro/) docs page.

A warning is shown above the table for any job with an invalid schedule, or a schedule that can never run (for example `59 23 31 2 *`, the 31st of February), since that job is effectively disabled. `opencli docker-backup` is skipped when it uses its default *Disabled* schedule, since admin-configured backups are off by default.

![Scheduler page listing OpenPanel system jobs with their cron schedule fields and command](/img/openadmin-screenshots/advanced/crons-page.png#gh-light-mode-only)
![Scheduler page listing OpenPanel system jobs with their cron schedule fields and command](/img/openadmin-screenshots/advanced/crons-page_dark.png#gh-dark-mode-only)


Changing schedules may cause some OpenPanel features to stop working correctly. Only adjust these settings if:

- You need to fine-tune execution on servers with limited resources, or
- You have been advised to do so by OpenPanel support.

These cron jobs are essential for OpenPanel’s internal operations.

One of them, `opencli docker-crons`, runs every minute and starts the [cron jobs of all accounts](/docs/panel/cronjobs/). If you disable it, no user cron job runs.

If you want to add your own custom cron jobs, use the root user’s crontab.

## Bulk actions

Tick the checkbox of one or more cron jobs, or the checkbox in the table header to select all cron jobs shown by the current search. A bar appears at the bottom of the page with the number selected, a **Clear** link and these actions:

![Two cron jobs selected with the bulk actions bar offering Change schedule, Disable, Logging on and Logging off](/img/openadmin-screenshots/advanced/crons-bulk.png#gh-light-mode-only)
![Two cron jobs selected with the bulk actions bar offering Change schedule, Disable, Logging on and Logging off](/img/openadmin-screenshots/advanced/crons-bulk_dark.png#gh-dark-mode-only)

| Action | What it does |
|---|---|
| **Change schedule** | Sets the schedule you enter as 5 fields, like `0 3 * * *` (minute hour day month weekday). |
| **Disable** | Sets the schedule to `59 23 31 2 *` (February 31st), so the job never runs until you give it a new schedule. |
| **Logging on** | Logs each run of the selected jobs to `/var/log/openpanel-cron.log`. |
| **Logging off** | Stops logging the runs of the selected jobs. |

A job keeps its logging setting when you change its schedule, and its schedule when you turn logging on or off. Click an action, confirm it, and it runs on the selected cron jobs one after another. When it's done the page reloads with a notice listing the cron jobs it worked for, or which ones failed and why.
