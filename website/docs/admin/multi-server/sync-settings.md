---
sidebar_position: 4
---

# Sync settings

Settings saved with **Apply on all servers** already reach every server. Sync is for a server that missed changes, like a newly added one or one that was edited directly.

## Sync from the master

Under **Sync settings** on the master, each server shows when it was last synced and how many settings differ. Click **Differences** to see what a sync would change on that server: red and struck out is removed or turned off, green is added, increased or turned on, orange is decreased and blue is changed. For lists like enabled modules only the added and removed items are shown.

![Sync settings section with each server, its mode, last sync and differences](/img/openadmin-screenshots/multi-server/sync-settings.png#gh-light-mode-only)
![Sync settings section with each server, its mode, last sync and differences](/img/openadmin-screenshots/multi-server/sync-settings_dark.png#gh-dark-mode-only)

Select the servers and click **Sync to selected**. Settings always synced are the shared OpenPanel and OpenAdmin options, feature sets, custom code, blocked user agents, forbidden usernames, notification settings, DNS zone templates and the ImunifyAV ignore list. Two groups are optional:

- **SMTP, captcha, AI, Cloudflare and Google PageSpeed** credentials (the PageSpeed key is the file `/etc/openpanel/openpanel/service/pagespeed.api`).
- **Nameservers**.

License, ports, domains and SSL never sync.

Most settings apply without interrupting anyone. OpenPanel or OpenAdmin only reload when a changed setting needs it, without downtime. The one exception is a changed OpenPanel startup script, which restarts the OpenPanel container on that server.

### ImunifyAV ignore list

The [ignore list of ImunifyAV](/docs/admin/security/imunify/) is merged instead of replaced:

- Paths added on the master are added on the slaves. When you remove one on the master, it's removed from slaves that got it from there.
- Paths a slave added itself stay.
- Paths inside one account, like `/home/USERNAME/...`, don't sync, since the account exists only on its own server. Paths for all accounts, like `/home/*/docker-data/overlay`, do.
- `/etc/sysconfig/imunify360/malware-filters-admin-conf/ignored.txt`, the patterns of the real-time scanner, syncs the same way.

Servers without ImunifyAV skip both lists.

## On a slave

**Dashboard > Multi-server** on a slave shows the master and the sync settings for that slave:

- **Sync from master** pulls the master's settings now.
- **Undo last sync** restores the settings from before the last sync. Each sync keeps a backup, the last 10 are kept.
- **Sync mode**: **Manual** only syncs when you ask. **Follow master** picks up changes on the master within 5 minutes. Servers added with a join code start in manual mode, servers added with the install command follow the master.
- **Pinned settings** stay local even in follow mode. Enter one per line, like `openpanel:USERS.session_duration`, or `imunify:ignore_list` for the ImunifyAV ignore list.
- **Leave cluster** makes the server standalone again. Nothing else on it changes.
