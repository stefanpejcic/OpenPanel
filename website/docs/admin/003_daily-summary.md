---
sidebar_position: 3
---

# Daily summary

The **Daily summary** page shows one day of the whole server: the [daily summaries](/docs/panel/statistics/daily_summary/) of all OpenPanel accounts added up, plus the server's own health, mail, backups, PageSpeed checks and web firewall. On a [multi-server](/docs/admin/multi-server/) master it covers every server in the cluster, and each row says which server it's on.

It's listed below **Dashboard** in the sidebar. With the Classic [menu](/docs/admin/dashboard/#menu) it's a tab at the top of the dashboard. An orange mark next to it means something needs attention. It goes away once you open the page, until the summary of a newer day needs attention again.

## How it's made

Nothing is worked out when you open the page, it only reads a file saved earlier:

| Time | What runs | What it saves |
|---|---|---|
| 01:45 | `opencli email-server pflogsumm` | the mail report for the previous day |
| 04:00 | `opencli websites-pagespeed --all` | the PageSpeed check of every website, a copy per day in `/etc/openpanel/openpanel/websites/history/` |
| 06:15 | `opencli user-daily_summary --all` | each account's summary in `/etc/openpanel/openpanel/core/users/<user>/summaries/<date>.json` |
| 06:45 | `openadmin daily-summary` | the admin summary of the previous day in `/etc/openpanel/openadmin/summaries/<date>.json` |

`openadmin daily-summary` adds up the account summaries and reads the server's own logs for that day: the 5 minute Sentinel checks, the notifications, the mail report, the backup log (also after logrotate moved it), the PageSpeed copies, the web firewall logs, the requests per hour of each website and the OpenPanel access log. On a cluster master it asks every server for its part and saves the combined day. The files are kept for 30 days.

To make or remake a day by hand, for example after fixing something:

```bash
/usr/local/admin/openadmin-amd64 daily-summary --date 2026-11-18
```

Run it on the servers that are members first, then on the master. Without `--date` it makes yesterday.

Resellers see only their own accounts, worked out from the account summaries when they open the page.

## What it shows

Use the day picker in the top bar to open one of the saved days.

### The day

The top of the page says how many things there are to fix, and draws the day as 24 columns, one for each hour. The height is the number of requests, the busiest hour is green and server errors are red. Under it are requests, visitors, server errors and WAF blocks.

### The day compared with the last 30

Six numbers of the day, each with a chart of the last 30 days and its usual range. A short line under the chart says what is behind the number. Click a day in the chart to open it.

The usual range is there once 7 other days are saved. Days without data are small marks.

### Things to fix

One list of everything that needs attention: account problems, server alerts, mail blocklists and failed backups. They are grouped by cause, so a plugin with a known security hole on 14 websites is one row, and each one links to the page where you fix it. The mark in the menu uses the same count.

The list shows 9 items, **Show all** opens the rest. Alerts that ended by themselves are only counted, with a link to [Notifications](/docs/admin/notifications/).

### The servers

On a cluster master only: a row for each server with its memory, disk, backups and mail. The cube has the color of the server from the **Server** column.

### The rest of the day

Short facts that need no action, for example admin logins from new addresses, the busiest database, the slowest website in the PageSpeed checks and smaller findings worth a look. PageSpeed needs a Google API key in `/etc/openpanel/openpanel/service/pagespeed.api`.

### Busiest websites

The websites with the most requests that day, with their owner. The requests are the ones from the [Requests (24h)](/docs/admin/domains/#requests-24h) column on Manage Domains. They are kept for 2 days, so a day made again later by hand doesn't have them.

## When it's shown

The tab is shown only when the **`summary`** module is enabled on [**Settings > Modules**](/docs/admin/settings/modules/#daily-summary).

Account summaries are saved each day for users that have the **summary** feature in their [feature set](/docs/admin/plans/feature-manager/). Until the first admin summary is saved the page says there is no summary yet.
