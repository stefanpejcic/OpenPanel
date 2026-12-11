---
sidebar_label: "CloudLinux vs OpenPanel: Features Mapped 1:1"
description: "How OpenPanel covers what hosting providers use CloudLinux for: LVE limits for CPU, memory, processes and IO, inodes, CageFS isolation, PHP Selector, patched old PHP versions, MySQL Governor and Imunify. What works differently, and what has no equivalent."
---

# CloudLinux vs OpenPanel: Every Feature Mapped 1:1

On cPanel and Plesk servers, CloudLinux is the layer that keeps one account from slowing down or reaching the others: LVE limits, CageFS, PHP Selector, MySQL Governor. OpenPanel doesn't need CloudLinux, because every user already runs in their own rootless Podman environment with their own limits. It runs on the operating systems it supports, without an extra license per server.

This page maps each CloudLinux feature to what OpenPanel does instead, and says where it works differently.

---

## Will OpenPanel support CloudLinux?

No, and there are no plans to. Everything CloudLinux adds to a cPanel or Plesk server, per-account limits, isolation, PHP versions with security patches, database limits and malware protection, is already part of OpenPanel, on every server and at no extra cost. Running CloudLinux under it would mean paying for a second license to get what the panel already does.

---

## Quick comparison

✅ included in OpenPanel · 🟡 included, but works differently

| CloudLinux | OpenPanel | Notes |
|---|---|---|
| **LVE: CPU (SPEED)** | ✅ Plan **CPU** limit | Applied to all of the user's containers together; if you allow it, users split it per service themselves |
| **LVE: memory (PMEM)** | ✅ Plan **RAM** limit | Hard limit, cold memory compressed in RAM with zswap, never swapped to disk; users can split it per service if allowed |
| **LVE: processes (NPROC)** | ✅ **TasksMax**, derived from plan RAM | Overridable per user, plus a PIDs limit per container |
| **LVE: entry processes (EP)** | 🟡 PIDs limit per container | No separate limit on concurrent requests |
| **LVE: IO and IOPS** | 🟡 **IO weight**, derived from plan CPU | A share of the disk, not a hard KB/s or IOPS cap |
| **Inodes** | ✅ Plan **inodes** limit | Disk quota, like disk space |
| **Bandwidth** | ✅ Plan **port speed** (Mbit/s) | Shaped per account, traffic is counted |
| **CageFS** | ✅ Rootless Podman per user | Each user has their own uid, containers and filesystem view |
| **PHP Selector** | ✅ PHP version per domain | PHP 5.6 to 8.6, extensions and php.ini per user |
| **alt-php (patched old PHP)** | ✅ Our PHP 5.6–8.1 images | Security fixes backported into end-of-life versions |
| **MySQL Governor** | ✅ The user's own MySQL or MariaDB container | Its own CPU and memory limits inside the user's limits |
| **LVE Manager statistics** | ✅ Resource Usage page | CPU, memory, processes and bandwidth against the plan's limits, with 30 days of history |
| **Imunify360 / ImunifyAV** | ✅ Firewall, CrowdSec, WAF, real-time malware scanner | ImunifyAV can be installed as well |

---

## Resource limits (LVE)

CloudLinux puts every account in a Lightweight Virtual Environment (LVE) with limits on CPU, memory, processes and IO. OpenPanel does the same with a systemd slice per user, `user-<uid>.slice`: every container the user runs (web server, PHP, database, cache) is inside it, so the limits apply to the account as a whole, not to each service.

The limits come from the user's [hosting plan](/docs/admin/plans/hosting_plans/) and are applied when the plan is assigned to the user or edited.

### CPU and memory

- **CPU**: the plan's CPU value (in cores) becomes the slice's CPU quota. A plan with 2 CPU can use at most 200% of one core, spread over all its containers.
- **Memory**: the plan's RAM value is a hard limit for the whole account. An account's memory is never swapped to disk, so one full account can't slow down the disk for everyone. On servers that support zswap (Ubuntu 26.04, Debian 13, AlmaLinux and Rocky Linux 10, new installs from 2.0.35) the account's cold memory is compressed in RAM instead, up to its RAM limit and at most a quarter of the swap, which leaves more real memory for the busy sites. On other systems accounts have no swap, and a container that reaches the limit is restarted.
- **Unlimited plans** (`0`) still get a safety ceiling: CPU is capped at all cores but two (at least half of the cores), and memory at 90% of the server's RAM, so one account can't take the whole server.

Inside those limits, users can give each of their services its own CPU, memory and PIDs limit from [Containers](/docs/panel/containers/containers/#editing-resources), for example more memory for MySQL and less for Redis. They can do this only if you allow it: the Containers page is an Enterprise feature that you turn on per plan in the [Feature Manager](/docs/admin/plans/feature-manager/). Without it, the services keep their default limits and the plan's limits still apply to the account as a whole.

### Processes (NPROC)

The number of processes and threads an account can run at once is set from the plan's RAM: **1000 per GB**, at least 1000. A plan with 4 GB RAM can run 4000. You can set a different number for one user, see [Setting the Max Processes (PIDs) Limit for a User](/docs/articles/server/how-to-set-max-processes-pids-for-user/).

Every service container also has its own PIDs limit, 100 by default, which the user can change from [Containers](/docs/panel/containers/containers/#editing-resources).

### Entry processes (EP)

CloudLinux EP limits how many requests an account serves at the same time. OpenPanel has no separate limit for that. The number of PHP processes is bounded by the PHP container's PIDs limit and memory, and a burst of requests stays inside the account's CPU and memory, so it doesn't reach the other users.

### IO

CloudLinux can cap an account's disk throughput (KB/s) and IOPS. OpenPanel sets an **IO weight** instead: each account gets a share of the disk proportional to its plan's CPU (100 per core, between 50 and 1000). When the disk is busy, an account with a bigger plan gets a bigger share, and when it isn't, any account can use it. There is no hard KB/s or IOPS cap.

### Inodes and disk space

The plan's **disk** and **inodes** limits are set as disk quotas on the user's files. When the filesystem supports project quotas, the limit also counts the files the user's containers create. Users can see what uses their inodes on the Inodes Explorer page (Enterprise).

### Usage statistics

Like the LVE Manager statistics, the [Resource Usage](/docs/panel/statistics/resource_usage/) page in OpenPanel shows each user their CPU, memory, processes and bandwidth against their plan's limits, with a chart of the last 30 days and a warning on the samples where memory or CPU was at 85% of the limit or bandwidth at 90%. It's included in every edition.

### Bandwidth

The plan's **port speed** (Mbit/s) is applied to all of the account's traffic. Unlimited plans aren't shaped, but their traffic is counted too.

---

## Isolation (CageFS)

CageFS gives every cPanel user their own view of the filesystem so they can't see other users or the system files. In OpenPanel each user is a separate Linux user with their own rootless Podman: their own containers, network and images, with no root on the server. Their PHP container sees the site folders, not the rest of `/home` or the server. There is nothing to turn on, every account is created this way.

---

## PHP versions (PHP Selector and alt-php)

- **Per domain**: each domain can use any installed PHP version, from 5.6 to 8.6, see [Select PHP Version](/docs/panel/php/domains/).
- **Extensions and settings**: users turn [extensions](/docs/panel/php/extensions/) on and off and edit [php.ini](/docs/panel/php/php_ini_editor/) for their account.
- **Old PHP versions**: like CloudLinux alt-php, OpenPanel keeps end-of-life versions patched. PHP 5.6 to 8.1 are built from source with security fixes backported from current PHP releases, and every image is rebuilt and scanned every night. The fixes in each image are listed in the [php-fpm repository](https://github.com/stefanpejcic/php-fpm#security-patches-for-eol-php) and on the [vulnerabilities page](/security/vulnerabilities/).

---

## Databases (MySQL Governor)

MySQL Governor tracks every account's queries in one shared MySQL server and throttles the ones that use too much. In OpenPanel there is no shared database server for users: each user runs their own MySQL or MariaDB container. Its CPU and memory come out of the user's own limits and can be set separately from [Containers](/docs/panel/containers/containers/#editing-resources), so slow queries on one account don't affect the databases of another.

---

## Security (Imunify360 and ImunifyAV)

What hosting providers buy Imunify for comes with OpenPanel:

- [Firewall](/docs/admin/security/firewall/) with blocklists and connection limits
- [CrowdSec](/docs/admin/security/crowdsec/) to block IPs that attack other servers
- [Web application firewall](/docs/admin/security/waf/) with the OWASP Core Rule Set
- [Real-time malware scanner](/docs/panel/security/malware-scanner/) that checks files a few seconds after they're uploaded or changed

If you prefer Imunify's scanner, ImunifyAV can still be installed, see [Setting up ImunifyAV](/docs/articles/security/setup-imunifyav/).

---

## What works differently

- **Hard IO and IOPS caps**: OpenPanel uses a proportional IO weight, see [IO](#io).
- **Entry processes limit**: there's no limit on concurrent requests by itself, see [Entry processes](#entry-processes-ep).
