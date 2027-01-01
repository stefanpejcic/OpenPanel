---
sidebar_label: "OpenPanel Cron Troubleshooting Guide"
---

# Cron Job Not Running? Troubleshooting Guide

This is a **generic troubleshooting guide** for OpenPanel cron jobs.

------------------------------------------------------------------------

## **1) How cron works in OpenPanel**

In OpenPanel:

-   Your jobs are **not in `/etc/crontab`**, they are in **`/home/USERNAME/crons.ini`**.
-   The system cron of the server runs `opencli docker-crons` every minute,
    which starts the jobs that are due in all accounts.
-   Each job runs **inside the container you picked for it** (e.g. `openlitespeed`,
    `nginx`, `php-fpm-8.4`), with the CPU and memory limits of the account.
-   The command is **not run in a shell**. Pipes, `&&` and redirects need `sh -c '...'`.
-   The output of every run is in the log of the account.

Steps with `opencli` or files in `/etc` and `/var/log` need root access to the server.

------------------------------------------------------------------------

## **2) Run the command manually (is it even cron-related?)**

Before troubleshooting cron, always verify that the command itself
works.

Access the user container terminal:
https://openpanel.com/docs/panel/containers/terminal/#accessing-the-terminal

Inside the container, run your command manually, for example:

``` bash
php -q /var/www/html/example.com/apps/console/console.php example-task
```

### If this fails:

-   The issue is **NOT cron**
-   Fix the error first (missing PHP extensions, wrong path,
    permissions, app config, etc.)

Only continue with cron troubleshooting **after this works manually.**

------------------------------------------------------------------------

## **3) Check that the server starts the jobs**

The system cron has to be running, on AlmaLinux and Rocky Linux the service is `crond`:

``` bash
systemctl status cron
```

and `/etc/cron.d/openpanel` has to have the line that starts the jobs:

``` bash
grep docker-crons /etc/cron.d/openpanel
```

``` bash
* * * * * root /usr/local/bin/opencli docker-crons >> /var/log/openpanel/admin/cron.log 2>&1
```

If the line is missing, restore the default file with `opencli update --cron`. This replaces any schedules changed on **OpenAdmin > Server > Scheduled actions**.

If the jobs of an account can't be started at all, for example because its containers can't be listed, the error is written to `/var/log/openpanel/admin/cron.log`.

------------------------------------------------------------------------

## **4) Verify the cron file format (`crons.ini`)**

Check the user's cron file:

``` bash
cat /home/USERNAME/crons.ini
```

A correct job looks like this:

``` ini
[job-exec "example-job"]
schedule = * * * * *
container = openlitespeed
command = php -q /var/www/html/example.com/apps/console/console.php example-task
```

The schedule has 5 fields like in crontab (minute, hour, day, month, weekday), or is a descriptor like `@daily` or `@every 5m`.

### Common mistakes

❌ Shell syntax without a shell:

``` ini
command = cd /var/www/html/example.com && php cron.php
```

✅ Give it a shell:

``` ini
command = sh -c 'cd /var/www/html/example.com && php cron.php'
```

The **Run now** button uses a shell, so a command can work there and still fail on schedule.

❌ Using host PHP path:

``` bash
/usr/local/lsws/lsphp84/bin/php
```

✅ Use container PHP instead:

``` bash
php
```

❌ Wrong container:

``` ini
container = web
```

✅ Must match the actual container:

``` ini
container = openlitespeed
```

------------------------------------------------------------------------

## **5) Check cron execution logs (very important)**

OpenPanel provides per-job execution logs.

Cron job logs: https://openpanel.com/docs/panel/cronjobs/#logs

On the server the same log is in:

``` bash
tail -n 50 /var/log/openpanel/user/cron/USERNAME.log
```

Look for:

| In the log | Meaning |
|---|---|
| `failed: true, ... error: error non-zero exit code: 1` | The command ran and ended with an error, read its `StdOut` and `StdErr` lines |
| `container php-fpm-8.4 is not running` | The service of the job is stopped, or the job names the wrong one |
| `skipped: true, error: the previous run is still going` | **No overlap** is on and the job takes longer than its interval |
| `skipped: true, error: 10 jobs of the account are already running` | The job waited 10 minutes for a free place |
| No lines for the job | It isn't due yet (check the time zone), it's disabled, the account is suspended or has no running container |

------------------------------------------------------------------------

## **6) Verify paths inside the container**

Paths inside the container may differ from host paths.

Open a shell inside the container:

``` bash
opencli docker USERNAME CONTAINER
```

then run:

``` bash
ls /var/www/html
```

Confirm that:

    /var/www/html/example.com/

actually exists inside the container.

------------------------------------------------------------------------

## **7) Accounts that still have a cron container**

An account that couldn't be [moved to `opencli docker-crons`](/docs/opencli/docker/#cron-jobs) keeps its own `cron` container, and it's shown on **Processes & services > Services**. Its jobs run as before: read its log with `opencli podman USERNAME logs cron`, or see why it wasn't moved and try again:

``` bash
opencli docker-crons migrate USERNAME
```

------------------------------------------------------------------------

## **8) Validate correct container selection**

Make sure the job uses the correct container:

  App type              Likely container
  --------------------- ------------------
  OpenLiteSpeed + PHP   `openlitespeed` or `php`
  Nginx + PHP       `nginx` or `php`
  Standalone container     `CONTAINER_NAME`

If you pick the wrong one → job fails.

------------------------------------------------------------------------

## **9) Generic working cron template**

For an app hosted at `example.com`:

``` ini
[job-exec "task-1"]
schedule = * * * * *
container = openlitespeed
command = php -q /var/www/html/example.com/apps/console/console.php task-1

[job-exec "task-2"]
schedule = */5 * * * *
container = openlitespeed
command = php -q /var/www/html/example.com/apps/console/console.php task-2

[job-exec "task-hourly"]
schedule = @hourly
container = openlitespeed
command = php -q /var/www/html/example.com/apps/console/console.php hourly

[job-exec "task-daily"]
schedule = @daily
container = openlitespeed
command = php -q /var/www/html/example.com/apps/console/console.php daily
```

------------------------------------------------------------------------

## **10) Quick troubleshooting decision tree**

### ❓ "Cron doesn't run at all"

Check:

- Is the system cron running, and is the `docker-crons` line in `/etc/cron.d/openpanel`?
- Does `/home/USERNAME/crons.ini` exist, and is the job enabled?
- Is the account suspended, or the container of the job stopped?

### ❓ "Cron runs but command fails"

Check: - Run manually inside container first\
- Check cron logs in OpenPanel\
- Check container logs

### ❓ "Cron runs but the app still complains"

Check: - App logs inside `/var/www/html/example.com/.../logs/`\
- File permissions inside the container
