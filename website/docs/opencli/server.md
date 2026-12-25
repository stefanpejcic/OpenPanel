---
sidebar_position: 16
---

# Server

Scripts for managing the server.

## Logrotate

Reads configuration: [`logrotate_enable`](/docs/opencli/config/#logrotate_enable) [`logrotate_size_limit`](/docs/opencli/config/#logrotate_size_limit) [`logrotate_retention`](/docs/opencli/config/#logrotate_retention) [`logrotate_keep_days`](/docs/opencli/config/#logrotate_keep_days) and configures logrotate for caddy, openpanel, syslog.

When the distribution already rotates syslog (`/etc/logrotate.d/rsyslog` on Ubuntu and Debian), it adds `maxsize` with the `logrotate_size_limit` value to that file, so syslog is rotated as soon as it grows past the limit instead of once a week. It also makes `/etc/logrotate.d/lfd` (installed by CSF) not group-writable, otherwise logrotate skips it and every run fails.

It also makes `/var/log/openpanel/updates/` and the update logs in it readable only by root, and masks passwords, secrets and tokens that older updates wrote to them.

If journald has no `SystemMaxUse` set, it limits the journal to 1G with `/etc/systemd/journald.conf.d/openpanel.conf`, since container output is stored there too.

Website logs are rotated only by logrotate. Caddy's own rotation is turned off in `/etc/openpanel/caddy/templates/domain_log`, which applies after Caddy is restarted. Logrotate itself runs once a day, so `/etc/cron.hourly/openpanel-caddy-logs` checks every hour if a website log is over `logrotate_size_limit`.

```bash
opencli server-logrotate
```

<details>
  <summary>Example output</summary>

```bash
# opencli server-logrotate
Caddy log rotation configured.
Caddy no longer rotates website logs itself, applies after Caddy is restarted.
Syslog already rotated by /etc/logrotate.d/rsyslog, added maxsize 100m to it.
Journald limited to 1G.
OpenPanel log rotation configured.
```
</details>

To rotate only the website logs that are due now, which is what the hourly cron job does:

```bash
opencli server-logrotate --run
```

It prints nothing when it succeeds.

## Migrate

Migrates all data from this server to another.

Usage: 
```bash
opencli server-migrate -h <DESTINATION_IP> --user root --password <DESTINATION_PASSWORD>
```

<details>
  <summary>Example output</summary>

```bash
# opencli server-migrate -h 203.0.113.20 --user root --password 'DestinationPass'
Checking available disk on destination server ...
There is enough disk space on destination server.
Creating system users on remote server ...
Syncing files (/home directory) ...
[OK] Files have been copied to the remote server.

Enabling rootless podman for all users ...
Setting linger for: stefan
Enabling rootless podman for: stefan (1/3) ...
[OK] Context stefan processed
...
Syncing /var/log/openpanel ...
Syncing /var/log/caddy/ ...
Syncing /usr/local/mail/openmail ...
Syncing mailboxes from /var/mail/ ...
Syncing /etc/csf/ ...
Syncing /etc/bind ...
Updated DNS zone for domain example.com - /etc/bind/zones/example.com.zone
Syncing /etc/openpanel ...
Replacing 198.51.100.10 with 203.0.113.20 in stack and Caddy configuration ...
Syncing system cronjobs...
Exporting panel databases ...
Importing panel databases on 203.0.113.20 ...
[OK] Panel databases imported.
Syncing /root/docker-compose.yml and /root/.env ...
Replacing 198.51.100.10 with 203.0.113.20 in stack and Caddy configuration ...
Restoring user quotas ...
...
Checking podman context for user: stefan
Starting containers for context: stefan (1/3)...
...
Restarting services on 203.0.113.20 server ...
Starting mailserver and webmail on 203.0.113.20 server ...
Recalculating disk and inodes usage for all users on 203.0.113.20 ...
[OK] Sync complete
```
</details>

If the destination is this same server (its IP, hostname or `localhost`), the migration stops before anything is copied:

<details>
  <summary>Example output</summary>

```bash
# opencli server-migrate -h 198.51.100.10 --user root --password 'DestinationPass'
Migration started, log file: /var/log/openpanel/admin/migrations/198.51.100.10_2026-10-12_10-00-00.log
PID: 12345
FATAL ERROR: 198.51.100.10 is this server. Set the IP of the destination server.
```
</details>

All available flags:
```bash
opencli server-migrate -h <remote_host> -u <remote_user> [--password <password>] [--force] [--no-throttle] [--exclude-home] [--exclude-logs] [--exclude-csf] [--exclude-mail] [--exclude-bind] [--exclude-openpanel] [--exclude-mysql] [--exclude-stack] [--exclude-postupdate] [--exclude-users] [--exclude-contexts]
```

- `-h`, `--host` - destination server IP.
- `-u`, `--user` - SSH user on the destination server.
- `--password` - SSH password for the destination server.
- `--force` - skip checking if the destination server already has users. It doesn't skip the check that the destination isn't this same server.
- `--no-throttle` - copy at normal priority. By default rsync runs at low CPU and IO priority (`nice -n19`, `ionice -c3`).
- `--exclude-csf` - don't sync `/etc/csf/` firewall configuration.
- `--exclude-contexts` - don't set up rootless Podman for users on the destination server.
- `--exclude-*` - skip syncing that part of the data (home directories, logs, mail, DNS zones, OpenPanel configuration, MySQL, root docker stack, post-update scripts, users).

The destination server needs a fresh OpenPanel install with no users. The panel database is copied with a dump instead of its data files, containers are recreated on the destination from each user's volumes, and the old server IP is replaced with the new one in DNS zones, `/root/docker-compose.yml`, `/root/.env`, the Caddy configuration and `openpanel.config`. The same containers that are running on this server are started on the destination.
