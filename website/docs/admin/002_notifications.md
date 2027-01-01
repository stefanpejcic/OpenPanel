---
sidebar_position: 2
---

# Notifications

Notifications are accessible via the 'Notifications' menu item in OpenAdmin.

![Notifications page with the list on the left and the opened notifications on the right](/img/openadmin-screenshots/002_notifications-list.png#gh-light-mode-only)
![Notifications page with the list on the left and the opened notifications on the right](/img/openadmin-screenshots/002_notifications-list_dark.png#gh-dark-mode-only)

On the left is a short list of all notifications, on the right the one you picked is open. Click one in the list, or use **Previous**, **Next** and the arrow keys. The **Delete** key deletes the open notification, or the ones you selected, press it twice to confirm. On phones all of them are open, one under another.

## What a notification shows

- **The main fact:** for example *88% SWAP, alert at 80%*, the IP address that signed in or the number of waiting emails.
- **What happened** and what to do about it.
- **Done by:** who made the change, where (OpenAdmin, API, OpenPanel or a terminal) and from which IP address. For notifications without it, click **Who did this?** to look it up in the activity logs.
- **What to do next:** what the problem means and a few steps, with links and commands to copy.
- **How it is now:** for services, disk, memory, load, DNS and a needed restart, the open notification checks the current state. On a phone, tap **Check how it is now**.
- **A service that doesn't start** also has the error, what the exit code means and how many times Sentinel tried to start it. When it works again, the title says so.
- **Who it is about:** accounts, domains, files or partitions, with links to their pages.
- **Buttons** to the page where you fix it, for example **Swap settings** or **Mail queue**. Commands to run and the log are behind **Show commands** or **Show log**.
- **Turn off alert** and **Change threshold** open the exact field in [Settings > Notifications](/docs/admin/settings/notifications). When there is no such link, the menu with three dots has **Turn off these alerts**.

The menu with three dots also has **Snooze for** 10 minutes up to 1 day, which stops emails and webhooks for that type of alert, and **Delete**.

## What you are notified about

OpenPanel tracks and notifies you of these events, grouped into categories:

* **Services**: OpenPanel, OpenAdmin, Caddy, MySQL, Podman, BIND9, or Sentinel Firewall becoming unresponsive
* **Resource usage**: Load average, CPU, Memory, Disk, and SWAP usage exceeding a set threshold
* **Server actions**: Server reboot, unusual traffic or SYN flood, Out of Memory (OOM) errors, DNS issues (misconfigured/unresolving domain or nameservers), OpenAdmin login from a new IP address, SSH login from a new IP address, and new version available
* **Website traffic**: Total connections or connections per IP exceeding a set threshold
* **User actions**: account and domain changes, such as admin/reseller/user accounts being created, suspended, renamed, or having their password changed; domains being added, removed, suspended, or having SSL/HSTS toggled; FTP accounts being created or deleted; and WAF being enabled or disabled

Each notification type can be individually disabled, and admins can set custom threshold limits.

Each notification has a severity: **Critical** (e.g. a service is down and Sentinel couldn't restart it), **Warning** (e.g. high resource usage or a DNS issue) or **Info** (e.g. an update finished, a user action, or something Sentinel fixed on its own). The severity and category are under each title, and unread notifications have a bar in the list, red for **Critical** and gray for the others.

Use the filters next to the search box to show only unread or resolved notifications, a single severity, or a single category (Service, Resources, Security, DNS, Traffic, System, Update, Action).

Notifications are shown 100 per page, newest first, with **Previous** and **Next** below them.

Notifications that need attention are shown as unread. When Sentinel detects the same issue again while it's still unread, the notification shows how many times it was detected and when it was last seen, instead of adding a new one. Once the issue is gone, Sentinel marks it as read and shows a **Resolved after …** badge. Things Sentinel fixed on its own, like restarting a stopped container, are added as already-read Info entries for history and are not emailed. See [opencli sentinel](/docs/opencli/sentinel/) for details.

Under the page title, **Last check** shows when [`opencli sentinel`](/docs/opencli/sentinel/) last completed its checks (it runs from cron every 5 minutes). The line turns amber if Sentinel hasn't run in over 15 minutes, which usually means its cron job is disabled or failing.

Click **Pause notifications** to pause email/webhook alerts for a set time (10 min up to 1 day), see [Pause Notifications](/docs/admin/settings/notifications#pause-notifications).

To manage notification settings, click the **Edit settings** button on the Notifications page or navigate to: [Settings > Notifications](/docs/admin/settings/notifications).

## Notifications for resellers

Resellers see their own Notifications page, only with alerts about their accounts and limits. See [Reseller notifications](/docs/admin/accounts/resellers#reseller-notifications).

## Traffic alerts

*High traffic from*, *Possible SYN flood* and *High total connections* show what was going on in the 10 minutes before the alert:

- **Websites** that were opened, the account of each one and the number of requests. Click a domain to open its access log, for a single IP already filtered by that IP.
- **Most opened** pages, with the answer of the server, for example `POST /wp-login.php` answered 403.
- **Browser** the IP reported, the number of refused requests and how much was sent.
- One sentence about what it looks like, for example password guessing on a WordPress login, only when that is clear from the requests.

With several IPs in one alert, each one has a short line with what it did and a link to the access log.

A SYN flood has no websites or pages, because its connections are never completed. It shows how many different IPs there are, which have the most connections, and whether blocking them would help.

**Block IP for 1 hour** blocks the IP in Sentinel Firewall, and it is unblocked on its own after that. The button is shown for a single public IPv4 address, when the firewall is installed and Sentinel hasn't already blocked it. Your own IP can't be blocked this way.

Alerts from before version 2.1.3 don't have this information. See [`opencli sentinel`](/docs/opencli/sentinel/) for how it is collected.

## Acknowledging a notification

Opening a notification acknowledges it. The **arrow keys** go through the list and acknowledge the one you stop on. You can also click **Acknowledge**, or keep the mouse on an unread notification for 3 seconds, in the list or on the right. A line under it in the list shows how much time is left. Moving the mouse away cancels it, clicking or copying text does not, and **Undo** marks the notification as unread again. **Acknowledge all** does it for every unread notification.

A *critical* or *warning* notification about a problem that lasts, like a full disk or a stopped service, is also muted for 24 hours. While the problem is still there, only its count and last seen time change, without a new notification or email. It's reported sooner if it becomes *critical*, if the usage grows by 5% or more, or if it comes back after it was resolved. Click **Snoozed until …** on it to end this earlier.

Security alerts, reboots, OOM kills, reached rate limits, updates and account actions are never muted by acknowledging them.

## Bulk actions

Tick the checkbox of one or more notifications, or the checkbox above the list to select all notifications on the current page. A bar appears at the bottom of the list with the number selected, a **Clear** link and these actions:

![Two notifications selected with the bulk actions bar offering Mark as read and Delete](/img/openadmin-screenshots/002_notifications-bulk.png#gh-light-mode-only)
![Two notifications selected with the bulk actions bar offering Mark as read and Delete](/img/openadmin-screenshots/002_notifications-bulk_dark.png#gh-dark-mode-only)

| Action | What it does |
|---|---|
| **Mark as read** | Acknowledges the selected unread notifications. |
| **Delete** | Deletes the selected notifications. |

Click an action, confirm it, and it runs on the selected notifications one after another. When it's done the page reloads with a notice listing the notifications it worked for, or which ones failed and why.
