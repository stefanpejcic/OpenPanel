---
title: "How Much RAM Do 9 WordPress Sites Need? One Account vs Three, One PHP Version vs Three"
description: "We measured OpenPanel with WordPress sites in one and in several accounts. An account with its own web server, PHP and database needs about 220 MB of RAM, and each site in it about 15 MB. How accounts, PHP versions, OPcache and Varnish change the server you need."
slug: how-much-ram-wordpress-sites-openpanel
authors: stefanpejcic
tags: [WordPress, PHP, MariaDB, OpenPanel, existing]
hide_table_of_contents: false
---

Nine WordPress sites used **306 MB** of RAM in one OpenPanel account. Split between three accounts, they need about **730 MB**. The number of sites hardly matters, the number of accounts does.

We measured this on a clean OpenPanel server to replace the old figures in our [resource calculator](/calculator/), which were far too low for accounts with a website.

<!-- truncate -->

## The results

Debian 13, 12 cores, 12 GB RAM. Every account runs its own web server, MariaDB and PHP, and the WordPress sites are new, without extra plugins or a page cache. These are the numbers without traffic:

| Setup | RAM of the account | MariaDB in it |
|---|---|---|
| 1 account, 3 sites | 243 MB | 116 MB |
| 1 account, 9 sites | 306 MB | 131 MB |

![RAM of 9 WordPress sites: 306 MB in one account, about 730 MB in three accounts with 3 sites each, split into MariaDB and the rest](/img/blog/wordpress-ram-one-account-vs-three.png#gh-light-mode-only)
![RAM of 9 WordPress sites: 306 MB in one account, about 730 MB in three accounts with 3 sites each, split into MariaDB and the rest](/img/blog/wordpress-ram-one-account-vs-three_dark.png#gh-dark-mode-only)

While a user is in OpenPanel, their account needs about 60 MB more for the process that reads and writes its files. It stops after 10 minutes, so it isn't in the table.

The CPU was idle, at most 0.04 of a core for the whole server.

## You pay for the account, not for the site

Each account has its own containers, so one customer can't reach or slow down another. The price is memory: an account with its own web server, PHP and MariaDB database needs about **220 MB**, and about half of that is MariaDB.

A second site in the same account uses the MariaDB, Apache and PHP that already run. It adds about **15 MB of RAM** and 145 MB of disk.

- **Your own sites** can share one account, and you save about 0.2 GB for every account you don't create.
- **Customers' sites** belong in separate accounts. That isolation is what the memory buys.

Apache or Nginx doesn't matter here, the difference was 10 MB. MySQL does: an account with 3 sites used 444 MB with it, about 200 MB more than with MariaDB.

## One PHP version or three

Each PHP version an account uses is one more container, and it adds about **45 MB**. An account with three versions needs about 90 MB more than with one. Use the version a site needs, the memory isn't a reason to avoid it.

## With traffic

We then requested 9 uncached home pages per second, spread over the 9 sites:

| Setup | CPU used by the sites | Median response |
|---|---|---|
| 3 accounts, 3 sites each | 0.81 cores | 94 ms |
| 1 account, 9 sites, 3 PHP versions | 0.92 cores | 132 ms |
| 1 account, 9 sites, 1 PHP version, OPcache 128 MB | 1.04 cores | **3819 ms** |
| The same, OPcache 256 MB | 0.89 cores | 101 ms |

![Median response time of 9 WordPress sites: 94 ms in 3 accounts, 132 ms in one account with 3 PHP versions, 3819 ms with one PHP version and 128 MB of OPcache, 101 ms with 256 MB](/img/blog/wordpress-opcache-response-time.png#gh-light-mode-only)
![Median response time of 9 WordPress sites: 94 ms in 3 accounts, 132 ms in one account with 3 PHP versions, 3819 ms with one PHP version and 128 MB of OPcache, 101 ms with 256 MB](/img/blog/wordpress-opcache-response-time_dark.png#gh-dark-mode-only)

A WordPress page that isn't cached takes about 0.1 seconds of one CPU core. Nine pages per second is about 780,000 a day, so most servers run out of memory long before CPU.

### Many sites on one PHP version: raise OPcache

For more than 5 WordPress sites on one PHP version, open **PHP > PHP.INI Editor**, select the version and set:

```ini
opcache.memory_consumption=256
```

Sites with many plugins may need it sooner.

### Busy sites: turn on Varnish

[Varnish](/docs/panel/caching/varnish/) keeps ready pages in memory, so WordPress doesn't build them again for every visitor. We measured one account with 3 sites, Nginx and MariaDB:

| | Without Varnish | With Varnish |
|---|---|---|
| Most pages per second | 8 | **523** |
| CPU of the account at 9 pages per second | 0.89 cores | 0.02 cores |
| Median response at 9 pages per second | 108 ms | 6 ms |

![Most pages per second from one account: 8 without Varnish, 523 with Varnish](/img/blog/wordpress-varnish-pages-per-second.png#gh-light-mode-only)
![Most pages per second from one account: 8 without Varnish, 523 with Varnish](/img/blog/wordpress-varnish-pages-per-second_dark.png#gh-dark-mode-only)

It added about 25 MB of RAM to the account, and about 60 MB with 540 pages in the cache. In this test every page came from the cache. On a real site, carts, checkout and pages for logged-in users still go to PHP.

## How big a server do you need?

With MariaDB, count about **1.5 GB for the system and 0.25 GB for each account**, plus 15 MB for each additional site:

| Server RAM | Accounts with a website |
|---|---|
| 4 GB | up to 10 |
| 8 GB | up to 25 |
| 16 GB | up to 55 |

### 10 users and 100 users

We put the measured numbers in the [resource calculator](/calculator/). Each user has their own account with Nginx, MariaDB and one PHP version, and 1,000 page views a day:

| | WordPress sites | RAM | CPU | Disk | |
|---|---|---|---|---|---|
| **10 users**, 1 site each | 10 | 4 GB | 2 cores | 10 GB | [Calculate](/calculator/?users=10&sites=1&views=10000&dns=1) |
| **10 users**, 3 sites each | 30 | 4.5 GB | 2 cores | 10 GB | [Calculate](/calculator/?users=10&sites=3&views=10000&dns=1) |
| **100 users**, 1 site each | 100 | 25 GB | 3 cores | 40 GB | [Calculate](/calculator/?users=100&sites=1&views=100000&dns=1) |
| **100 users**, 3 sites each | 300 | 27.5 GB | 3 cores | 65 GB | [Calculate](/calculator/?users=100&sites=3&views=100000&dns=1) |

Ten times more users need about six times more RAM, because the system itself takes the same 1.5 GB. Three times more sites add only about 10%. The disk is for new sites, before uploads, databases and backups.

If one server is no longer enough, you can [manage several from one OpenAdmin](/blog/multi-server-openpanel).

What you choose for each account matters more with 100 users than with 10:

![RAM of the server for 10 and 100 users with 3 WordPress sites each: 4.5 and 27.5 GB with MariaDB, 5.5 and 28.5 GB with email, 5.5 and 36.5 GB with 3 PHP versions, 6 and 45.5 GB with MySQL](/img/blog/wordpress-ram-10-and-100-users.png#gh-light-mode-only)
![RAM of the server for 10 and 100 users with 3 WordPress sites each: 4.5 and 27.5 GB with MariaDB, 5.5 and 28.5 GB with email, 5.5 and 36.5 GB with 3 PHP versions, 6 and 45.5 GB with MySQL](/img/blog/wordpress-ram-10-and-100-users_dark.png#gh-dark-mode-only)

- **10 users:** a server with 8 GB of RAM is enough for all of these, with room for busier sites. Take 2 cores, or 4 with email.
- **100 users:** take 32 GB and 4 cores with MariaDB. With MySQL or several PHP versions in every account, take 48 or 64 GB.

These are small sites with little traffic. WooCommerce, large databases and email need more. The server sizes are calculated from the RAM, CPU and disk we measured for real accounts and sites.

The [resource calculator](/calculator/) does this for your number of accounts, sites, PHP versions and page views, and the [benchmark page](/calculator/benchmark/) has the method and all results.
