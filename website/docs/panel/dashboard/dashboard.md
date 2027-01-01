---
sidebar_position: 1
---

# Dashboard

The OpenPanel interface is the central hub of your user account, providing access to all available tools, usage information, and notifications.

The dashboard has two views, switched with **Overview** and **Tools** in the top bar:

- **Overview** (the default): what needs your attention, plan usage, your websites, resource usage, quick actions and the 2FA, General information and How-to sections.
- **Tools**: every feature available on your plan, grouped in sections.

The panel remembers the view you used last.

This page describes the dashboard of the [Graphite](/docs/panel/dashboard/themes/#graphite) theme. Other themes have the same sections, arranged differently and without the sentence at the top.

When your hosting provider offers an upgrade plan, the dashboard also has an [**Upgrade now**](/docs/panel/dashboard/upgrade/) tab that compares your plan with the upgrade plan.

![OpenPanel dashboard Overview with a sentence about the account, plan usage, websites and the right column with two-factor authentication and general information](/img/openpanel-screenshots/dashboard/dashboard-window.png#gh-light-mode-only)
![OpenPanel dashboard Overview with a sentence about the account, plan usage, websites and the right column with two-factor authentication and general information](/img/openpanel-screenshots/dashboard/dashboard-window_dark.png#gh-dark-mode-only)

## Overview

### What needs your attention

The dark header says the most important thing about your account in one sentence, with a button to the page where you can fix it. When there is more than one problem, the most urgent one is in the sentence. **2 more problems** under it opens the list of the others, each with a link.

The order is:

1. **Websites or email don't work now**: the disk or the files limit is full, the web server, a database, PHP or an app is stopped, a service keeps stopping, a website is suspended, a certificate expired, the hourly email limit is reached or a mailbox is full.
2. **They soon won't**: the disk or the files limit is at 95% or more.
3. **Security and data**: malware was found, visitors saw errors on a website yesterday, a certificate expires in 3 days or less, WordPress has known security holes, there is no recent backup or no backup is set up.
4. **Can wait**: the disk, the files limit or a mailbox is filling up, a certificate expires in two weeks, a service ran out of memory, a scheduled task keeps failing.

When there are no problems:

- A new account shows the next step: add a domain, then install a website.
- Suggestions, like turning on 2FA or moving to a newer PHP version, come next.
- When nothing needs your attention it says **Everything is running**.

Suggestions and **Your account has no backup set up** have **Not now**, which hides that one for a month in this browser.

A stopped service is a problem only when something needs it. A database server without databases or a PHP version that no website uses isn't mentioned. If the server doesn't answer, the header says that the state of your services isn't known.

Only what your plan includes is mentioned.

### Plan usage

The numbers at the bottom of the header show how many websites, domains, databases, email accounts and FTP accounts you use out of your plan's limit, or **Unlimited** when there is no limit. Only items enabled on your plan are shown. **Disk** and **Memory** are next to them.

If your plan has the Emails feature and an hourly email limit, **Emails this hour** shows how many emails you sent out of that limit. It turns yellow at 80% and red once the limit is reached, hover it to see when it resets. Read more in [Hourly limit](/docs/panel/emails/#hourly-limit).

Click a number to open that page. **Emails this hour** opens [Track delivery](/docs/panel/emails/track_delivery/) when it is enabled on your plan.

### Add a domain or website

**Add domain** and **New website**, in the header, open a short form without leaving the dashboard:

![New website form open on the dashboard, with WordPress, Git and AI to choose from](/img/openpanel-screenshots/dashboard/dashboard-new-website.png#gh-light-mode-only)
![New website form open on the dashboard, with WordPress, Git and AI to choose from](/img/openpanel-screenshots/dashboard/dashboard-new-website_dark.png#gh-dark-mode-only)

- **Add domain**: type the domain and click **Add domain**. The document root is filled in for you. If the docroot feature is enabled on your plan, **Custom** next to it opens the full form, where you can pick another folder.
- **New website**: pick what to install, then one of your domains. WordPress and Website builder are installed right away. Other choices open their install form with the domain already filled in. **AI** creates a token so an AI assistant can manage your account.

You can leave the page while a website is being installed, the installation continues. When you come back, the dashboard shows its progress.

When you have used all websites or domains on your plan, the button is disabled and hovering over it tells you so.

### Websites

Lists up to six of your websites, the busiest first by the requests in the latest [Daily summary](/docs/panel/statistics/daily_summary/) (newest first when there is none yet), with what they run on (for example WordPress or a Node.js app), a graph of their requests in the last 24 hours (a website in a subfolder, like `example.com/blog`, has only its own), and their status: **Active**, **Running**, **Stopped** or **Suspended**. Click a site's name to manage it, or open the **Actions** menu on its row for **Manage**, **Open site**, **File manager**, **DNS zone** and **SSL**. **View all** opens the [Sites](/docs/panel/applications/sites/) page.

**Scan** finds sites that were installed by hand and adds them to Site manager. If you have no websites yet, **New website** opens the form in this section.

On plans without websites, this section lists what your plan is for instead: email accounts, databases, FTP accounts, containers or domains. A button for a new one opens a short form here too, and shows the login details once it is created. Links on each row open the tool you use with it, for example **Webmail** for an email account or **phpMyAdmin** for a database.

### Usage

Shows your storage, inodes, CPU and memory usage against your plan's limits. CPU and memory are read live from the server, and are shown only when the Resource usage page is enabled on your plan (otherwise the section shows only disk and inodes). Click any row, or **View details**, for the [Resource usage](/docs/panel/statistics/resource_usage/) page.

![Usage section of the dashboard Overview with storage, inodes, CPU and memory against the plan limits](/img/openpanel-screenshots/dashboard/dashboard-usage.png#gh-light-mode-only)
![Usage section of the dashboard Overview with storage, inodes, CPU and memory against the plan limits](/img/openpanel-screenshots/dashboard/dashboard-usage_dark.png#gh-dark-mode-only)

### Quick actions

Shortcuts to the tools you are most likely to need, such as File manager, phpMyAdmin, DNS zone editor, SSL certificates, Cron jobs, Backups and Webmail. Only tools enabled on your plan are shown. **All tools** switches to the Tools view.

## Tools

All features available on your plan, grouped in sections like Websites, Domains, Email, Files and Databases.

Use the two buttons next to **View** to choose how the tools are shown:

- **Details**: each tool with a short description.
- **Columns**: only the names, in columns, so more of them fit on the screen.

![Tools view in the Details look, each tool with a short description](/img/openpanel-screenshots/dashboard/dashboard-tools.png#gh-light-mode-only)
![Tools view in the Details look, each tool with a short description](/img/openpanel-screenshots/dashboard/dashboard-tools_dark.png#gh-dark-mode-only)

![Tools view in the Columns look, tool names grouped by section](/img/openpanel-screenshots/dashboard/dashboard-tools-columns.png#gh-light-mode-only)
![Tools view in the Columns look, tool names grouped by section](/img/openpanel-screenshots/dashboard/dashboard-tools-columns_dark.png#gh-dark-mode-only)

When your hosting provider offers an upgrade plan, tools that are only in that plan are shown greyed out. Hovering over one says *Upgrade to &lt;plan&gt; to use this feature.*, and clicking it opens the [Upgrade now](/docs/panel/dashboard/upgrade/) tab.

Type in **Find a tool** at the top to filter the tools, for example *DNS*, *PHP version* or *backups*, and press **Enter** to open the first one. Press **/** anywhere on the Tools view to jump to it.

In the Details look, click the **star** next to a tool to add it to your [Favorites](#favorites). Favorites are listed first, click the star again to remove one.

### Customize the layout

In the Details look, drag a section by its title to move it. Below the sections, next to **Layout**:

- **Lock layout**: stops sections from being dragged, so you can't move them by accident, for example while scrolling on a phone. Click **Unlock layout** to allow it again.
- **Reset layout**: puts every section back in its original order.

![Layout row below the tools, with the lock and reset buttons](/img/openpanel-screenshots/dashboard/dashboard-layout.png#gh-light-mode-only)
![Layout row below the tools, with the lock and reset buttons](/img/openpanel-screenshots/dashboard/dashboard-layout_dark.png#gh-dark-mode-only)

The section order, the look and the lock are saved in your browser, so they apply only on that browser and are cleared if you clear its site data.

### Daily summary notice

Once a day, when yesterday's [Daily summary](/docs/panel/statistics/daily_summary/) found something to check, the dashboard shows the notice *Yesterday's summary found something to check.* with the number of items that **Needs your attention** and that are **Worth a look**, and a **View summary** link.

## Two-Factor Authentication

This section shows whether [Two-Factor Authentication](/docs/panel/security/2fa/) is enabled for your account. If it isn't, click **Enable 2FA** to set it up. If it is, the switch says **Click to disable 2FA**.

![Two-factor authentication section showing 2FA as disabled with the Enable 2FA button](/img/openpanel-screenshots/dashboard/dashboard-twofa.png#gh-light-mode-only)
![Two-factor authentication section showing 2FA as disabled with the Enable 2FA button](/img/openpanel-screenshots/dashboard/dashboard-twofa_dark.png#gh-dark-mode-only)

## Information

The **General information** section shows your account, plan and the addresses you need to connect:

- Current user
- Hosting plan
- IP address (shared or dedicated), with a copy button
- Last login IP address, with a link to your login history
- Nameservers (if configured), with a copy button

![General information section with the username, plan, IP address, last login IP address and nameservers](/img/openpanel-screenshots/dashboard/dashboard-information.png#gh-light-mode-only)
![General information section with the username, plan, IP address, last login IP address and nameservers](/img/openpanel-screenshots/dashboard/dashboard-information_dark.png#gh-dark-mode-only)

## How-to Guides

If enabled by the Administrator, the **General how-to** section will display links to Knowledge Base articles configured by your hosting provider, or to the official OpenPanel documentation by default.

![General how-to section with links to knowledge base articles](/img/openpanel-screenshots/dashboard/dashboard-howto.png#gh-light-mode-only)
![General how-to section with links to knowledge base articles](/img/openpanel-screenshots/dashboard/dashboard-howto_dark.png#gh-dark-mode-only)

## Favorites

When [Favorites feature](/docs/admin/settings/modules/#favorites) is enabled by Administrator, users can bookmark up to 10 pages from the OpenPanel interface. These pages will appear in the sidebar menu. You can also add a page with the star next to it on the [Tools](#tools) view. To add a page to favorites, left-click the star icon at the right end of the top bar. To remove a page, right-click the same icon.

![Star icon at the right end of the top bar, used to add the current page to favorites](/img/openpanel-screenshots/dashboard/dashboard-favorites.png#gh-light-mode-only)
![Star icon at the right end of the top bar, used to add the current page to favorites](/img/openpanel-screenshots/dashboard/dashboard-favorites_dark.png#gh-dark-mode-only)

Saved pages are listed under **Favorites** at the top of the sidebar:

![Favorites list at the top of the sidebar with a saved page](/img/openpanel-screenshots/dashboard/dashboard-favorites-sidebar.png#gh-light-mode-only)
![Favorites list at the top of the sidebar with a saved page](/img/openpanel-screenshots/dashboard/dashboard-favorites-sidebar_dark.png#gh-dark-mode-only)

## Services

A service badge with the service name and its status is shown in the top bar, but only on pages that manage a container, such as MySQL, Redis or Cron Jobs. Other pages don't show it.

Hover over the service name to see live information about its container:

- Name
- CPU Usage
- RAM Usage
- Memory %
- Network I/O
- Block I/O
- PIDs

If the Services feature is allowed on your plan, a **Manage** link next to the badge opens the service's page. If only the Docker feature is allowed, **Manage** opens the service on the [Containers](/docs/panel/containers/) page instead.

![Service badge in the top bar with its tooltip showing the container name and resource usage](/img/openpanel-screenshots/dashboard/dashboard-service.png#gh-light-mode-only)
![Service badge in the top bar with its tooltip showing the container name and resource usage](/img/openpanel-screenshots/dashboard/dashboard-service_dark.png#gh-dark-mode-only)

## Search

Click **Search** in the top bar or press **Ctrl + K** to open the search. Before you type it offers common actions, like **New domain**, **New website** and **File manager**. Use **↑** and **↓** to move, **Enter** to open a result and **Esc** to close it. It searches across pages/features, files and folders, websites, domains, email accounts, FTP accounts, containers, services, cron jobs, and MySQL/PostgreSQL databases and users. Results are limited to what's enabled on your plan, some entity types (databases, domains, emails, FTP, containers, services, websites, cron jobs) additionally require an Enterprise license.

![Search opened from the top bar, with results for mysql](/img/openpanel-screenshots/dashboard/dashboard-search.png#gh-light-mode-only)
![Search opened from the top bar, with results for mysql](/img/openpanel-screenshots/dashboard/dashboard-search_dark.png#gh-dark-mode-only)

## AI Assistant

When the AI Assistant is enabled by your hosting provider, an **AI** button is shown in the top bar, next to **Search**. Click it to open the assistant on the right side of the page. It's available on every page, so you can keep it open while you follow its steps.

![AI button in the top bar, between Search and the favorites star](/img/openpanel-screenshots/dashboard/dashboard-ai-button.png#gh-light-mode-only)
![AI button in the top bar, between Search and the favorites star](/img/openpanel-screenshots/dashboard/dashboard-ai-button_dark.png#gh-dark-mode-only)

Ask a question in your own words, for example *How do I add a new domain?* or *Why does my website show a 502 error?*, and press **Enter** to send it. Use **Shift + Enter** for a new line. When the chat is empty, a few example questions are shown that you can click.

The assistant answers using the panel documentation and knows which features are available on your plan and which page you are on, so you can also ask *What can I do on this page?*.

![AI Assistant open on the right side of the dashboard, answering how to point a domain to the server and listing the account domains](/img/openpanel-screenshots/dashboard/dashboard-ai-window.png#gh-light-mode-only)
![AI Assistant open on the right side of the dashboard, answering how to point a domain to the server and listing the account domains](/img/openpanel-screenshots/dashboard/dashboard-ai-window_dark.png#gh-dark-mode-only)

Depending on what your hosting provider allows, the assistant can also look things up in your account, like your domains, websites, email accounts or disk usage, and make changes for you, like adding a domain or creating an email account. Ask for it in your own words, for example *Which domains do I have?* or *Create info@example.com with a 2 GB quota*. Click **Info** to see what it can do on your account.

Looking things up happens right away. Before the assistant changes anything, it shows a card with the action and the exact values it will use:

- **Approve**: runs the action once.
- **Always allow**: runs the action and doesn't ask again for the same kind of action, for example adding a domain.
- **Decline**: skips it, and the assistant won't try it again unless you ask.

![AI Assistant asking for approval to create an email account, with the request details and Approve, Always allow and Decline buttons](/img/openpanel-screenshots/dashboard/dashboard-ai-confirm.png#gh-light-mode-only)
![AI Assistant asking for approval to create an email account, with the request details and Approve, Always allow and Decline buttons](/img/openpanel-screenshots/dashboard/dashboard-ai-confirm_dark.png#gh-dark-mode-only)

Actions that delete or overwrite data, like removing a domain, deleting files or changing a password, are marked **Destructive** and always ask, even if you allowed a similar action before. The assistant also asks again for every change after it has read files or logs while answering the same question, because those can contain text written by others.

![Destructive action card in the AI Assistant for removing a domain, with only Approve and Decline buttons](/img/openpanel-screenshots/dashboard/dashboard-ai-destructive.png#gh-light-mode-only)
![Destructive action card in the AI Assistant for removing a domain, with only Approve and Decline buttons](/img/openpanel-screenshots/dashboard/dashboard-ai-destructive_dark.png#gh-dark-mode-only)

Everything the assistant looks up or changes is recorded in your [Activity log](/docs/panel/security/account_activity/), together with whether you approved it.

AI can make mistakes, so check the details on each card before you approve it.

Buttons at the top of the assistant:

- **Info**: shows what the assistant can do, how many questions you've asked this month, and the actions you've set to **Always allow**. Click **Remove** next to an action to have the assistant ask again. Your hosting provider can set a monthly limit.
- **New chat**: clears the conversation and starts over.
- **Close**: hides the assistant. You can also press **Esc**.

![AI Assistant info panel with what the assistant can do, questions used this month and the always allowed actions with Remove buttons](/img/openpanel-screenshots/dashboard/dashboard-ai-info.png#gh-light-mode-only)
![AI Assistant info panel with what the assistant can do, questions used this month and the always allowed actions with Remove buttons](/img/openpanel-screenshots/dashboard/dashboard-ai-info_dark.png#gh-dark-mode-only)

The conversation is kept in your browser while the tab is open, so it stays when you move between pages and is cleared when you close the tab.

## Messages

Results of your actions show as messages at the bottom right of the page. A message goes away after 5 seconds, or stays while your mouse is over it. Newer messages are in front of older ones, point at them to see all of them.

## On a phone

A bar at the bottom of the screen has **Dashboard**, the first two areas of the menu (for example **Websites** and **Domains**), **Search** and **Menu**. **Menu** opens the whole sidebar.

## Getting Started Tour

On first login, a short guided tour highlights the main areas of the interface. You can skip it at any time; it won't reappear once dismissed.

The tour can be started from the last step of the [Onboarding](/docs/panel/dashboard/onboarding/) wizard, or at any time from the profile menu at the bottom of the sidebar. Started from the menu it begins with the page you are on, then goes on to the other pages included in your plan.

Click **Next** or use the **←** and **→** keys to move between steps, and **↑** and **↓** to move between pages. Press **Esc** to close it.
