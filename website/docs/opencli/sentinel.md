---
sidebar_position: 22
---

# Sentinel

Sentinel is an AI-powered service that autonomously monitors your server, makes decisions, and sends alerts to the notifications center and emails.

Using the command you can check current system health and get suggestions on improving configuration:

```bash
opencli sentinel
```

<details>
  <summary>Example output</summary>

```bash
# opencli sentinel
--------------------------------------------------------------------------------
  Sentinel - OpenPanel server health monitor
--------------------------------------------------------------------------------
Checking services:
[✔] openpanel is active and responding.
[✔] admin is active.
[✔] caddy is active and responding.
[✔] podman.socket is active.
[✔] MariaDB container active and responding.
[✔] csf is active.
[✔] phpmyadmin container is active.
[✔] No OOM errors detected.
--------------------------------------------------------------------------------
Checking traffic:
[✔] No unusual traffic detected on web ports (80|443).
--------------------------------------------------------------------------------
Checking logins, resources, and DNS...
[✔] No new logins to OpenAdmin.
[✔] No active SSH sessions.
[✔] Disk 41% < threshold 85%
[✔] Load 0.42 < threshold 20.
[✔] RAM 38% < threshold 85%
[✔] CPU 7% < threshold 90%
[✔] No SWAP configured.
[✔] All nameservers resolve to local IPs.
[✔] No dead user containers found (checked in 2s).
[✔] Mail queue 0 < threshold 500
[✔] Outgoing port 25 block is off, nothing to check.
--------------------------------------------------------------------------------
All Tests Passed!
--------------------------------------------------------------------------------
20 PASS  0 WARN  0 FAIL
--------------------------------------------------------------------------------
```
</details>

### During updates

While `opencli update` or [`opencli docker-update`](/docs/opencli/docker) is replacing containers, Sentinel doesn't start, stop, recreate or prune any container, neither the system ones nor those of users, and sends no alerts about them. The skipped checks are done on its next run:

```bash
[!] Services not checked, an update is replacing containers.
[!] User containers not checked, an update is replacing containers.
```

If Sentinel is already starting containers when an update begins, the update waits for it to finish.

### Resolved issues

When a check passes again, Sentinel marks the matching unread notifications for that issue as read and resolved in OpenAdmin > Notifications, where they show a *Resolved after …* badge, since they no longer need admin attention. For example, if the OpenPanel container was reported as not running and is running on the next check, the *OpenPanel container not running!* notifications are marked as read. This applies to service and container checks (including recovery after a restart), disk, load, RAM, CPU, SWAP, web traffic, domain and nameserver checks. Event notifications like new logins, SSH logins, OOM kills and reboots are left unread.

It also sends a *Resolved: &lt;title&gt;* message by email/webhook saying when the issue was first reported, so admins who got the alert also learn that it's over.

<details>
  <summary>Example output</summary>

```bash
# opencli sentinel
...
Checking services:
[✔] openpanel is active and responding.
[✔] Issue resolved, marked notification as read: OpenPanel container not running!
...
```
</details>

### What gets emailed

- **Alerts** need admin attention. They are logged as unread with a *critical* or *warning* severity and sent by email/webhook. Service alerts say what failed, what Sentinel tried, which command to check it with, and include the last log lines. If the same alert is detected again while it's still unread, its count and last seen time are updated instead of adding a new notification or sending another email. Disk, load, RAM and SSH login checks are skipped entirely while their alert is unread, so no new crashlog is generated either. This only lasts 24 hours from when the alert was first reported: after that, an unread alert no longer blocks new ones, so a new notification (and crashlog for load) is logged and emailed again. An alert that was acknowledged in OpenAdmin stays quiet until its `muted_until` time: only its count and last seen time are updated, unless it becomes *critical*, its usage grows by 5% or more, or it comes back after it was resolved.
- **Info** entries are for things Sentinel already fixed on its own, like restarting a stopped container. They are logged as already read for history and are not emailed. If the same thing happens again within 24 hours of the first entry, that entry's count, last seen time and message are updated instead of adding a new row, so a container that keeps crashing shows up once.
- All alerts from one run are sent as **one email and one webhook**. If several email addresses or webhook URLs are set, each of them gets it. With a single alert the subject is its title, with more it's *N notifications from Sentinel on &lt;hostname&gt;* and the body lists them all. In the email each notification is shown with its severity.
- The webhook is sent as JSON with a `text` field for Slack and a `content` field for Discord, which is cut to 2000 characters since Discord rejects longer messages. The webhook title is prefixed with the server hostname and public IP, e.g. *[server.example.com (203.0.113.10)] SYSTEM REBOOT!*, so you can tell which server sent it.

Load, CPU and RAM only alert after they stay over the threshold for **2 checks in a row** (about 10 minutes with the default cron), so short spikes don't trigger alerts. CPU usage is measured over 1 second.

<details>
  <summary>Example output</summary>

```bash
# opencli sentinel
...
[!] CPU 96% > threshold 90% (1/2 checks), alerting if it stays high.
...
```
</details>

OOM kills are read from the kernel log with `journalctl -k`, at most once an hour, covering everything since the previous check (the last hour on the first run after a reboot). Both kills inside a container's memory limit and system-wide out of memory kills are counted, and the alert lists each killed process with its user, PID, container name (or short ID if the container no longer exists), memory used, time and whether it hit the container's memory limit or the server ran out of memory (at most 10, the rest are counted). Kills inside a user's rootless containers are matched to that user by the cgroup path, since the kernel reports them with a subuid.

<details>
  <summary>Example output</summary>

```bash
# opencli sentinel
...
[✘] 2 user process(es) killed by OOM since 2026-10-02 14:05
    - user stefan: php-fpm8.3 (pid 4321, container php-fpm-8.3, 512 MB) at 2026-10-02 14:31, container memory limit
    - user stefan: php-fpm8.3 (pid 4388, container php-fpm-8.3, 498 MB) at 2026-10-02 14:47, container memory limit
...
```
</details>

### User containers

Once an hour Sentinel starts any stopped containers for root and every non-suspended user. Some user containers only run when they're needed, and Sentinel starts or stops them to match:

- `cron` and `docker-proxy` run while `crons.ini` has at least one enabled job (fully commented-out, disabled jobs don't count).
- `backup` and `docker-proxy` run while `backup.env` has a remote backup destination set. `docker-proxy` is left running while a backup from `opencli docker-backup` is in progress.
- `mysql` or `mariadb` (the one set in `MYSQL_TYPE` in the user's `.env`) runs while the user has at least one database. Databases are counted from folders in the user's MySQL data volume, so Sentinel never connects to the user's MySQL to check. If there are no databases and the account is older than 2 hours, it's stopped. It's started again when the user opens the Databases page. The type the account doesn't use is never started, since both share the same data volume.
- For root, `openadmin_ftp` runs only while at least one FTP account exists (a line in any `/etc/openpanel/ftp/users/<user>/users.list`). Without FTP accounts it's stopped and not started again, `opencli ftp-add` starts it when the first account is added.
- For root, `clamav` is left stopped while nothing is scanned, the next scan [starts it](/docs/opencli/clamav/). If it doesn't start then, you get the notification *ClamAV doesn't start*. Sentinel also stops a ClamAV that was started by hand once it's idle for 10 minutes.
- For root, a stopped container with the restart policy `no` stays off. To turn off a system container, for example OpenPanel itself: `podman update --restart=no openpanel && podman stop openpanel`. The service checks report it as turned off instead of starting it, and `opencli update` doesn't start OpenPanel either. To turn it on again: `podman update --restart=always openpanel && podman start openpanel`.

Containers Sentinel stopped this way aren't counted or emailed to the user as restarted.

If Podman doesn't return a user's container list, Sentinel stops nothing for that user and leaves stopped containers for the next hourly check. Services the user needs are still checked one by one and started:

```bash
[!] stefan: could not list the containers, skipping
```

<details>
  <summary>Example output</summary>

```bash
# opencli sentinel
...
root: stopping openadmin_ftp (no FTP accounts)
stefan: stopping cron (not needed)
stefan: stopping docker-proxy (not needed)
stefan: stopping mariadb (not needed)
john: starting required container mysql
...
[!] Started/restarted 0 container(s) for root and 1 container(s) across 1 user(s) in 3s. Per user: john: 1.
...
```
</details>

### Rate limits

When **Visitors blocked by rate limit** is turned on in **OpenAdmin > Settings > Notifications** (`ratelimit=yes` in `/etc/openpanel/openadmin/config/notifications.ini`, off by default), Sentinel checks every 6 hours whether visitors got *429 Too Many Requests* from the [request rate limits](/docs/admin/domains/ratelimit/). It reads the last 6 hours of every domain's access log with `opencli domains-ratelimit stats --all --hours 6 --json`.

If any domain had blocked requests, a *Rate limit reached on N domain(s)* warning lists up to 10 domains with how many requests were blocked and the IP blocked the most. Each domain's owner who turned on **Visitors blocked by rate limit** on their [Notifications](/docs/panel/account/notifications/#visitors-blocked-by-rate-limit) page also gets an email about their own domains.

<details>
  <summary>Example output</summary>

```bash
# opencli sentinel
...
[!] Rate limits blocked visitors on 2 domain(s) in the last 6h.
stefan: notified about rate limited domains.
...
# opencli sentinel
...
[✔] Rate limit check skipped (last run 1h 12m ago).
...
```
</details>

### Disk cleanup

When disk usage on `/` is over the `du` threshold, Sentinel tries to free space on its own, safest step first, and stops as soon as the disk is back under the threshold:

1. Vacuum the systemd journal to 500MB (`journalctl --vacuum-size=500M`).
2. Clear the package manager cache (`apt-get clean`, `dnf clean all` or `yum clean all`).
3. Delete old logs: crashlogs and reports in `/var/log/openpanel/admin/` older than 7 days, update logs in `/var/log/openpanel/updates/` older than 30 days, rotated archives in `/var/log` (`*.gz`, `*.1`, `*.old`, not `wtmp`/`btmp`) older than 7 days, and Sentinel/OpenCLI temp files in `/tmp` older than a day.
4. Shrink every log in `/var/log` that uses more than 1GB to its last 100MB, in place so Caddy and other services keep writing to it. The journal, `lastlog`, `wtmp` and `btmp` are skipped.
5. Remove untagged images older than 24 hours for the server and every user, and images from the shared image store `/var/lib/containers/shared-storage` that no container of root or any user uses and that weren't pulled in the last 24 hours. If a container list can't be read, no images are removed from the shared store. Containers are never deleted, also when they are stopped.
6. Empty the Trash of every user, same as *Empty Trash* in the File Manager (`/home/USERNAME/.local/share/Trash`, the `.trash_restore` list is kept but emptied). Trash folders that are symlinks are skipped. This is last because it's the only step that deletes user data.

The *Running out of Disk Space!* alert then says how much each step freed, where the disk is now, which logs were shrunk, which images were removed and whose Trash was emptied, e.g. *Disk was 91%, Sentinel freed 3.1GB and it is now at 82% (threshold 85%). Cleaned up systemd journal: 1.2GB, package cache: 300MB, old and rotated logs: 1.6GB. Stopped once the disk was under the threshold.* If the disk is still over the threshold after every step, it also suggests `du -xh / --max-depth=2 | sort -rh | head` to find what is using the space. The cleanup runs at most once every 24 hours, until then only the alert is sent.

<details>
  <summary>Example output</summary>

```bash
# opencli sentinel
...
[!] Disk was 91%, sentinel freed 3.1GB, disk is now at 82%. Cleaned up systemd journal: 1.2GB, package cache: 300MB, old and rotated logs: 1.6GB. Stopped once the disk was under the threshold.
...
# opencli sentinel
...
[✘] Disk was 93% > threshold 85%, cleanup freed 1.1GB and it is still at 92%. Cleaned up systemd journal: 200MB, package cache: 0B, old and rotated logs: 100MB, logs over 1GB: 0B, unused images: 300MB, users' Trash: 512MB. Removed 1 unused image(s) from the shared store: docker.io/library/redis:7.4. Emptied the Trash of 1 user(s): stefan (512MB).
...
```
</details>

### Disk health

On a dedicated server, Sentinel reads once an hour what the SATA and NVMe disks report about themselves (SMART) and sends an alert when one has a problem. It reads this straight from the disk, no package is needed. It only reads, doesn't run disk tests and doesn't wake up a sleeping disk. On a virtual server the check is skipped, because it only sees the host's virtual disk.

| Alert | When | Severity |
|---|---|---|
| *Disk sda is failing* | the disk reports that it's about to fail | critical |
| *Disk sda is read-only* | an NVMe disk stopped accepting writes | critical |
| *Disk sda has no spare blocks left* | an NVMe disk is under its own minimum of spare blocks | critical |
| *Disk sda stopped answering* | no answer on 2 checks in a row | critical |
| *Disk sda disappeared* | the disk was there on the last check and isn't anymore, it's forgotten after 7 days | critical |
| *Disk sda has 16 unreadable sectors*, *Disk nvme0n1 had 3 read errors* | any, again when the number doubles, critical from 10 | warning |
| *Disk sda has 24 bad sectors* | any, again when the number doubles | warning |
| *Disk sda is almost worn out* | an SSD used 90% of the writes it's made for, again at 100% | warning |
| *Disk sda is too hot* | 2 checks in a row at 60°C (HDD), 70°C (SSD) or 80°C (NVMe) | warning |

USB disks are skipped. Disks behind a hardware RAID controller can't be read directly, they are checked only if `smartctl` is already installed on the server. The last result is saved in `/var/lib/openpanel/disk_health.json` and shown in OpenAdmin > Server > Resource usage, under Disk usage.

`opencli admin notifications update smart no` turns the alerts off, or the **Disk problems (SMART)** switch on OpenAdmin > Settings > Notifications.

<details>
  <summary>Example output</summary>

```bash
# opencli sentinel
...
[✔] Disk health is good (4 disks).
...
# opencli sentinel
...
[✘] Disk sdc is failing. Disk sdc (ST4000NM0035, serial ZC1A2B3C) reports that it's about to fail. Back up its data now and replace the disk.
[!] Disk sdc has 24 bad sectors. Disk sdc (ST4000NM0035, serial ZC1A2B3C) moved the data from bad sectors to spare ones, nothing is lost yet. Make sure there is a backup, you get another alert if the number doubles.
...
# opencli sentinel
...
[✔] Disk health check skipped, this is a virtual server.
...
```
</details>

### Top users

High load, CPU and RAM alerts name the 3 users using the most CPU (or RAM for the RAM alert), read from each user's `user-UID.slice` cgroup, e.g. *Top users: stefan (45% CPU, 1.2GB RAM, 3% IO wait), pejcic (12% CPU, 800MB RAM, 0% IO wait).* CPU is the share of all server cores over one second and IO wait is the `some avg10` value from the slice's `io.pressure`. Each user is already capped by their plan's CPU and RAM limits on that slice, so Sentinel only reports them and doesn't throttle anyone.

### Blocking abusive IPs

An IP with more than `max_conn_per_ip` connections to port 80 or 443 is blocked with `csf -td` for 60 minutes, and CSF unblocks it on its own after that. If CSF isn't installed, the alert says the IP was not blocked. Sentinel never blocks IPv6 addresses, IPs in the SSH whitelist from OpenAdmin > Settings > Notifications, private ranges, the server's own IPs, IPs in `/etc/csf/csf.allow` or `/etc/csf/csf.ignore`, or Cloudflare ranges (read from `trusted_proxies` in the Caddyfile). The *High traffic from* alert says for every IP whether it was blocked, and if not, why.

On a possible SYN flood, Sentinel also turns on SYN cookies (`net.ipv4.tcp_syncookies=1`) if they're off, until the next reboot, and says so in the *Possible SYN flood* alert.

<details>
  <summary>Example output</summary>

```bash
# opencli sentinel
...
Checking traffic:
[✘] High connections from 203.0.113.5 on port 443: 812
    [→] blocked for 60 min
    [→] Domain hit: example.com
[✘] High connections from 104.16.5.5 on port 443: 640
    [→] not blocked: Cloudflare
    [→] Domain hit: example.com
...
# opencli sentinel
...
[✘] Possible SYN flood on :443 — 1500 in SYN_RECV
    [→] Sentinel turned on SYN cookies (net.ipv4.tcp_syncookies=1) until the next reboot.
...
```
</details>

### What the traffic alerts tell you

When there is something to report, Sentinel reads the last 10 minutes from the end of the access logs in `/var/log/caddy/domlogs/`, at most 8 MB per domain and 64 MB together. If a busy log has more than that, the number of requests ends with a `+`. The part of an address after `?` is never saved, since it can hold tokens.

| Alert | What it has |
|---|---|
| *High traffic from* | The websites the IP opened and the accounts they belong to, the pages it opened most with the answer of the server, the browser it reported, the number of requests and how many were refused (4xx), and how much was sent. |
| *Possible SYN flood* | The number of different IPs, the 5 with the most half-open connections, whether SYN cookies are on, and the number of working connections. These connections are never completed, so there is no website or page to show. |
| *High total connections* | The websites with the most requests, the IPs with the most connections, and the pages opened most. |

When most of the requests are clearly the same thing, the alert says so in one sentence: guessing passwords on a WordPress login, a scan for pages that don't exist, one page opened over and over, or a crawler. An IP with connections but no finished requests may only be holding them open. For a SYN flood it says whether blocking helps, because a flood from many IPs with a few connections each usually uses fake addresses.

Emails and webhooks have the main part of it as text.

### Mail queue

Sentinel checks the queue of the `openadmin_mailserver` container on every run. When more than 500 emails are waiting, not counting ones on hold, a *Large mail queue!* alert lists the 5 senders with the most queued emails and the OpenPanel user each one belongs to. A sudden big queue from one mailbox usually means its password was stolen or a website form is abused by spammers.

The threshold is `mail_queue` in `notifications.ini`, 500 when the key is missing, and `0` turns the check off. Change it on OpenAdmin > Settings > Notifications > Mail queue, or with `opencli admin notifications update mail_queue 200`.

Sentinel also puts all queued emails of the top sender on hold if it has at least half of the threshold queued (250 by default) and belongs to a local account. `opencli admin notifications update mail_hold no` turns that off, the alert still fires. Bounces and relayed mail are never held. Held emails are not delivered until you release them with `opencli email-server unhold ALL` (or one `QUEUE_ID`), or delete them with `opencli email-server delete QUEUE_ID`, see them with `opencli email-server queue`. Once the queue is back under the threshold, the alert is marked as resolved.

<details>
  <summary>Example output</summary>

```bash
# opencli sentinel
...
[✔] Mail queue 3 < threshold 500
...
# opencli sentinel
...
[✘] Mail queue 650 > threshold 500. Sentinel put 600 email(s) from info@example.com on hold. Review them with: opencli email-server queue, then release them all with: opencli email-server unhold ALL or delete one with: opencli email-server delete QUEUE_ID.
...
# opencli admin notifications update mail_queue 0
Updated mail_queue to 0
# opencli sentinel
...
[!] Mail queue checks are disabled.
...
```
</details>

### Blocked outgoing mail

With the [outgoing port 25 block](/docs/opencli/email/#outgoing-port-25-block) on, CSF logs every refused connection to the kernel log with the Linux user it came from. On every run Sentinel reads the new lines and, when an account tried to connect straight to other mail servers, writes one *Websites tried to send mail on port 25* alert that lists each account with its number of attempts and mail servers. Malware on a hacked website sends spam this way, so the accounts in the alert are the ones to scan.

- The check only runs while `SMTP_BLOCK = "1"` in `/etc/csf/csf.conf`, and covers the ports in `SMTP_PORTS`.
- The first run after the block is turned on only sets the starting point, so older lines are not reported.
- CSF logs at most 30 blocked connections a minute, so the alert says "at least".
- While the alert is unread, later detections raise its counter and don't send another email. Every detection is also written to `/var/log/openpanel/admin/smtp_block.log`.
- Linux users that are not OpenPanel accounts are listed as `system user <name>`.
- `opencli admin notifications update smtp_block no` turns the check off, or the **Blocked outgoing mail on port 25** switch on OpenAdmin > Settings > Notifications.

A website that really has to send on port 25 can be allowed with `opencli email-smtp-block allow <user>`.

<details>
  <summary>Example output</summary>

```bash
# opencli sentinel
...
[✔] Outgoing port 25 block is off, nothing to check.
...
# opencli sentinel
...
[✔] Watching for blocked outgoing mail from now on.
...
# opencli sentinel
...
[!] Blocked outgoing mail from 1 account(s) since the last check.
...
# opencli sentinel
...
[✔] No blocked outgoing mail since the last check.
...
# cat /var/log/openpanel/admin/smtp_block.log
2026-11-30 16:05:54 stefan: at least 3 attempts to 3 mail servers, at 2026-11-30 16:05
```
</details>

### Blocklists

Once a day Sentinel looks up the server's IPv4 address on every mail blocklist in `/etc/openpanel/openadmin/config/rbl.txt` (one zone per line), but only when the mail server is installed, has email accounts and doesn't send through a relay host. A listing sends a *Server IP is on a mail blocklist* alert, and the result of each day is kept in `/var/lib/openpanel/rbl/` for 90 days. The check is on by default and is turned off with **Server IP on a mail blocklist** in **OpenAdmin > Settings > Notifications** (`rbl=no` in `/etc/openpanel/openadmin/config/notifications.ini`).

Some lists, Spamhaus among them, answer "not listed" to queries that come through public DNS resolvers such as 8.8.8.8 or 1.1.1.1. Sentinel asks each list's own name servers first and falls back to the server's resolver. Before trusting a list it looks up the list's test record (`127.0.0.2`), which must come back as listed. A list that doesn't return it is named in the output as not checked and is never counted as clean. A lookup that gets no reply is tried once more and then counts as not checked.

The alert is only marked as resolved by a check that could tell: it stays while a list can't be checked and the IP was on it the last time it answered.

<details>
  <summary>Example output</summary>

```bash
# opencli sentinel
...
[✔] Server IP 203.0.113.10 is not on any of 8 mail blocklists.
...
# opencli sentinel
...
[!] Server IP 203.0.113.10 is on 1 of 8 mail blocklists.
...
# opencli sentinel
...
[!] Server IP 203.0.113.10 is not on any of the 7 mail blocklists that answered. 1 could not be checked (zen.spamhaus.org), they refuse or don't answer queries from this server.
...
# opencli sentinel
...
[✔] Blocklists already checked today.
...
```
</details>

### Timeouts

So a hung `podman` command can't stop monitoring, every podman call Sentinel makes has a timeout, each check in the parallel part (logins, disk, disk health, load, RAM, CPU, SWAP, DNS, user containers, rate limits, mail queue, mail report, blocklists, license expiry) is stopped after 10 minutes, and the whole run is stopped after 15 minutes. A stopped check sends a *Sentinel checks did not finish* alert listing which checks hung, and a stopped run sends a critical *Sentinel checks timed out!* alert. Both are resolved on the next run that finishes in time. If a previous run is still going, the new one exits with *Error: Another instance is already running.*

<details>
  <summary>Example output</summary>

```bash
# opencli sentinel
...
[✘] check_user_containers did not finish in 600s and was stopped.
...
```
</details>

### Notifications log format

Notifications are stored in `/var/log/openpanel/admin/notifications.log`, one JSON object per line:

```json
{"id":"1790279898a1b2c3","time":"2026-09-24 19:58:17","last_seen":"2026-09-24 20:08:17","count":3,"status":"unread","severity":"critical","category":"service","source":"sentinel","title":"OpenPanel container not running!","message":"Container openpanel was not running. Sentinel tried to start it, but it is still not running. ...","resolved_at":"2026-09-24 20:13:17"}
```

- `status`: `unread` or `read`
- `severity`: `critical`, `warning` or `info`
- `category`: `service`, `resources`, `security`, `dns`, `traffic`, `system`, `update` or `action`
- `source`: `sentinel`, `update`, or the action name for `--action` notifications
- `count` and `last_seen`: how many times the alert was detected while unread (or, for info entries, happened again) within 24 hours of `time`, and when it was last detected
- `resolved_at`: when Sentinel detected that the issue was gone
- `muted_until`: until when an acknowledged problem isn't reported again, set by OpenAdmin
- `details`: optional structured data used by the Notifications page, e.g. RAM/CPU/disk usage and top processes (with the user running each one and its full command, a process inside a user's container is shown under that user), OOM kills, or a link to the crashlog or update log

Lines in the old text format (from before 2.0.12) are still shown on the Notifications page as plain entries.

While an OpenPanel update is running, Sentinel skips all checks, so it doesn't alert about or recreate containers the update is restarting. An update lock older than 30 minutes is ignored.

<details>
  <summary>Example output</summary>

```bash
# opencli sentinel
--------------------------------------------------------------------------------
  Sentinel - OpenPanel server health monitor
--------------------------------------------------------------------------------
[!] OpenPanel update in progress, skipping checks until it finishes.
--------------------------------------------------------------------------------
```
</details>

![sentinel openpanel cli](/img/docs-content/kg56D2x2-sentinel-openpaenl.png)

Additional flags:

- `--startup` - run the actions performed after a server reboot: start stopped containers for root and all users and send the reboot notification.

  The *SYSTEM REBOOT!* notification says why the server went down, from the logs of the previous boot (journal, `auth.log`, `kern.log`, `syslog` and their rotated copies): the power button pressed from outside (ACPI power key, usually the provider's panel or the host node), a restart from OpenAdmin (with the administrator, IP address and time from the OpenAdmin activity log), a reboot or poweroff command run on the server (with the sudo user when there is one), an automatic reboot by unattended-upgrades, a kernel panic or a freeze (out of memory, CPU lockup), a clean shutdown with no known initiator, or no clean shutdown at all (power loss or hard reset). When the logs from before the reboot are gone it says the cause is unknown. It also says how long the server was down, from the last log line before the reboot to the boot time.

  ```
  System was rebooted. 16:36:02 up 0 min, 0 users, load average: 2.10, 0.61, 0.21
  Cause: the power button was pressed (ACPI power key) from outside the server, usually the hosting provider's panel or the host node in the data center, nothing on this server shut it down.
  Down from 2026-11-17 16:34:11 until 2026-11-17 16:35:06 (0m 55s).
  ```

  User containers are started in stages so 50+ accounts don't all hit the disk at once after a reboot: up to half the CPU cores worth of users at a time (min 2, max 8), 2 seconds apart, and the next user waits (up to 60s) while IO pressure is above 40% or load is above 2x the cores. Regular 5-minute runs skip the user container check until the staged start is done.

<details>
  <summary>Example output</summary>

```bash
# opencli sentinel --startup
root: starting openpanel_mysql (was: exited)
root: starting openpanel (was: exited)
root: starting caddy (was: exited)
...
50 users to start, staged (max 4 at a time, 2s apart, waiting on high IO/load)
[1/50] stefan: starting containers
stefan: starting nginx (was: exited)
stefan: starting mysql (was: exited)
[2/50] john: starting containers
john: starting apache (was: exited)
...
```
</details>
- `--report` - send the *Daily Usage Report* email (if email alerts are enabled).
- `--action=<name> --title=<title> --message=<message>` - log a custom notification to OpenAdmin > Notifications (and email/webhook) if notifications are enabled for that action. `--title` is required.

Example:
```bash
opencli sentinel --action=admin_api --title="OpenAdmin API is on" --message="API access is now on."
```

<details>
  <summary>Example output</summary>

```bash
# opencli sentinel --action=admin_api --title="OpenAdmin API is on" --message="API access is now on."
[!] Notifications are disabled for action: admin_api
```
</details>

Nothing is printed when the notification is logged. The message above is shown only when notifications for that action are disabled in `notifications.ini`, and `[!] This alert is snoozed: <title>` when that title is snoozed.

Optional flags for `--action`:

- `--severity=<info|warning|critical>` - severity of the notification, any other value falls back to `info` (default).
- `--details=<json>` - a JSON object stored as the notification's `details`, the action name is added to it as `action`. Anything that isn't a JSON object is replaced with `{}`.
- `--merge-key=<key>` - if an earlier notification has the same value for `<key>` in its `details`, that entry is updated (title, message, severity, details) and marked unread again instead of adding a new one, e.g. a scan that started and then finished. Needs `--details` with that key.
- `--no-send` - only log it on the Notifications page, don't send the email/webhook.

```bash
opencli sentinel --action=docker_backup --severity=critical --title="Backup failed" --message="Backup of stefan failed." --details='{"job":"42"}' --merge-key=job --no-send
```


### Cluster

On a slave of a [Multi-server](/docs/admin/multi-server/manage-servers/#notifications) cluster the emails and webhooks are left for the master, which sends them with the name of the slave. When the master didn't check the slave for 5 minutes, Sentinel sends them itself, with what the master didn't pick up.

OpenAdmin on the master sends them with `--relay=<server>` and optionally `--relay-ip=<ip>`. The alerts are read from stdin as a JSON list with `severity`, `title` and `message`, at most 100. Nothing is logged on the Notifications page of the master.

```bash
echo '[{"severity":"critical","title":"Disk is full","message":"91% used"}]' | opencli sentinel --relay=server2.example.com --relay-ip=203.0.113.11
```

<details>
  <summary>Example output</summary>

```bash
# echo '[{"severity":"critical","title":"Disk is full","message":"91% used"}]' | opencli sentinel --relay=server2.example.com --relay-ip=203.0.113.11
Email sent.
Relayed alerts of server2.example.com.
```
</details>

<details>
  <summary>Example email notifications</summary>

### License expiry
When the Enterprise license expires in 3 days or less, Sentinel sends one warning with a link to renew it at [my.openpanel.com](https://my.openpanel.com/clientarea.php?action=services). The license is checked at most once a day, and the warning is sent once per due date, so renewing and later nearing the next due date warns again.

### Login to OpenAdmin from an unknown ip address
![sentinel_adminlogin.png](/img/docs-content/jjdk02DP-sentinel-adminlogin.png)

### Server reboot alert
![sentinel_reboot.png](/img/docs-content/1XpKN1gy-sentinel-reboot.png)

### Daily usage report
![sentinel_dailyusage.png](/img/docs-content/kgjvSc5R-sentinel-dailyusage.png)

### Disk usage alert
![sentinel_diskspace.png](/img/docs-content/zvSnGwMB-sentinel-diskspace.png)

### High LOAD alert
![sentinel_highload.png](/img/docs-content/PrTWFcp8-sentinel-highload.png)

### CPU usage alert
CPU, RAM and load alerts list the top processes with the user running each one and its full command.

![sentinel_highcpu.png](/img/docs-content/s2kSP0Cx-sentinel-highcpu.png)

### MEM usage alert
![sentinel_highmem.png](/img/docs-content/PJ4wjXpv-sentinel-highmem.png)

### SWAP usage alert
![sentinel_highswap.png](/img/docs-content/JzgBmdnx-sentinel-highswap.png)

When SWAP usage is over the threshold and there is enough free RAM, Sentinel clears it and logs a *SWAP cleared* info notification. It turns off the SWAP that is on and turns the same back on with its priority, also when it isn't in `/etc/fstab`. If some of it doesn't turn back on, you get a *SWAP re-enable failed* alert with the reason. It clears SWAP at most once every 24 hours. If SWAP fills up again within that time, Sentinel doesn't clear it again. Instead it sends one *High SWAP usage!* alert, because the server probably needs more RAM.

<details>
  <summary>Example output</summary>

```bash
# opencli sentinel
...
[!] SWAP 99% > threshold 40%, already cleared 5m ago. Skipping.
...
```
</details>

### MySQL service inactive alert

When MariaDB doesn't answer, Sentinel recreates the `openpanel_mysql` container. A container that started less than 5 minutes ago is left alone and checked again on the next run, since on its first start MariaDB creates the panel database with networking turned off.

<details>
  <summary>Example output</summary>

```bash
# opencli sentinel
...
[!] MariaDB started 21s ago and isn't answering yet — will re-check next run.
...
```
</details>

![sentinel_mysql.png](/img/docs-content/761C3HNt-sentinel-mysql.png)

### Nameservers resolution alert
![sentinel_nameservers.png](/img/docs-content/GtqHfXVk-sentinel-nameservers.png)

### OpenPanel container inactive alert
![sentinel_opanelcontainer.png](/img/docs-content/xTpXyFKQ-sentinel-opanelcontainer.png)

### Hostname resolution alert
![sentinel_resolve.png](/img/docs-content/158mPRqx-sentinel-resolve.png)

</details>
