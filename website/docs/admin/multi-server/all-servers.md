---
sidebar_position: 3
---

# Work with all servers

## Switch servers

Click the server name at the top of the sidebar and pick a server. It opens on its own address and the master logs you in there, **Back to** in the sidebar returns to the master. A red dot next to a server means the master can't reach it.

Pages that only make sense for one server, like logs, services or resource usage, also have a server picker, so you can look at another server without switching.

![Server menu at the top of the sidebar listing the master and the slaves, one offline and one paused](/img/openadmin-screenshots/multi-server/server-menu.png#gh-light-mode-only)
![Server menu at the top of the sidebar listing the master and the slaves, one offline and one paused](/img/openadmin-screenshots/multi-server/server-menu_dark.png#gh-dark-mode-only)

## Data from all servers

On the master, lists show the rows of every server:

- Tables like users, domains, websites, plans, email accounts, FTP accounts and notifications get a **Server** column and a filter next to the search box. Click the column header to sort by server.
- Counts above tables, like "8 plans across 3 servers", count all servers.
- The dashboard totals, the daily summary and the **Servers** widget cover all servers.
- **Services** shows the status of each service on every server, with **RESTART NEEDED** in the column of the server that needs it. When several servers need the same restart, **Restart on all &lt;number&gt; servers** under the service name restarts it everywhere at once.
- The resource usage in the header shows the highest value of all servers, and the tooltip lists each server.
- **Emails > Rspamd** shows the statistics and history of [every server that has it on](/docs/admin/emails/rspamd/#servers).
- Search finds pages and accounts on every server. Accounts from another server are shown with its name, like `john (server2)`.
- Notifications from all servers are listed together, newest first, with a mark for the server each one is from, and **Acknowledge all** applies to every server.

![Users list with accounts from all servers and a Server column and filter](/img/openadmin-screenshots/multi-server/users-all-servers.png#gh-light-mode-only)
![Users list with accounts from all servers and a Server column and filter](/img/openadmin-screenshots/multi-server/users-all-servers_dark.png#gh-dark-mode-only)

![Services page with a status column for each server](/img/openadmin-screenshots/multi-server/services-all-servers.png#gh-light-mode-only)
![Services page with a status column for each server](/img/openadmin-screenshots/multi-server/services-all-servers_dark.png#gh-dark-mode-only)

![Search results with users from every server and the server name under each](/img/openadmin-screenshots/multi-server/search-all-servers.png#gh-light-mode-only)
![Search results with users from every server and the server name under each](/img/openadmin-screenshots/multi-server/search-all-servers_dark.png#gh-dark-mode-only)

![Cluster widget on the dashboard with each server, its users, domains and version](/img/openadmin-screenshots/multi-server/dashboard-cluster-widget.png#gh-light-mode-only)
![Cluster widget on the dashboard with each server, its users, domains and version](/img/openadmin-screenshots/multi-server/dashboard-cluster-widget_dark.png#gh-dark-mode-only)

## Actions on rows of other servers

Links, menus and buttons in a row act on the server the row belongs to. Opening a user from another server switches to that server. Bulk actions split the selection and run on each row's own server. A longer one shows how many rows are done on all servers together, like "3 / 10".

When creating something, like a user, administrator or reseller, pick the server in the form.

## Apply on servers {#apply-on-servers}

Pages that save settings have a menu that says where the change goes, like **Apply on all servers**. Click it to choose:

- **All servers**,
- all except some: clear the servers that should stay as they are,
- a few: check only the ones you want,
- **Only this one**, the server you're on.

The server you're on is always saved, and it goes first. When it refuses the change, the others don't get it. Then the master makes the same change on the chosen servers, and a notice shows the result for each of them. To change only another server, open it with the **Server** menu first.

On the master all servers are chosen at the start, and on a slave only that slave. The choice is for the open page and isn't remembered. An offline server can be chosen too, it gets the change [when it's back](manage-servers#offline-servers). Paused servers aren't listed.

![Menu with all servers checked, the server you're on locked and an offline one that gets the change later](/img/openadmin-screenshots/multi-server/apply-servers.png#gh-light-mode-only)
![Menu with all servers checked, the server you're on locked and an offline one that gets the change later](/img/openadmin-screenshots/multi-server/apply-servers_dark.png#gh-dark-mode-only)

Some settings always stay on one server:

- Domain, ports and SSL under **Settings > General**.
- License.
- 2FA and passkeys of your own account.

The timezone, root password, SSH, [Rspamd](/docs/admin/emails/rspamd/), [SMTP restrictions](/docs/admin/security/smtp-restrictions/) and [AI & Bot Control](/docs/admin/security/bot-control/) pages start with **Only this one**, since those usually differ per server.

On the last two only turning it on or off, the rate limit and **Apply to all domains** go to the chosen servers. A policy of one domain or an allowed account changes only on the server it's on.

WAF profiles and rules under **Security > Web firewall (Coraza)** always go to every server. **Update now** in **Settings > Updates** updates the chosen servers right away. To update one first and the others after it works, use [the update of the cluster](manage-servers#update).
