# Benchmark Methodology & Raw Results

The numbers behind the [Resource Calculator](/calculator/) come from a clean OpenPanel 2.0.40 install, measured on December 23, 2026, and from the same server with the [memory setting of 2.0.41](#less-memory-from-2041). This page has the setup, the results and what they don't cover.

## Test environment

- KVM virtual machine: 12 cores (Intel Cascade Lake), 12 GB RAM, 200 GB disk
- Debian 13, OpenPanel 2.0.40 Community, installed with the default options
- Accounts on the default services: Apache, MariaDB 13.1 and PHP 8.5 (PHP-FPM `ondemand`), and one account each with Nginx and with MySQL 26.10. Plan limits of 4 cores and 6 GB RAM
- WordPress installed through OpenPanel, without extra plugins or a page cache

## How the test was run

1. Measured the server without accounts, then with one empty account.
2. Added 1 WordPress site to it, then 2 more.
3. Added two accounts with 3 sites each, 9 sites in total.
4. Gave every account three PHP versions (8.5, 8.4 and 8.3), one per site.
5. Deleted two accounts and put all 9 sites in the remaining one, first with one PHP version, then with three.

6. Added an account with Nginx and MariaDB, and one with Apache and MySQL, 3 sites each.

Each step was measured twice: **under load**, with uncached home pages requested over HTTPS at a fixed rate, and **idle**, after the PHP workers had exited.

- **CPU** is an average over 35-40 seconds, for the server from `/proc/stat` and for each account from its cgroup.
- **RAM of an account** is the PSS of all its processes, so memory shared between containers isn't counted twice, plus the kernel memory of its cgroup. The disk cache is not included. OpenPanel's file agent is listed on its own: it runs only while the user is in OpenPanel, and stops 10 minutes later.
- **RAM of the server** is `used` in `free -m`, with 1 GB written for 1000 MB. It was taken shortly after the sites were installed, so it includes the file agents.

## RAM and CPU at idle

| Setup | RAM per account | RAM of the server | CPU of the server |
|---|---|---|---|
| No accounts | - | 1.11 GB | 0.01 cores |
| 1 account, no website | 10 MB | 1.22 GB | 0.01 cores |
| 1 account × 1 site | 422 MB | 1.81 GB | 0.01 cores |
| 1 account × 3 sites | 449 MB | 1.94 GB | 0.02 cores |
| 3 accounts × 3 sites, 1 PHP version | 439 MB | 2.87 GB | 0.02 cores |
| 3 accounts × 3 sites, 3 PHP versions each | 526 MB | 3.10 GB | 0.03 cores |
| 1 account × 9 sites, 1 PHP version | 548 MB | 2.04 GB | 0.02 cores |
| 1 account × 9 sites, 3 PHP versions | 635 MB | 2.21 GB | 0.04 cores |

OpenPanel starts its own container with the first account, and DNS with the first domain, so part of the server's growth in the first rows is the system.

## Nginx or Apache, MySQL or MariaDB

One account per row with 3 sites. All rows were measured with three accounts on the server.

| Services | RAM at idle | Database | Web server |
|---|---|---|---|
| Apache + MariaDB | 439 MB | 283 MB | 11 MB |
| Nginx + MariaDB | 429 MB | 282 MB | 13 MB |
| Apache + MySQL | 458 MB | 288 MB | 11 MB |

The web server makes no difference for memory, and MySQL needs about 25 MB more than MariaDB. CPU per page was the same in all three, WordPress spends it in PHP.

## Less memory from 2.0.41

The other tables on this page are from 2.0.40, on a server with the kernel's transparent huge pages on `always`, the default on Debian. The kernel then gives a database 2 MB at a time, even when it needs a few KB. The installer and the update of 2.0.41 set them to `madvise`. The same accounts, idle, after their databases restarted:

| Account | 2.0.40 (`always`) | 2.0.41 (`madvise`) | Database in 2.0.41 |
|---|---|---|---|
| Nginx + MariaDB, 3 sites | 429 MB | **243 MB** | 116 MB |
| Apache + MariaDB, 9 sites | 548 MB | **306 MB** | 131 MB |
| Apache + MySQL, 3 sites | 458 MB | 444 MB | 306 MB |

MySQL really uses its memory, so it saves little and now needs up to 180-200 MB more than MariaDB. MySQL used 246 MB right after it started and 306 MB after a while under load.

The speed stayed the same: 9 uncached pages per second on 3 sites had a median of 97 ms before and 99-101 ms after, with 0.82 and 0.85 cores.

With the three accounts from this table, 15 sites in total, the whole server used 2.41 GB.

## What uses the memory of an account

One account with 3 sites, idle, on 2.0.40:

| Process | RAM |
|---|---|
| MariaDB | 283 MB |
| Network of the account: `pasta`, `rootlessport` and `aardvark-dns` | 45 MB |
| PHP-FPM, without workers | 38 MB |
| Apache | 11 MB |
| `conmon` and `fuse-overlayfs` of the containers | 10 MB |
| systemd | 6 MB |
| Kernel memory | 55 MB |
| **Total** | **449 MB** |
| OpenPanel's file agent, only while the user is in OpenPanel | 59 MB |

43 MB of the file agent is the `podman unshare` process that starts it in the account's user namespace. It shares its code with the other accounts, so with three accounts it was 26 MB in each.

## What uses the memory of the system

With 9 sites on the server: Caddy 142 MB (58 MB without domains), the panel's MariaDB 140 MB, the OpenCLI services 92 MB, BIND 81 MB, OpenPanel 61 MB, OpenAdmin 61 MB, phpMyAdmin 47 MB, the firewall 31 MB and Redis 27 MB. The rest of `used` is the operating system and the kernel.

## Under load

| Setup | Pages per second | CPU of the accounts | RAM per account | Median response | 95th percentile |
|---|---|---|---|---|---|
| 1 account × 1 site | 3 | 0.28 cores | 462 MB | 96 ms | 178 ms |
| 1 account × 3 sites | 9 | 0.81 cores | 541 MB | 90 ms | 158 ms |
| 1 account × 3 sites, Nginx | 9 | 0.83 cores | 516 MB | 94 ms | 161 ms |
| 1 account × 3 sites, MySQL | 9 | 0.83 cores | 542 MB | 93 ms | 162 ms |
| 3 accounts × 3 sites, 1 PHP version | 9 | 0.81 cores | 523 MB | 94 ms | 176 ms |
| 3 accounts × 3 sites, 3 PHP versions each | 9 | 0.84 cores | 626 MB | 103 ms | 180 ms |
| 1 account × 9 sites, 3 PHP versions | 9 | 0.92 cores | 1175 MB | 132 ms | 428 ms |
| 1 account × 9 sites, 1 PHP version | 9 | 1.04 cores | 1059 MB | **3819 ms** | 9801 ms |
| The same with a 256 MB OPcache | 9 | 0.89 cores | 767 MB | 101 ms | 173 ms |

An uncached WordPress page takes about **0.1 seconds of one core**. All requests in every row were answered with a 200.

The slow row is one PHP container doing the work of 9 sites. PHP keeps compiled code in OPcache, 128 MB by default in 2.0.40, and each WordPress site needs about 24 MB. With 9 sites it was full, part of the code was compiled again on each request, and the container reached its limit of 1 core. With `opcache.memory_consumption=256` the 9 sites used 208 MB and the delay was gone. That is the default for new accounts from 2.0.41.

## With Varnish

The account with Nginx, MariaDB and 3 sites, first without and then with [Varnish](/docs/panel/caching/varnish/) on all three, with the default limits of its containers and the memory setting of 2.0.41. The same home pages were requested, so with Varnish they came from its cache.

| Setup | Requested per second | Delivered per second | CPU of the account | CPU of Caddy | Median response |
|---|---|---|---|---|---|
| Without Varnish | 9 | 9 | 0.89 cores | 0.06 cores | 108 ms |
| Without Varnish | 20 | **8** | 1.09 cores | 0.05 cores | 1828 ms |
| With Varnish | 9 | 9 | 0.02 cores | 0.05 cores | 6 ms |
| With Varnish | 100 | 100 | 0.15 cores | 0.38 cores | 4 ms |
| With Varnish | 400 | 400 | 0.51 cores | 0.87 cores | 5 ms |
| With Varnish | 1500 | **523** | 0.74 cores | 0.96 cores | 25 ms |

- **CPU:** a cached page takes 0.0035-0.0053 seconds of one core together with Caddy, about 20 times less than one WordPress has to build.
- **RAM:** Varnish added about 25 MB to the account when it started and about 60 MB with 540 different pages in the cache. A page takes about 16 KB. The cache can grow until the container's limit, 512 MB by default.
- Only pages for visitors who aren't logged in come from the cache. Carts, checkout and the WordPress admin always go to PHP. The calculator counts 80% of the page views as cached, that share is an assumption.

## Disk

- **Server after the install:** 14.3 GB without the swap file. About 12 GB are images, because the installer downloads all service images on servers with more than 20 GB free.
- **Account:** about 180 MB, most of it the initial MariaDB files.
- **WordPress site:** about 145 MB, before uploads.

### Shared images

Downloaded once and used by all accounts.

| Service | Image | Size |
|---|---|---|
| Database | `mariadb:latest` | 382 MB |
| Database | `mysql:latest` | 754 MB |
| Web server | `nginx:stable-alpine` | 70 MB |
| Web server | `httpd:alpine` (Apache) | 70 MB |
| Web server | `openresty:alpine` | 163 MB |
| Web server | `litespeedtech/openlitespeed` | 825 MB |
| Caching | `memcached:1.6.46-alpine` | 14 MB |
| Caching | `valkey:9.2-alpine` | 53 MB |
| Caching | `redis:8.6.9-alpine` | 105 MB |
| PHP (each version) | `openpanel/php-fpm` | 194-264 MB |
| Cron | `mcuadros/ofelia` | 27 MB |
| Varnish | `varnish:stable` | 355 MB |

### System images

| Service | Image | Size |
|---|---|---|
| OpenPanel UI | `openpanel/openpanel` | 290 MB |
| phpMyAdmin | `phpmyadmin` | 589 MB |
| Database of the panel | `mariadb:11.4` | 333 MB |
| Caddy | `openpanel/caddy-coraza` | 131 MB |
| DNS | `ubuntu/bind9` | 99 MB |

OpenAdmin (35 MB) and OpenCLI (15 MB) are binaries on the host.

## What the calculator does with this

```
RAM  = 1.4 GB system + accounts × (220 MB + 180 MB with MySQL + sites × 15 MB + extra PHP versions × 45 MB)
CPU  = system + accounts × 0.01 cores + page views in the busiest hour × 0.1 s ÷ 3600
Disk = system + selected images + accounts × (180 MB + sites × 145 MB)
```

With Varnish, each account gets 60 MB more, and 80% of the page views take 0.005 seconds instead of 0.1. The calculator offers it for accounts with more than 5 websites, from 100,000 page views a day.

These are the numbers for 2.0.41. The formula gives 2.47 GB for the server with 15 sites, which used 2.41 GB. On a server that still has transparent huge pages on `always`, count 405 MB per account and 25 MB more with MySQL. Count 60 MB more for each user who is in OpenPanel at the same time. The calculator adds some room for Caddy, which grows with the number of domains.

## What wasn't tested

- OpenLiteSpeed, OpenResty, Redis, Memcached, email, FTP and malware scanning. Their RAM and CPU in the calculator are estimates.
- Large databases, WooCommerce and heavy plugins. The sites here were new, with almost no content.
- More than 3 accounts. Larger numbers in the calculator are calculated from these results.

## Why the numbers changed

Until December 2026 this page said an idle account needs ~15 MB of RAM and 0.25 cores. The 15 MB was an account without a website, whose containers hadn't started. The 0.25 cores came from an overloaded server with 20 accounts on 8 cores and didn't repeat on 2.0.40, where an idle account used less than 0.01 cores.
