---
sidebar_position: 4
---

# Sync settings

Settings saved with **Apply on all servers** already reach every server that is online. Sync is for a server that missed changes, like a newly added one or one that was edited directly.

## Sync from the master

Under **Sync settings** on the master, each server shows when it was last synced and how many settings differ. Click **Differences** to see what a sync would change on that server: red and struck out is removed or turned off, green is added, increased or turned on, orange is decreased and blue is changed. For lists like enabled modules only the added and removed items are shown.

![Sync settings section with each server, its mode, last sync and differences](/img/openadmin-screenshots/multi-server/sync-settings.png#gh-light-mode-only)
![Sync settings section with each server, its mode, last sync and differences](/img/openadmin-screenshots/multi-server/sync-settings_dark.png#gh-dark-mode-only)

Select the servers and click **Sync to selected**. Settings always synced are the shared OpenPanel and OpenAdmin options, feature sets, custom code, blocked user agents, forbidden usernames, notification settings, DNS zone templates and the ImunifyAV ignore list and settings. The other groups are optional:

- **SMTP, captcha, AI, Cloudflare and Google PageSpeed** credentials (the PageSpeed key is the file `/etc/openpanel/openpanel/service/pagespeed.api`).
- **Nameservers**.
- **Plans**, except the ones made by resellers.
- **User defaults, PHP, templates and languages**: what is on **Settings > Edit User defaults**, `php.ini` of each version, PHP options and Snuffleupagus rules, the default and suspended pages, VirtualHost templates and installed languages with the default one.
- **CPU and RAM limits of services** from **Services > Limits**.

Plans and the user defaults group are checked at the start on the master, limits aren't, since they depend on the hardware of each server. A server installed with the install command gets both on its own too. Servers that were in the cluster before 2.2.1 take the new groups only when you choose them, on the master or in **Sync settings** on the slave.

License, ports, domains and SSL never sync.

Most settings apply without interrupting anyone. OpenPanel or OpenAdmin only reload when a changed setting needs it, without downtime. The one exception is a changed OpenPanel startup script, which restarts the OpenPanel container on that server.

### ImunifyAV ignore list

The [ignore list of ImunifyAV](/docs/admin/security/imunify/) is merged instead of replaced:

- Paths added on the master are added on the slaves. When you remove one on the master, it's removed from slaves that got it from there.
- Paths a slave added itself stay.
- Paths inside one account, like `/home/USERNAME/...`, don't sync, since the account exists only on its own server. Paths for all accounts, like `/home/*/docker-data/overlay`, do.
- `/etc/sysconfig/imunify360/malware-filters-admin-conf/ignored.txt`, the patterns of the real-time scanner, syncs the same way. Patterns that name one account, like `^/home/USERNAME/...`, don't.

### ImunifyAV settings

The settings of ImunifyAV itself sync one by one, so everything else in its config stays as it is on each server:

- **Scanning**: what happens with malware that's found, real-time, ModSecurity, FTP, cron job and database scans, cloud-assisted and rapid scan, and the largest file to scan or send for analysis.
- **Schedule** of the automatic scan.
- **Cleanup**: how long original files are kept, and whether infected files are emptied instead of removed.
- **Permissions**: what users may do on their ImunifyAV page.
- **Error reports and usage data** sent to the vendor.

These never sync: CPU, disk and RAM limits, the number of scans at once, HyperScan, admin contacts, the license, `integration.conf` and notification hooks.

OpenPanel and OpenAdmin don't reload for ImunifyAV changes. Servers without ImunifyAV skip its lists and settings. A server that follows the master gets them within 5 minutes after you install it there. If ImunifyAV isn't running on a server, the other settings still sync and a server that follows the master tries again.

### Plans, templates and limits

- Plans go by name. A missing one is created and the others get the limits from the master. Nothing is deleted. Accounts that are already on a plan keep their disk, inodes, CPU and RAM until you save the plan on that server and apply it to them.
- `php.ini` files, PHP options, VirtualHost templates and the default and suspended pages only sync between servers with the same OpenPanel version, because updates change them too. A server that follows the master gets them after it's updated.
- The default `docker-compose.yml` never syncs as a file, only the choice of database and Varnish in it.
- A default or a limit that a server doesn't have is skipped, and so is a webserver that isn't in its template.
- A CPU limit is never higher than the number of cores of the server that gets it.
- Languages are downloaded in the background. You get a notification when one can't be installed.
- **Undo last sync** also restores these. Plans the sync created are deleted unless they got accounts meanwhile, and installed languages stay.

Bot control, SMTP restrictions, CrowdSec, system backups, themes and plugins don't sync. The first two can be changed on [several servers at once](all-servers#apply-on-servers).

## On a slave

**Dashboard > Multi-server** on a slave shows the master and the sync settings for that slave:

- **Sync from master** pulls the master's settings now.
- **Undo last sync** restores the settings from before the last sync. Each sync keeps a backup, the last 10 are kept.
- **Sync mode**: **Manual** only syncs when you ask. **Follow master** picks up changes on the master within 5 minutes. Servers added with a join code start in manual mode, servers added with the install command follow the master.
- **Pinned settings** stay local even in follow mode. Enter one per line, like `openpanel:USERS.session_duration`, `imunify:ignore_list` for the ImunifyAV ignore list, `imunify:settings` for all ImunifyAV settings, or one of them, like `imunify:MALWARE_SCAN_SCHEDULE.hour`. Plans, defaults and limits are `plan:Standard plan`, `default:NGINX_RAM` and `limit:CADDY_RAM`. The name of each setting is shown in **Differences**.
- **Leave cluster** makes the server standalone again. Nothing else on it changes.
