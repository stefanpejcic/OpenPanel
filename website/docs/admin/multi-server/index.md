---
sidebar_position: 1
---

# Multi-server

Manage several OpenPanel servers from one OpenAdmin. This is an Enterprise feature.

Every server stays a complete OpenPanel install with its own users, domains, mail and DNS. One of them is the **master**, the others are **slaves**. The master lists accounts, domains and the rest from all servers and logs you in on any of them, so you work with all servers from one login. If the master is unavailable the slaves keep running and you can still log in on them directly.

All of this is under **Dashboard > Multi-server** on the master.

![Dashboard > Multi-Server on the master with the totals of the cluster and a card for each server](/img/openadmin-screenshots/multi-server/cluster-page.png#gh-light-mode-only)
![Dashboard > Multi-Server on the master with the totals of the cluster and a card for each server](/img/openadmin-screenshots/multi-server/cluster-page_dark.png#gh-dark-mode-only)

- [Add servers](add-servers) with a join code, or with an install command on a new VPS.
- [Work with all servers](all-servers): switch servers, see data from all of them and apply settings everywhere.
- [Sync settings](sync-settings) from the master and choose how each slave follows it.
- [Move accounts](move-accounts) between servers.
- [Manage servers](manage-servers): see what each one does, open a terminal, update them all, promote a slave to master, remove or lock.

## Requirements

- An Enterprise license on the master. Every slave also needs its own license.
- OpenAdmin on every server must be reachable from the master over HTTPS on its admin port, and the master must be reachable from the slaves.
- Your browser must reach the admin port of a slave to open it.
- OpenPanel 2.0.20 or newer on every server. A server can only join a master that runs the same or a newer version, so update the master first.

## How it works

- Servers trust each other through the join code. It carries the certificate fingerprint of the new server, so the master only talks to that machine, and every request between them is signed.
- A slave opens on its own address, and the master logs you in there once with an account named `cluster_<your username>`. It has no password and can't be used to log in directly, and the activity log on the slave shows your name.
- Nothing is shared between servers except what you choose to apply or sync. Each slave keeps its own users, domains, mail and DNS.
- [Rspamd](/docs/admin/emails/rspamd/) of a slave is also reached through its OpenAdmin, so its port stays closed and its password stays on that server. Every server filters its own mail, and what one learns isn't shared with the others.
- A list waits 1.5 seconds at most for the slaves. The page then says which server it still waits for and gets its rows when it answers. When you already clicked or scrolled, a **Show** button brings them. A slave that doesn't answer within 10 seconds is left out of the list and of dashboard totals, and the page says so.
