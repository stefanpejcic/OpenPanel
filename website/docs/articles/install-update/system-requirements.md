---
sidebar_label: "System Requirements & Sizing"
description: "OpenPanel minimum and recommended system requirements, and how much RAM, CPU and disk you need for 1, 10, 50 or 100+ websites - with a link to the resource calculator."
---

# OpenPanel System Requirements: How Much RAM, CPU and Disk Do You Need?

This page lists the minimum requirements for installing OpenPanel and explains how to size a server for the number of websites and users you plan to host.

For an exact estimate for your setup, use the **[OpenPanel Resource Calculator](/calculator)**.

---

## Minimum Requirements

| | Minimum | Recommended |
|---|---|---|
| **RAM** | 2 GB | 4 GB or more |
| **Disk** | 20 GB (the installer needs 5 GB free) | 50 GB or more, SSD/NVMe |
| **CPU** | 1 core | 2 cores or more |
| **Architecture** | x86_64 (AMD64) or ARM64 (AArch64) | |
| **Network** | Public IPv4 address | |
| **Virtualization** | Full VM (KVM, VMware, Hyper-V, Xen HVM) or bare metal | |

**Supported operating systems:** Ubuntu 22.04, 24.04 and 26.04, Debian 10-13, AlmaLinux 9.5 and 10, Rocky Linux 9.6 and 10, CentOS 9.5. Ubuntu 24.04 is recommended. See the [full list and known issues](/docs/admin/intro/#requirements).

**Not supported:** Windows, macOS, shared hosting accounts, and container-based VPS (OpenVZ, LXC, Docker). The server must be a **clean** install with no other control panel or web server.

---

## How OpenPanel Uses Resources

OpenPanel runs every user's services (web server, PHP, database, caching) in that user's own isolated containers. This makes sizing more predictable than on traditional panels:

1. **A fixed system base.** The operating system, OpenPanel, OpenAdmin, the Caddy proxy, MySQL for panel data, Redis, DNS and phpMyAdmin: **1.1 GB of RAM** on a new server, around **1.4 GB** once it hosts websites, and around **1 GB more** with email.
2. **A cost per account.** Containers of an account keep running when its sites get no traffic. With Apache or Nginx, MariaDB and one PHP version they use about **220 MB of RAM**, about half of it MariaDB, and almost no CPU. MySQL needs about 180 MB more, and an account whose user is in OpenPanel about 60 MB. An account without a website uses about **10 MB**.
3. **A small cost per website.** Each WordPress site in the same account adds about **15 MB of RAM** and **145 MB of disk**, a second PHP version in the account about **45 MB of RAM**.
4. **Shared images, downloaded once.** Web server, database and PHP images are stored once on disk and shared by every user - adding users doesn't multiply them.
5. **Real usage from traffic.** A WordPress page that isn't cached takes about 0.1 seconds of one CPU core. Busy sites use more CPU and RAM. [Varnish](/docs/panel/caching/varnish/) keeps ready pages in memory: it adds about 60 MB of RAM to an account, and a cached page takes about 20 times less CPU. Each user can be capped with [plan limits](/docs/articles/containers/are-plan-limits-hard-or-soft-limits/), so one busy site can't take down the whole server.

Because most hosted sites are idle most of the time, one server can host far more accounts than the sum of their plan limits. These figures are [measured](/calculator/benchmark/).

---

## Quick Sizing Guide

Rough starting points for **RAM**, assuming typical small websites (WordPress, PHP sites), MariaDB, one PHP version, DNS enabled and **two websites per account**. The disk figures include two empty WordPress sites per account - add uploads, databases and emails on top, and about 10 GB on servers with more than 20 GB free, where the installer downloads all service images.

| Accounts, two websites each | RAM without email | RAM with email | Disk (system) | Try it |
|---|---|---|---|---|
| 1-3 (personal) | 2.5 GB | 3.5 GB | 10 GB | [Calculate](/calculator?users=3&sites=2&dns=1) |
| 10 | 4.5 GB | 5.5 GB | 10 GB | [Calculate](/calculator?users=10&sites=2&dns=1) |
| 25 | 8 GB | 9 GB | 20 GB | [Calculate](/calculator?users=25&sites=2&dns=1) |
| 50 | 14 GB | 15 GB | 30 GB | [Calculate](/calculator?users=50&sites=2&dns=1) |
| 100 | 26 GB | 27 GB | 50 GB | [Calculate](/calculator?users=100&sites=2&dns=1) |
| 200 | 50.5 GB | 51.5 GB | 100 GB | [Calculate](/calculator?users=200&sites=2&dns=1) |

For more than 500 accounts, use several servers in a [cluster](/features/clustering/).

If the websites are yours, put them in fewer accounts: 9 WordPress sites used **306 MB** in one account, three accounts with 3 sites each need about **730 MB**.

These are figures for websites with little traffic. Add headroom for busy sites: WooCommerce shops, forums and sites with heavy traffic can need 1 GB of RAM or more each on their own.

:::tip Rule of thumb
Count **1.5 GB for the server and 0.25 GB for each account**: **4 GB of RAM** for up to 10 accounts, **8 GB** for up to 25, **16 GB** for up to 55, and more for busy sites. Upgrading RAM later is easy on most cloud providers.

This is for accounts with MariaDB, MySQL needs up to 0.2 GB more.
:::

---

## Using the Resource Calculator

The [calculator](/calculator) estimates **CPU, RAM and disk** from the options you choose:

- **Number of users**, **websites per user** and **page views per day**.
- The **CPU / RAM limit per user** from your hosting plans. The limits give the *maximum* if every user maxes out at once; the recommendation is based on typical usage.
- **Database** (MySQL or MariaDB), **web server** (Nginx, Apache, OpenResty, OpenLiteSpeed) and the number of **PHP versions** each user has - each adds shared disk space, and each extra PHP version an account uses adds about 45 MB of RAM.
- **Caching** (Redis, Valkey, Memcached), and **Varnish** for accounts with more than 5 websites on servers with at least 100,000 page views a day.
- **Add-ons**: DNS, phpMyAdmin, email, FTP, ClamAV and ImunifyAV. **ClamAV** is the heaviest (about 1 GB of RAM, only while files are scanned) - use ImunifyAV if you're short on memory.

It also shows whether the setup fits the free **Community** edition or needs **Enterprise**. You can share the result - the settings are saved in the URL.

---

## Other Things to Consider

- **Disk speed matters more than size.** Use SSD or NVMe storage; databases and PHP are slow on HDDs.
- **Swap.** The installer creates a swap file automatically on servers with 32 GB of RAM or less. Swap prevents crashes during memory spikes but is not a replacement for RAM. See [How to Add Swap](/docs/articles/server/how-to-add-swap/).
- **Backups** need extra disk space (or remote storage) - see [Configuring Backups](/docs/articles/backups/configuring-backups/).
- **Email** storage grows over time. Plan mailbox quotas, or [store email on a remote server](/docs/articles/email/how-to-use-remote-server-for-emails-in-openpanel/).

---

## Related

- [Install OpenPanel](/docs/articles/install-update/install/)
- [How to find which site is using high CPU or RAM](/docs/articles/server/high-cpu-ram-usage/)
- [Suggested hosting plan limits](/docs/articles/hosting-business/hosting-plan-templates/)
