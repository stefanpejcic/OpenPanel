---
title: "How Much RAM Do 9 WordPress Sites Need? One Account vs Three, One PHP Version vs Three"
description: "We measured OpenPanel 2.0.40 with 1, 3 and 9 WordPress sites. An account cost about 405 MB of RAM, 220 MB from 2.0.41, and each site in it about 15 MB. How accounts, PHP versions and OPcache change the server you need."
slug: how-much-ram-wordpress-sites-openpanel
authors: stefanpejcic
tags: [WordPress, PHP, MariaDB, OpenPanel]
hide_table_of_contents: false
---

Nine WordPress sites used **2.0 GB** of a server's RAM when they were in one OpenPanel account, and **2.9 GB** when they were split between three. The number of sites hardly matters, the number of accounts does.

We measured this on a clean OpenPanel 2.0.40 server to replace the old figures in our [resource calculator](/calculator/), which were far too low for accounts with a website.

<!-- truncate -->

## The results

Debian 13, 12 cores, 12 GB RAM. Every account runs its own Apache, MariaDB and PHP, and the WordPress sites are new, without extra plugins or a page cache. These are the numbers without traffic:

| Setup | RAM per account | RAM of the whole server |
|---|---|---|
| No accounts | - | 1.11 GB |
| 1 account, 1 site | 422 MB | 1.81 GB |
| 1 account, 3 sites | 449 MB | 1.94 GB |
| 1 account, 9 sites | 548 MB | 2.04 GB |
| 3 accounts, 3 sites each | 439 MB | 2.87 GB |

While a user is in OpenPanel, their account needs about 60 MB more for the process that reads and writes its files. It stops after 10 minutes, so it isn't in the first column. The server's RAM was measured before that and includes it.

The CPU was idle in all of them, at most 0.04 of a core for the whole server.

## You pay for the account, not for the site

Each account has its own containers, so one customer can't reach or slow down another. The price is memory, on 2.0.40 about **405 MB per account**, and 280-310 MB of that is its MariaDB server.

A second site in the same account uses the MariaDB, Apache and PHP that already run. It adds about **15 MB of RAM** and 145 MB of disk.

- **Your own sites** can share one account, and you save 0.2 to 0.4 GB for every account you don't create.
- **Customers' sites** belong in separate accounts. That isolation is what the memory buys.

Apache or Nginx doesn't matter here: an account with 3 sites used 439 MB with Apache and 429 MB with Nginx. MySQL instead of MariaDB added about 25 MB.

### OpenPanel 2.0.41 needs about 185 MB less per account

Most of MariaDB's memory was wasted: with the kernel's transparent huge pages on `always`, the default on Debian, it gets RAM in blocks of 2 MB and uses only a small part of each. OpenPanel 2.0.41 sets them to `madvise`:

| Account with 3 sites | 2.0.40 | 2.0.41 |
|---|---|---|
| MariaDB | 429 MB | **243 MB** |
| MySQL | 458 MB | 444 MB |

That makes it about **220 MB per account** with MariaDB. The other tables in this post are from 2.0.40.

## One PHP version or three

Each PHP version an account uses is one more container:

| Setup | 1 PHP version | 3 PHP versions | Difference |
|---|---|---|---|
| 3 accounts, 3 sites each | 2.87 GB | 3.10 GB | +0.23 GB |
| 1 account, 9 sites | 2.04 GB | 2.21 GB | +0.17 GB |

That's about 45 MB per extra version in an account. Use the version a site needs, the memory isn't a reason to avoid it.

## With traffic

We then requested 9 uncached home pages per second, spread over the 9 sites:

| Setup | CPU used by the sites | Median response |
|---|---|---|
| 3 accounts, 3 sites each | 0.81 cores | 94 ms |
| 1 account, 9 sites, 3 PHP versions | 0.92 cores | 132 ms |
| 1 account, 9 sites, 1 PHP version | 1.04 cores | **3819 ms** |
| The same, OPcache raised to 256 MB | 0.89 cores | 101 ms |

A WordPress page that isn't cached takes about 0.1 seconds of one CPU core. Nine pages per second is about 780,000 a day, so most servers run out of memory long before CPU.

### Many sites on one PHP version: raise OPcache

The slow row has a simple cause. PHP keeps compiled code in OPcache, which was 128 MB by default in 2.0.40, and each WordPress site takes about 24 MB of it. Around the sixth site it's full, and PHP compiles part of the code again on every request. In our test that was enough to reach the PHP container's limit of one core.

Accounts created on OpenPanel 2.0.41 or newer get 256 MB. In an older account with more than 5 WordPress sites on one PHP version, open **PHP > PHP.INI Editor**, select the version and set:

```ini
opcache.memory_consumption=256
```

Plugins add their own code, so sites with many of them fill it sooner.

## How big a server do you need?

On 2.0.41 with MariaDB, count about **1.5 GB for the system and 0.25 GB for each account**, plus 15 MB for each additional site. On 2.0.40 it was 0.5 GB for each account:

| Server RAM | Accounts with a website, 2.0.40 | 2.0.41 |
|---|---|---|
| 4 GB | up to 5 | up to 10 |
| 8 GB | up to 13 | up to 25 |
| 16 GB | up to 30 | up to 55 |

These are small sites with little traffic. WooCommerce, large databases and email need more. We tested up to 3 accounts, the larger numbers are calculated from that.

The [resource calculator](/calculator/) does this for your number of accounts, sites, PHP versions and page views, and the [benchmark page](/calculator/benchmark/) has the method and all results.
