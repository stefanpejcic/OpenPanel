---
sidebar_label: "OpenAdmin System Crons"
---

# System Cron Jobs Explained

Cron jobs used by OpenPanel are configured in the **`/etc/cron.d/openpanel`** file and should **not be edited manually**. Schedules and logging can be changed from [OpenAdmin > Server > Scheduled actions](/docs/admin/advanced/crons), and the whole file is replaced with the default one when running [`opencli update --cron`](/docs/opencli/update/).

Each job logs a line to `/var/log/openpanel/admin/cron.log` when it runs.

If you need to customize or add system cron jobs, use the **root user's crontab**.


## docker-crons
Command `opencli docker-crons` runs the [cron jobs of all accounts](/docs/panel/cronjobs/) that are due that minute, inside each account's own containers. If you disable it or stop the system cron service, no user cron job runs. On update, OpenPanel sets systemd to start the system cron service again if it stops by itself.

- **Default schedule:** every minute (`* * * * *`)
- **Documentation:** [opencli docker-crons](/docs/opencli/docker/#cron-jobs)


## docker-collect_stats --all
Command `opencli docker-collect_stats --all` collects the container stats for all users. This data is visible to end-users from the *Resource Usage* page, and to Administrators from the *Users > single user* page.

- **Default schedule:** hourly (`0 * * * *`)
- **Documentation:** [opencli docker-collect_stats](/docs/opencli/docker/#collect-stats)


## user-quota
Command `opencli user-quota` generates the disk and inodes usage report for all users and saves it to `/etc/openpanel/openpanel/quota_report.json`.

- **Default schedule:** every 30 minutes, at 7 and 37 minutes past the hour (`7,37 * * * *`)
- **Documentation:** [opencli user-quota](/docs/opencli/user/#quota)


## email-usage --all
Command `opencli email-usage --all` refreshes the cached list of every user's email accounts with their disk usage and quota, which OpenPanel reads.

- **Default schedule:** every 12 hours (`0 */12 * * *`)
- **Documentation:** [opencli email-usage](/docs/opencli/email/#usage)


## domains-ssl --notify
Command `opencli domains-ssl --notify` emails users about SSL certificates of their domains that fail to renew or expire soon, if they turned on that notification.

- **Default schedule:** daily at 06:15 (`15 6 * * *`)
- **Documentation:** [opencli domains-ssl](/docs/opencli/domains/#notify)


## email-sni sync
Command `opencli email-sni sync --quiet` gives `mail.<domain>` and `webmail.<domain>` of every domain that points to the server their own certificate, so mail apps don't get a certificate name mismatch.

- **Default schedule:** every 4 hours at minute 45 (`45 */4 * * *`)
- **Documentation:** [opencli email-sni](/docs/opencli/email/#email-sni)


## email-ratelimit --notify
Command `opencli email-ratelimit --notify` checks the mailserver log for emails rejected by the hourly sending limit and notifies the owners of those accounts, at most once a day.

- **Default schedule:** every 30 minutes (`*/30 * * * *`)
- **Documentation:** [opencli email-ratelimit](/docs/opencli/email/)


## domains-stats
Command `opencli domains-stats` parses (Caddy) access logs for all active users and their domains.

- **Default schedule:** daily at 02:30 (`30 2 * * *`)
- **Documentation:** [opencli domains-stats](/docs/opencli/domains/#stats)


## websites-pagespeed --all
Command `opencli websites-pagespeed --all` collects **Google PageSpeed** data for all websites on the server. This data is visible to end-users from Site Manager and WP Manager pages.

If a user has configured PageSpeed API keys, those will be used automatically for all their domains.

- **Default schedule:** daily at 04:00 (`0 4 * * *`)
- **Documentation:** [opencli websites-pagespeed](/docs/opencli/websites/#pagespeed)


## websites-vulnerability --all
Command `opencli websites-vulnerability --all` scans all WordPress websites on the server for known vulnerabilities in their plugins and themes.

- **Default schedule:** at 05:00 every second day (`0 5 */2 * *`)
- **Documentation:** [opencli websites-vulnerability](/docs/opencli/websites/#vulnerability)


## user-daily_summary --all
Command `opencli user-daily_summary --all` saves the previous day's summary for every user with the Daily Summary module, and emails it to users who turned it on.

- **Default schedule:** daily at 06:15 (`15 6 * * *`)
- **Documentation:** [opencli user-daily_summary](/docs/opencli/user/#daily-summary)


## openadmin daily-summary
Command `openadmin daily-summary` saves the [Administrator's daily summary](/docs/admin/daily-summary/) of the previous day to `/etc/openpanel/openadmin/summaries/<date>.json`.

- **Default schedule:** daily at 06:45 (`45 6 * * *`)


## user-error_report --all
Command `opencli user-error_report --all` emails users the errors found in their websites' logs in the last 24 hours, if they turned on the daily error report.

- **Default schedule:** daily at 07:30 (`30 7 * * *`)
- **Documentation:** [opencli user-error_report](/docs/opencli/user/#error-report)


## files-calculate_resellers_storage
Command `opencli files-calculate_resellers_storage` calculates the total disk usage of each reseller's users and saves it to the reseller's limits file `/etc/openpanel/openadmin/resellers/<reseller>.json`.

- **Default schedule:** every 4 hours (`0 */4 * * *`)
- **Documentation:** [opencli files-calculate_resellers_storage](/docs/opencli/files/#resellers-storage)


## update
Command `opencli update` checks for OpenPanel updates and performs them if `autopatch` or `autoupdate` are enabled.

- **Default schedule:** daily at 00:15 (`15 0 * * *`)
- **Documentation:** [opencli update](/docs/opencli/update/)


## domains-ratelimit trusted sync
Command `opencli domains-ratelimit trusted sync --quiet` copies the IPs from `/etc/csf/csf.allow` and `/etc/csf/csf.ignore` to the list of visitor IPs that skip the website rate limits.

- **Default schedule:** every 5 minutes (`*/5 * * * *`)
- **Documentation:** [opencli domains-ratelimit](/docs/opencli/domains/#trusted-ips)


## ftp-users
Command `opencli ftp-users` recreates the FTP users file that displays users in OpenAdmin interface.

- **Default schedule:** every 8 hours (`0 */8 * * *`)
- **Documentation:** [opencli ftp-users](/docs/opencli/ftp/#users)


## email-server pflogsumm
Command `opencli email-server pflogsumm` generates an **HTML email summary report**, visible in **OpenAdmin > Emails > Summary reports**.

- **Default schedule:** daily at 01:45 (`45 1 * * *`)
- **Documentation:** [opencli email-server pflogsumm](/docs/opencli/email/#pflogsumm)


## files-purge_trash
Command `opencli files-purge_trash` purges **FileManager Trash folders** for all users, based on the `autopurge_trash` setting retention.

- **Default schedule:** daily at 04:45 (`45 4 * * *`)
- **Documentation:** [opencli files-purge_trash](/docs/opencli/files/#purge-trash)


## waf update
Command `opencli waf update` updates the default **OWASP CRS WAF rules**. Update history can be viewed with: `opencli waf update log`.

- **Default schedule:** monthly on the 1st at 00:00 (`0 0 1 * *`)
- **Documentation:** [opencli waf update](/docs/opencli/waf/#update)


## backup
Command `opencli backup` backs up the OpenPanel and OpenAdmin system configuration. User data (website files, databases, mailboxes) is not included. Runs can be viewed from **OpenAdmin > Backups > System backups > Runs**.

- **Default schedule:** weekly on Sunday at 01:00 (`0 1 * * 0`)
- **Documentation:** [opencli backup](/docs/opencli/backup/)


## files-malware_scan --all
Command `opencli files-malware_scan --all` scans website files of all users with ClamAV and quarantines any infected file found. Requires ClamAV to be enabled on the server. The scan [starts ClamAV](/docs/opencli/clamav/) if it isn't running, and it stops again 10 minutes after the scan.

- **Default schedule:** weekly on Sunday at 00:00 (`0 0 * * 0`)
- **Documentation:** [opencli files-malware_scan](/docs/opencli/files/#malware-scan)


## update --wp
Command `opencli update --wp` updates WP-CLI (`/etc/openpanel/wordpress/wp-cli.phar`) used in all PHP containers.

- **Default schedule:** monthly on the 1st at 05:55 (`55 5 1 * *`)
- **Documentation:** [opencli update](/docs/opencli/update/#wp-cli)


## domains-cloudflare
Command `opencli domains-cloudflare` updates the list of Cloudflare IP ranges used for domains that only allow traffic from Cloudflare. It does nothing while [`cloudflare_ranges`](/docs/opencli/config/#cloudflare_ranges) is `no`.

- **Default schedule:** weekly on Sunday at 00:00 (`0 0 * * 0`)
- **Documentation:** [opencli domains-cloudflare](/docs/opencli/domains/#cloudflare)


## docker-backup
Command `opencli docker-backup` executes a **backup for all users' containers**. This is disabled by default, as each end-user can then [schedule and manage their own backups from OpenPanel UI](/docs/panel/backups/).

- **Default schedule:** `59 23 31 2 *` (never runs)
- **Documentation:** [opencli docker-backup](/docs/opencli/docker/#backup), [Configuring OpenPanel Backups: Admin-configured](/docs/articles/backups/configuring-backups/#1-admin-configured)


## sentinel
Command `opencli sentinel` checks services, resource usage, traffic, logins and DNS, and sends alerts to OpenAdmin > Notifications (and email/webhook). Notifications for issues that are resolved on a later run are marked as read.

- **Default schedule:** every 5 minutes (`*/5 * * * *`)
- **Documentation:** [opencli sentinel](/docs/opencli/sentinel/)


## sentinel --report
Command `opencli sentinel --report` sends the [**daily usage report**](/docs/admin/settings/notifications) to the Administrator email address.

- **Default schedule:** daily at 11:45 (`45 11 * * *`)
- **Documentation:** [opencli sentinel](/docs/opencli/sentinel/)


## sentinel --startup
Command `opencli sentinel --startup` runs after a server reboot: it prepares the Redis temporary directory, starts stopped containers for root and all users, and sends the reboot notification.

- **Default schedule:** `@reboot`
- **Documentation:** [opencli sentinel](/docs/opencli/sentinel/)
