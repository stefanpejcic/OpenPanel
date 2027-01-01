---
sidebar_position: 2
---

# Dashboard

The dashboard page is the hub of the OpenAdmin interface and provides the overview of the current server performance and usage.

The dark part at the top says the most important thing about the server in one sentence, with a button to the page where you can act on it. For example, a service is down, a disk is almost full, certificates couldn't renew, an account has no backup, the OS support or the Enterprise license ends soon, or the server needs a reboot. What else is waiting is listed next to the button. When nothing needs your attention it says **Everything is running**. Next to the drawing of the server are the current **CPU**, **Memory**, **Disk** and **Web connections**, they refresh on their own.

Resellers see only their own welcome line.

For administrator accounts, the dashboard also displays a summary bar with counts for **Servers**, **Containers**, **Users**, **Domains**, **Websites**, **Packages**, and **Emails** (each showing current usage against the license's limit, if any). Reseller accounts instead see their own **OpenPanel accounts** and **Disk space used** usage against the limits set by the administrator.

![Summary bar with the number of servers, containers, users, domains, websites, packages and emails](/img/openadmin-screenshots/001_dashboard-summary.png#gh-light-mode-only)
![Summary bar with the number of servers, containers, users, domains, websites, packages and emails](/img/openadmin-screenshots/001_dashboard-summary_dark.png#gh-dark-mode-only)

## What needs you first

The top of the dashboard says in one sentence what this server needs the most right now, with a button to the page where you fix it. Three other things are listed under the button, and **N more** opens the rest. When there is nothing to do, it says so.

The most serious problem is always first, no matter which one is newer:

1. The database of OpenPanel doesn't answer.
2. Websites are down: Caddy or Podman doesn't work, or a domain transfer was interrupted.
3. OpenPanel, the DNS server or the mail server is down, or services of some accounts don't work.
4. Another server of a [multi-server](/docs/admin/multi-server/) cluster doesn't answer or has a stopped service.
5. A disk is 95% full or more.
6. A disk reports that it is failing.
7. The health check of the services (`opencli sentinel`) hasn't run for 45 minutes or didn't finish.
8. The Enterprise license is not active.
9. A certificate has expired.
10. A certificate expires in 3 days or less.
11. Account backups fail: no good one for 2 days or more after a scheduled run, or more than half of the accounts failed.
12. Malicious files were found and left in place, the firewall is off, or the real-time scan doesn't work.
13. The operating system gets no more security updates, or stops getting them within 14 days.
14. An update of OpenPanel failed, phpMyAdmin is down, and every other critical notification.
15. A disk is 80% full or more.
16. Other warnings, for example about memory, nameservers or a backup that failed for a few accounts.
17. A restart is needed to finish a kernel update.
18. Security updates of the system have been waiting for 2 days or more.
19. The Enterprise license ends soon or its payment is late.
20. A certificate expires within 14 days, or expired on a domain that probably points to another server.
21. A health check still fails after its notification was marked as read.
22. On Enterprise, account backups are not set up and there is an account older than a week.
23. Support for the operating system ends within 90 days.
24. Support for a PHP version that domains use ends within 90 days.

Good to know:

- Critical [notifications](/docs/admin/notifications/) are shown for 7 days and warnings for 24 hours after they were last seen, until the problem is resolved or you mark them as read or snooze them. Full disks, certificates, backups, the license and the other servers are looked at directly, so they stay until they're fixed.
- News, like a reboot, a login from a new IP address or a changed account, is not shown here.
- A service you turned off and a paused server of the cluster are not problems.
- If the health check stopped, the text says since when nothing was checked.
- Certificates, backups, the license and system updates are looked up in the background, so a fix can take up to an hour to show. For certificates and updates, run the check in the [Security center](/docs/admin/security/center/) to see it right away.

The server next to it is drawn with its real numbers: the processor, memory, disks and network light up as they're used, and turn yellow or red near the limit. Point at **CPU**, **Memory**, **Disk** or **Web connections** to see that part, or click it to open its page.

The dashboard page contains widgets:

- **Tasks** widget: Lists background tasks that are running now.
- **Cluster** widget: On Enterprise, shows every server of a [multi-server](/docs/admin/multi-server/) cluster with its users, domains, version and unread notifications.
- **Daily summary** page: Displays yesterday's traffic and issues for all accounts combined, see [Daily Summary](/docs/admin/daily-summary). Shown only when the [Daily Summary module](/docs/admin/settings/modules/#daily-summary) is enabled.
- **User activity** widget: Displays real-time combined activity log of all OpenPanel users.
- **Latest news** widget: Displays articles from the OpenPanel blog that matter to servers already running OpenPanel, like new features and security updates.
- **System information** widget: Displays information about your server configuration: hostname, IPv4 address, OS, OpenPanel version, server time, kernel, CPU type, uptime, number of running processes and available package updates.
- **Resource usage** widget: Displays the current CPU % and RAM % with a chart of the last 24 hours for each, with a link to view the full resource usage history.
- **Busiest domains** widget: The five domains on this server with the most requests in the last 24 hours, with a graph per hour. Click a graph to open the domain's access log, or **View all** for [all domains](/docs/admin/domains/) sorted by requests.
- **Help us improve OpenPanel** widget: Shown last until an administrator chooses whether the server sends [anonymous usage stats](/docs/articles/security/outside-services/#usage-stats).

![OpenAdmin dashboard with the state of the server at the top, the summary bar and the Resource usage and Busiest domains widgets](/img/openadmin-screenshots/001_dashboard-window.png#gh-light-mode-only)
![OpenAdmin dashboard with the state of the server at the top, the summary bar and the Resource usage and Busiest domains widgets](/img/openadmin-screenshots/001_dashboard-window_dark.png#gh-dark-mode-only)

### Notes on the dashboard

The dashboard flags problems it finds above or inside the related widget:

- **Usage stats are not being collected**: the resource usage chart has no data from the last few minutes, so what it shows is old. Check that the cron service is running and the `opencli sentinel` schedule on [Scheduled actions](/docs/admin/advanced/crons/).
- **Long running tasks**: a task that has been running for over 20 hours is most likely stuck. Check it on the [Tasks](/docs/admin/advanced/tasks/) page, a hung task can block the next run of its cron.
- **Servers with problems**: on a multi-server master, servers that are offline, have a service down or have disk or RAM at 80% or more. Paused servers are left out.
- **OS support ending**: the System information widget warns when the server's OS stops getting security updates soon, or already has. On a standalone server with few accounts it also points to the [migration guide](/docs/admin/advanced/migrate/), since everything can be moved to a server with a current OS.
- **OpenPanel update**: versions older than 2.0.22 are asked to update, since 2.0.22 brings a lot of security fixes.
- **Many package updates**: a large number of available package updates means the server hasn't been upgraded in a long time. Back up the server first, then run the upgrade from the [Terminal](/docs/admin/advanced/terminal/).

## Onboarding

On a new server OpenAdmin opens a setup wizard (`/onboarding`) after the first login. It takes you through everything a server needs before the first account, one step at a time, and you can skip any of them.

If the server was already set up from the terminal, with a domain, an address for alerts and at least one account, the dashboard opens instead. Resellers never see the setup.

![Setup of a new server with the list of steps on the left and the services on the right](/img/openadmin-screenshots/001_dashboard-setup.png)

| Step | What you set |
| --- | --- |
| **License** | Community, or an Enterprise key. On Enterprise this step is already done and the setup starts at the next one. |
| **Server** | The domain OpenPanel and OpenAdmin open on. The DNS record is checked while you type, and the SSL certificate is issued while you go on. On Enterprise you can also connect the server to your other OpenPanel servers. |
| **Services** | DNS, email with webmail, FTP and Gavran. |
| **Security** | Firewall, CrowdSec, SSH only with a key or closed, a malware scanner, two-factor authentication, a passkey and automatic updates. |
| **Notifications** | Where alerts go, how they're sent and what they're about, with a test email and a Slack or Discord webhook. |
| **Defaults** | Webserver, database and PHP version of new accounts, and whether new users see the OpenPanel wizard. |
| **Look** | Your name, logo and favicon, and the theme. |
| **Languages** | Which languages users can have, and the one for everyone else. |
| **Backups** | You back up all accounts to one place, or each user makes their own. |
| **Accounts** | Create the first account, import a backup or connect a billing system. |
| **Finish** | What was skipped or didn't start, and what to do next. |

Email, FTP, ClamAV, backups by users, imports and billing need Enterprise. On Community they are shown with a lock.

- **Continue** saves the step. Services and other slow parts start in the background, so you don't wait for them. If one doesn't start, the reason and **Try again** are on the last step.
- **Skip** leaves the step as it is. The setup always shows what the server uses now, and saving a step changes only what you changed on it.
- You can use the `←` and `→` keys to move between steps. `Esc` asks if you want to leave, and pressing it again leaves.
- What is already set up on the server is ticked when the setup opens, and it starts at the first step that isn't.
- After a reload, or in another browser, the setup continues on the same step with what you typed. Passwords and keys are not kept, enter them again.
- When the new domain works, **Open the dashboard** takes you to it and you stay signed in. The link for that works once, for 5 minutes.

When you leave before the end, the dashboard shows how many steps are done, with **Continue setup**. Close that card and it doesn't come back. You can open the setup again at any time on `/onboarding`.

Nothing here is only in the setup, every setting also has its own page in OpenAdmin.

## Collapse a widget

To hide the content of a widget, click the arrow in its top right corner, so only its title is left. Click it again to open the widget. What you collapse is saved on the admin account, so it's the same in every browser.

## Usage

In the top bar of every page in **OpenAdmin**, administrators can monitor real-time resource usage, including **Load**, **CPU**, **RAM** and **Disk**.

Point at one to open a card with the details. On a phone, tap it. The card stays open while the mouse is over it, so you can use its links to **Top processes** (or **Disk usage**) and [**History**](/docs/admin/advanced/resource-usage/):

* **Load** – Average load over 1, 5 and 15 minutes, compared with the number of CPU cores, and the share of the last minute that processes spent waiting for the disk
* **CPU** – Average usage and the usage of each core
* **RAM** – Used and available memory, and swap
* **Disk** – Used and free space, and the other partitions

A percent turns yellow from 80% and red from 95%, the load yellow above the number of CPU cores and red at twice as many. From 80%, or when the load is above the number of CPU cores, the card says why.

![Resource usage bar in the top-right corner of OpenAdmin with the load details open](/img/openadmin-screenshots/001_dashboard-sse.png#gh-light-mode-only)
![Resource usage bar in the top-right corner of OpenAdmin with the load details open](/img/openadmin-screenshots/001_dashboard-sse_dark.png#gh-dark-mode-only)

## Daily summary

The daily summary of all accounts is on its own page, see [Daily Summary](/docs/admin/daily-summary).

## User activity

The **User activity** widget provides a combined list of latest actions from all OpenPanel users (their activity logs).

![User Activity widget with the latest actions of all OpenPanel users](/img/openadmin-screenshots/001_dashboard-activity.png#gh-light-mode-only)
![User Activity widget with the latest actions of all OpenPanel users](/img/openadmin-screenshots/001_dashboard-activity_dark.png#gh-dark-mode-only)

## Latest news

The **Latest news** widget displays the newest posts from the [OpenPanel Blog](https://openpanel.com/blog) that are meant for existing users: new features, security updates and guides for OpenPanel. General tutorials and comparisons are only on the blog.

![Latest News widget with articles from the OpenPanel blog](/img/openadmin-screenshots/001_dashboard-news.png#gh-light-mode-only)
![Latest News widget with articles from the OpenPanel blog](/img/openadmin-screenshots/001_dashboard-news_dark.png#gh-dark-mode-only)

## System information

The **System information** widget displays information about your server:

- Hostname
- IPv4 address
- OS
- OpenPanel version
- Server time
- Kernel version
- CPU model
- Uptime
- Number of running processes
- Available package updates

![System Information widget with hostname, IPv4 address, OS, OpenPanel version, server time, kernel, CPU, uptime, processes and package updates](/img/openadmin-screenshots/001_dashboard-sysinfo.png#gh-light-mode-only)
![System Information widget with hostname, IPv4 address, OS, OpenPanel version, server time, kernel, CPU, uptime, processes and package updates](/img/openadmin-screenshots/001_dashboard-sysinfo_dark.png#gh-dark-mode-only)

## Resource usage

The **Resource usage** widget displays the current CPU % and RAM % usage, the peak, and a chart for each over the last 24 hours, or the last hour on a new server that has less than a day of data. A point on the chart is the highest value of about half an hour, so short peaks stay visible. Point at a chart to see both values at that time. The circle turns yellow from 80% and red from 95%. On a multi-server master the numbers are averages and the charts have a line for every server, click a server's name above them to show only that one. Click **View history** to open the full Resource Usage history page (**Server > Resource usage**).

![Resource Usage widget with charts of CPU and RAM usage over the last 24 hours, one line per server, and the View history link](/img/openadmin-screenshots/001_dashboard-usage.png#gh-light-mode-only)
![Resource Usage widget with charts of CPU and RAM usage over the last 24 hours, one line per server, and the View history link](/img/openadmin-screenshots/001_dashboard-usage_dark.png#gh-dark-mode-only)

## Cluster

On a [multi-server](/docs/admin/multi-server/) master, the **Cluster** widget lists every server with three bars for its health: green when it's healthy, yellow when its disk or RAM is almost full, red when it's offline or a service is down, and grey when it's paused. Each value opens the page to act on it: users and domains of that server, the updates page, its notifications and the sync settings.

On a single server it shows that the server is standalone, and on a slave which master manages it.

![Cluster widget with a problem notice, the master with its users, domains, version and notifications, and the other servers](/img/openadmin-screenshots/001_dashboard-cluster.png#gh-light-mode-only)
![Cluster widget with a problem notice, the master with its users, domains, version and notifications, and the other servers](/img/openadmin-screenshots/001_dashboard-cluster_dark.png#gh-dark-mode-only)

## Tasks

The **Tasks** widget lists background tasks that are currently running on the server. Click **View all** to open the full list of tasks, where you can tick running tasks and **Kill** them all at once from the bulk actions bar.

![Tasks widget with the currently running background tasks and the View all link](/img/openadmin-screenshots/001_dashboard-tasks.png#gh-light-mode-only)
![Tasks widget with the currently running background tasks and the View all link](/img/openadmin-screenshots/001_dashboard-tasks_dark.png#gh-dark-mode-only)

## Found a bug

By default, every page in both the OpenPanel and OpenAdmin UIs includes a **"Found a bug? Let us know"** link at the bottom. This link allows users to report issues directly to our [GitHub Issues](https://github.com/stefanpejcic/OpenPanel/issues) page and includes basic information to help reproduce the problem.

For the OpenPanel UI, administrators can disable this link by going to **Settings > OpenPanel** and toggling off the **"Display link to report bugs"** option.

## Dark mode

Click your username in the bottom-left corner and pick one of the two icons next to **Theme**: **Light** (sun) or **Dark** (moon). The sidebar and the top bar are dark in both. Until you pick one, OpenAdmin follows your browser's light or dark setting.

![OpenAdmin dashboard in dark mode](/img/openadmin-screenshots/001_dashboard_dark-window.png#screenshot)

## Menu

OpenAdmin menu lists all available options in the OpenAdmin interface. Simply click on a menu item to open it.

The menu comes in two styles, set by the **Menu style** option on [**Settings > OpenPanel**](/docs/admin/settings/openpanel/#display) (the same option sets the default for OpenPanel users):

- **Classic** (default): items are grouped in expandable sections.
- **Modern**: the sidebar has one link per area - Accounts, Hosting plans, Domains, Websites, Databases, Emails, Backups, then **Server** (Services, Security, Server) and **Settings** (Settings, License & Support) - and the pages of the open area are listed below it, like the screenshot below. The name of the page in the top bar opens the same list.

These docs use the Modern names, so a path like **Server > Server time** means: click **Server** in the sidebar, then **Server time** below it. In the Classic menu the same pages are in the expandable groups. Pages with several views, like **Backups > System** or **Services > Podman**, list those views too.

In the Modern menu, a colored dot next to a sidebar item flags something that needs attention - hover it to see what:

- **Services** (red): a monitored service is down, according to an unread notification.
- **Settings** (yellow): changes are waiting for an OpenPanel or OpenAdmin restart.

Settings pages (General, OpenPanel, User Defaults, PHP, Notifications, Updates, Custom Code and Service Limits) ask for confirmation before you leave with changes that weren't saved.

![OpenAdmin sidebar menu with one link per area and the pages of the open area](/img/openadmin-screenshots/001_dashboard-menu.png#gh-light-mode-only)
![OpenAdmin sidebar menu with one link per area and the pages of the open area](/img/openadmin-screenshots/001_dashboard-menu_dark.png#gh-dark-mode-only)

## Search

Click **Search** in the top bar, or press **Ctrl + K** or **F** on any page. Before you type it offers common actions, like creating an account, adding a domain or restarting a service. Use **↑** and **↓** to move, **Enter** to open a result and **Esc** to close the search.

It finds:

- OpenPanel users with login link for their OpenPanel
- Website/Domains of users
- Features/pages in the Admin interface, shown as **Area › Page** - pages can be found by their current name, their previous name (for example **General Settings** or **CorazaWAF**) or the menu area they are in

![OpenAdmin search opened from the top bar, with matching pages, users and websites](/img/openadmin-screenshots/001_dashboard-search.png#gh-light-mode-only)
![OpenAdmin search opened from the top bar, with matching pages, users and websites](/img/openadmin-screenshots/001_dashboard-search_dark.png#gh-dark-mode-only)

## Keyboard shortcuts

OpenAdmin UI can be navigated using keyboard shortcuts: [view documentation](/docs/articles/dev-experience/openadmin-keyboard-shortcuts/).

Press **?** on any page, or click your username in the bottom-left corner and select **Keyboard shortcuts**, to show the list of available shortcuts:

![Keyboard shortcuts dialog listing the key combinations for OpenAdmin pages](/img/openadmin-screenshots/001_dashboard-shortcuts.png#gh-light-mode-only)
![Keyboard shortcuts dialog listing the key combinations for OpenAdmin pages](/img/openadmin-screenshots/001_dashboard-shortcuts_dark.png#gh-dark-mode-only)

## Take the tour

The tour walks you through the pages of OpenAdmin and points at the things that matter on each one. Click your username in the bottom-left corner and select **Take the tour**. It starts from the page you're on, or from the dashboard if that page isn't part of the tour.

- **Next**, or the **←** and **→** keys, go through the steps, **↑** and **↓** go to the previous or next page of the tour.
- **Esc** or the **×** button ends it. You can start it again at any time.
- Only the pages your account can open are shown.

## Logout

To log out of the OpenAdmin account, click your username in the bottom-left corner and select **Sign out**.

![Account menu opened from the username in the bottom-left corner of the sidebar, with the Sign out option](/img/openadmin-screenshots/001_dashboard-logout.png#gh-light-mode-only)
![Account menu opened from the username in the bottom-left corner of the sidebar, with the Sign out option](/img/openadmin-screenshots/001_dashboard-logout_dark.png#gh-dark-mode-only)

## Recent messages

The **Recent messages** button in the top bar lists the results of your actions from the last 7 days, with the button and the page they came from. They are kept only in that browser, and **Clear all** removes them. Errors also stay on the screen until you close them, and the full output of a command is under **Details**.

## Lists

Search, filters and sorting of most lists stay in the address of the page, so a reload, the Back button or a shared link opens the same list.

## On a phone

A bar at the bottom of the screen has **Dashboard**, **Accounts**, **Search** and **Menu**. **Menu** opens the whole sidebar.
