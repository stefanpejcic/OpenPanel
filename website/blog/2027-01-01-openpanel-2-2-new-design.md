---
title: "OpenPanel 2.2: One Design for OpenAdmin, OpenPanel, Gavran and Golub"
description: "OpenAdmin, the OpenPanel user panel, the Gavran database client and Golub webmail now share one design. New servers get all of it by default, on existing servers you choose what your users get."
slug: openpanel-2-2-new-design
authors: stefanpejcic
tags: [OpenPanel, OpenAdmin, Themes, Updates]
hide_table_of_contents: false
is_featured: true
---

OpenPanel 2.2 is the biggest change of how the panel looks since the first version. Four apps that you and your users open every day now share one design: **OpenAdmin**, the **OpenPanel** user panel, the **Gavran** database client and **Golub** webmail. A user who goes from the panel to a database or to email stays in the same place, with the same menu, buttons and colors.

- **New servers** get all of it by default.
- **Servers you already run** get the new OpenAdmin with the update. For your users nothing changes: OpenAdmin shows a notification, and you choose what to turn on and when.

<!-- truncate -->

![Dashboard of OpenAdmin 2.2 with one sentence about the state of the server and a drawing of it](/img/blog/openpanel-2-2/openadmin-dashboard-light.webp#gh-light-mode-only)
![Dashboard of OpenAdmin 2.2 with one sentence about the state of the server and a drawing of it](/img/blog/openpanel-2-2/openadmin-dashboard-dark.webp#gh-dark-mode-only)

## Why a redesign

A hosting panel shows a lot of numbers, and most days you need only one answer: is everything fine, and if not, what do I do first?

So we started from that question, not from colors. Three rules came out of it, and all four apps follow them:

1. **Say it in words first.** A page starts with a sentence about its state, and the numbers come after it.
2. **Color has a meaning.** Everything is black, white and gray. Green is what works, yellow is what needs a look, red is what is broken.
3. **Everything stays where it was.** Menus, page addresses and API are the same, so your bookmarks and scripts still work.

## OpenAdmin

### The dashboard says what needs attention

The sentence at the top is about the thing this server needs the most, with a button that takes you to it: a service that stopped, a disk that is almost full, updates that wait. When there is nothing to do, it says so.

Next to it is a drawing of the server. Its lights follow the real CPU, memory, disk and network usage.

### Find anything with Ctrl + K

Search opens from every page and finds users, domains, websites and pages. With a few hundred accounts on a server this is faster than any menu.

![Search in OpenAdmin with the pages about backups](/img/blog/openpanel-2-2/openadmin-search-light.webp#gh-light-mode-only)
![Search in OpenAdmin with the pages about backups](/img/blog/openpanel-2-2/openadmin-search-dark.webp#gh-dark-mode-only)

### Pages that explain themselves

- **Accounts** show a drawing of the containers of the account: green when they run, yellow near a limit, red when one has a problem.
- **Security center** has every protection in one list. Open one to see why it matters, what we recommend and what it did lately.
- **Daily summary** draws the day hour by hour and puts what needs attention first.
- **Update history** shows every step of an update with its time, errors and warnings.
- **DNS zones** are edited in a table, without touching the zone file.
- **Files and templates** open in an editor with colored code, line numbers and search.

![Page of an account in OpenAdmin with a drawing of its containers](/img/blog/openpanel-2-2/openadmin-account-light.webp#gh-light-mode-only)
![Page of an account in OpenAdmin with a drawing of its containers](/img/blog/openpanel-2-2/openadmin-account-dark.webp#gh-dark-mode-only)

![Security center of OpenAdmin with every protection in one list](/img/blog/openpanel-2-2/openadmin-security-light.webp#gh-light-mode-only)
![Security center of OpenAdmin with every protection in one list](/img/blog/openpanel-2-2/openadmin-security-dark.webp#gh-dark-mode-only)

### A setup that does the work

After the installation you used to get pages with links to settings. Now there are 11 steps that do the work: domain with SSL, services, security, notifications, defaults for new accounts, branding, languages, backups and the first account.

The DNS record is checked while you type, and the certificate is issued in the background while you go on. Each step can be skipped or repeated. The setup opens only on new servers, and you can read more about it [in the docs](/docs/admin/dashboard/#onboarding).

## Graphite, the new theme of the user panel

The new look of the user panel is a theme, [Graphite](/themes/). It has a dark frame around a calm page, a header with a drawing on every page, and one green accent, in light and dark.

![Dashboard of the user panel with the Graphite theme](/img/openpanel-screenshots/themes/graphite-dashboard.png#gh-light-mode-only)
![Dashboard of the user panel with the Graphite theme](/img/openpanel-screenshots/themes/graphite-dashboard_dark.png#gh-dark-mode-only)

- **The dashboard** starts with what needs attention, then shows websites, usage and account details. All tools are on the second tab.
- **The name of the page** in the top bar opens its other tabs, so there is no second row of links.
- **On a phone** the main pages are in a bar at the bottom, within reach of your thumb.
- **Messages** appear at the bottom right and don't move the page.

![Domains page of the user panel with the Graphite theme](/img/openpanel-screenshots/themes/graphite-domains.png#gh-light-mode-only)
![Domains page of the user panel with the Graphite theme](/img/openpanel-screenshots/themes/graphite-domains_dark.png#gh-dark-mode-only)

Every page that Graphite doesn't change comes from the panel itself, so new features work in it from the first day. The source is [on GitHub](https://github.com/stefanpejcic/graphite-openpanel-theme), and you can use it as a start for your own theme.

## Gavran, for databases

[Gavran](https://github.com/stefanpejcic/Gavran) opens inside OpenPanel for MySQL, MariaDB and PostgreSQL. Your users browse and edit data, run SQL, and import or export a database without a second login. It is one small container without PHP, so it also uses much less memory than phpMyAdmin.

![A table opened in Gavran](/img/blog/openpanel-2-2/gavran-light.webp#gh-light-mode-only)
![A table opened in Gavran](/img/blog/openpanel-2-2/gavran-dark.webp#gh-dark-mode-only)

Read more in [Gavran](/docs/panel/mysql/gavran).

## Golub, for email

[Golub](https://golubmail.com/) is the webmail. The **Webmail** link next to an email address opens it without a password, on a computer or a phone. It reads the same mailboxes as Roundcube, so nothing changes for the mail itself.

![Inbox in Golub webmail](/img/blog/openpanel-2-2/golub-light.webp#gh-light-mode-only)
![Inbox in Golub webmail](/img/blog/openpanel-2-2/golub-dark.webp#gh-dark-mode-only)

Gavran and Golub are free and open source, and work without OpenPanel too.

## What happens on your server

| | New servers | Existing servers |
|---|---|---|
| OpenAdmin | New look | New look |
| User panel | Graphite | Keeps its theme |
| Database client | Gavran, phpMyAdmin can be turned on in Modules | Keeps what is on now, Gavran is updated if you use it |
| Webmail | Golub | Keeps the one you use, Golub is updated if you use it |

On an existing server OpenAdmin shows one notification about the new look. It opens **Settings > New design**, where Graphite, Golub and Gavran each have a button that turns it on and one that goes back. The page also says what changes for your users.

Each one is separate. Users who picked their own theme keep it, and contacts and settings of Roundcube stay in Roundcube, so they are there again if you go back. Resellers can choose a theme for their own users too, see [Branding, nameservers and theme](/docs/admin/accounts/resellers/#branding-nameservers-and-theme).

## Emails and pages for visitors

Notifications, the daily report, the welcome email and the password reset have the new look, and so do the pages for suspended and empty websites. If you made [your own templates](/docs/articles/dev-experience/customizing-openadmin-email-templates), they stay as you made them.

![The welcome email and the daily report](/img/blog/openpanel-2-2/emails-light.webp#gh-light-mode-only)
![The welcome email and the daily report](/img/blog/openpanel-2-2/emails-dark.webp#gh-dark-mode-only)

![Pages visitors see on a domain without a website and on a suspended website](/img/blog/openpanel-2-2/visitor-pages-light.webp#gh-light-mode-only)
![Pages visitors see on a domain without a website and on a suspended website](/img/blog/openpanel-2-2/visitor-pages-dark.webp#gh-dark-mode-only)

## More than a new look

The same release has changes you will notice on the memory graph. ClamAV runs only while files are scanned, file agents use about 2 MB instead of 19 MB, and accounts without domains don't keep a web server running. Resellers get their own branding and nameservers, and can import cPanel, CyberPanel and DirectAdmin backups.

The full list is in the [2.2.0 changelog](/docs/changelog/2.2.0/).

## Update

Servers with automatic updates get 2.2.0 on their own. To update now, open **OpenAdmin > Settings > Updates**, or run:

```bash
opencli update --force
```

Want to look around first? Open the [live demo](/demo/), or [install OpenPanel](/install/) on a fresh server. If something looks wrong or you miss something from the old design, tell us on [GitHub](https://github.com/stefanpejcic/OpenPanel/issues) or [Discord](https://discord.openpanel.com/).
