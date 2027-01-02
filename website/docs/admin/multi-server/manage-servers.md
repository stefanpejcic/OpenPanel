---
sidebar_position: 6
---

# Manage servers

**Dashboard > Multi-server** shows the master and every slave, as a grid or as a table. Switch between them with the icons on the right, your choice is remembered. The page refreshes every 5 seconds while it's open. On a phone the table shows load, RAM, disk and accounts, and the rest is on the page of the server.

![The servers as a table with what each one does right now, load, RAM, disk, connections, uptime, accounts, system and version](/img/openadmin-screenshots/multi-server/servers-table.png#gh-light-mode-only)
![The servers as a table with what each one does right now, load, RAM, disk, connections, uptime, accounts, system and version](/img/openadmin-screenshots/multi-server/servers-table_dark.png#gh-dark-mode-only)

Each server shows:

- **What it does right now**: a backup or restore with how far it is, an update, a reboot, or the worst problem, like a service that's down, a full disk or a high load.
- Load, RAM and disk, and the connections on ports 80 and 443.
- Uptime, the number of accounts, and how many of them the last backup run saved. **Off** means the server doesn't make backups of accounts.
- System, kernel and OpenPanel version, with **Update to** when a newer one is out.

The search finds a server by name, address, system or an account on it. **Needs a look** leaves only the servers with a problem, and **Busy now** the ones where something runs.

The terminal icon [opens a terminal](#terminal). The menu next to it has the rest:

- **Open its OpenAdmin** goes to the server's own address and logs you in there. **Back to** in the sidebar returns to the master.
- **Pause** leaves a slave out of everything until you click **Resume**: lists, search, server pickers, settings applied to all servers, sync and moves. Use it to change settings on all other servers while keeping one as it is. After resuming, sync it if it should pick up what changed meanwhile.
- **Remove from the cluster** makes the slave standalone, it keeps all its accounts and settings.

## Several servers at once

Select servers to get the actions for all of them: **Update**, **Back up now**, **Sync settings** and **Reboot**. The master can't be rebooted from here. A server that restarts isn't reported as offline for 10 minutes.

## Update the cluster {#update}

**Update** opens **Settings > Updates** with the servers you selected. Choose which one goes first, the smallest one is suggested, and click **Update to**.

![Update of the cluster, the first server is updating and the other one waits](/img/openadmin-screenshots/multi-server/fleet-update.png#gh-light-mode-only)
![Update of the cluster, the first server is updating and the other one waits](/img/openadmin-screenshots/multi-server/fleet-update_dark.png#gh-dark-mode-only)

1. The first server updates alone.
2. The master checks that it runs the new version, answers and has all its services up, 4 checks in a row.
3. The others follow, three at a time, and the master goes last.

When a server fails, no more servers are updated and you get a notification. **Stop after the running ones** does the same by hand. The update goes on when you close the page.

## One server

**Details** shows the last 24 hours of load, RAM, disk and connections, and the days it was online in the last 30 days. The slave keeps its own history, the master counts the outages. Here you also set the color of the server in the lists, and [lock it](#lock).

![Page of one server with charts of the last 24 hours, 30 days of uptime, system and cluster settings](/img/openadmin-screenshots/multi-server/server-details.png#gh-light-mode-only)
![Page of one server with charts of the last 24 hours, 30 days of uptime, system and cluster settings](/img/openadmin-screenshots/multi-server/server-details_dark.png#gh-dark-mode-only)

## Terminal {#terminal}

The terminal icon opens a root terminal of that server in a new tab. The master asks for your password and checks it itself, so it's never typed on the slave. The slave gets a permission that works once, and asks again through the master after 15 minutes.

Opening **Server > Terminal** on a slave, when you came from the master, has a link back to the master for the same check.

## Keep a server in the cluster {#lock}

A server added with 2.2.1 or newer is locked: its own administrators can't leave the cluster or change how settings sync, on the page or with the API. Administrators who come from the master can. Servers added before stay unlocked until you click **Lock** on their **Details** page.

The lock is for administrators of OpenAdmin. Somebody with root on the slave can always take it out. The master then shows that the server doesn't accept it any more and sends a notification.

## Offline servers

Changes you apply while a server is offline wait for it, and it gets them in the same order when it's back. The server shows how many wait. They are kept for 30 days, at most 200 of them. The root password, **Update now** and the list of Docker tags aren't kept.

## Make another server the master

Open the page of a slave with **Details** and click **Make master** under **In the cluster**. That server takes over the cluster, and the old master becomes one of its slaves. Afterwards you manage the cluster from the new master with its own admin login, so make sure you have one there first.

Both servers need to be online. If the master is lost, use **Leave cluster** on each slave and add them to a new master.

## Changing ports or addresses

If the admin port of the master changes, the slaves learn the new address on the next check, within a minute. If a slave's admin port changes, remove it on the master and add it again with the new address, **Settings > General** on the slave reminds you of this.

## Notifications

Cluster events show on the **Notifications** page of the server they happen on:

- On the master: a server added, removed, paused or resumed, settings synced to servers, account moves, updates started, a new master, and a server going offline or coming back.
- On a slave: joining or leaving the cluster, and settings synced from the master.

Only problems, like a server going offline or a failed sync, are also sent by email or webhook.

Emails and webhooks of the slaves go out from the master, with the name of the slave in the title, so the address and the webhook have to be set only on the master. The notification itself stays on the slave and isn't added to the master's own. A slave sends its alerts itself when:

- the master didn't reach it for 5 minutes,
- the master has neither an email address nor a webhook,
- it is paused.

Pausing notifications or snoozing an alert on the slave works as before.

## Security

- Use a strong password and 2FA for every admin on the master, since it can reach all servers.
- Removing a server or leaving the cluster deletes the trust between them right away.

## From the terminal

On the master, OpenCLI lists accounts, domains and plans from all servers, runs account commands on the server that has the account, and takes `--server=<NAME>` and `--all-servers` for the rest. See [OpenCLI on Multi-Server](/docs/opencli/intro/#multi-server).

```bash
opencli user-list
opencli user-add bob generate bob@example.com "Standard plan" --server=server2
opencli version --all-servers
```
