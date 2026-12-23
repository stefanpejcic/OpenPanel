# Benchmark Methodology & Raw Results

The numbers behind the [Resource Calculator](/calculator/) come from a clean OpenPanel 2.0.40 install, measured on December 23, 2026. This page has the setup, the results and what they don't cover.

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
- **RAM of an account** is the PSS of all its processes, so memory shared between containers isn't counted twice, plus the kernel memory of its cgroup. The disk cache is not included.
- **RAM of the server** is `used` in `free -m`, with 1 GB written for 1000 MB.

## RAM and CPU at idle

| Setup | RAM per account | RAM of the server | CPU of the server |
|---|---|---|---|
| No accounts | - | 1.11 GB | 0.01 cores |
| 1 account, no website | 10 MB | 1.22 GB | 0.01 cores |
| 1 account × 1 site | 480 MB | 1.81 GB | 0.01 cores |
| 1 account × 3 sites | 508 MB | 1.94 GB | 0.02 cores |
| 3 accounts × 3 sites, 1 PHP version | 476 MB | 2.87 GB | 0.02 cores |
| 3 accounts × 3 sites, 3 PHP versions each | 567 MB | 3.10 GB | 0.03 cores |
| 1 account × 9 sites, 1 PHP version | 614 MB | 2.04 GB | 0.02 cores |
| 1 account × 9 sites, 3 PHP versions | 698 MB | 2.21 GB | 0.04 cores |

OpenPanel starts its own container with the first account, and DNS with the first domain, so part of the server's growth in the first rows is the system.

## Nginx or Apache, MySQL or MariaDB

One account per row with 3 sites. All rows were measured with three accounts on the server.

| Services | RAM at idle | Database | Web server |
|---|---|---|---|
| Apache + MariaDB | 476 MB | 283 MB | 11 MB |
| Nginx + MariaDB | 477 MB | 282 MB | 13 MB |
| Apache + MySQL | 503 MB | 288 MB | 11 MB |

The web server makes no difference for memory, and MySQL needs about 25 MB more than MariaDB. CPU per page was the same in all three, WordPress spends it in PHP.

## What uses the memory of an account

One account with 3 sites, idle:

| Process | RAM |
|---|---|
| MariaDB | 283 MB |
| Podman and its networking | 91 MB |
| PHP-FPM, without workers | 38 MB |
| OpenPanel's file agent | 16 MB |
| Apache | 11 MB |
| systemd and the rest | 15 MB |
| Kernel memory | 55 MB |

## What uses the memory of the system

With 9 sites on the server: Caddy 142 MB (58 MB without domains), the panel's MariaDB 140 MB, the OpenCLI services 92 MB, BIND 81 MB, OpenPanel 61 MB, OpenAdmin 61 MB, phpMyAdmin 47 MB, the firewall 31 MB and Redis 27 MB. The rest of `used` is the operating system and the kernel.

## Under load

| Setup | Pages per second | CPU of the accounts | RAM per account | Median response | 95th percentile |
|---|---|---|---|---|---|
| 1 account × 1 site | 3 | 0.28 cores | 522 MB | 96 ms | 178 ms |
| 1 account × 3 sites | 9 | 0.81 cores | 600 MB | 90 ms | 158 ms |
| 1 account × 3 sites, Nginx | 9 | 0.83 cores | 564 MB | 94 ms | 161 ms |
| 1 account × 3 sites, MySQL | 9 | 0.83 cores | 587 MB | 93 ms | 162 ms |
| 3 accounts × 3 sites, 1 PHP version | 9 | 0.81 cores | 560 MB | 94 ms | 176 ms |
| 3 accounts × 3 sites, 3 PHP versions each | 9 | 0.84 cores | 665 MB | 103 ms | 180 ms |
| 1 account × 9 sites, 3 PHP versions | 9 | 0.92 cores | 1239 MB | 132 ms | 428 ms |
| 1 account × 9 sites, 1 PHP version | 9 | 1.04 cores | 1122 MB | **3819 ms** | 9801 ms |
| The same with a 256 MB OPcache | 9 | 0.89 cores | 833 MB | 101 ms | 173 ms |

An uncached WordPress page takes about **0.1 seconds of one core**. All requests in every row were answered with a 200.

The slow row is one PHP container doing the work of 9 sites. PHP keeps compiled code in OPcache, 128 MB by default in 2.0.40, and each WordPress site needs about 24 MB. With 9 sites it was full, part of the code was compiled again on each request, and the container reached its limit of 1 core. With `opcache.memory_consumption=256` the 9 sites used 208 MB and the delay was gone. That is the default for new accounts from 2.0.41.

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
RAM  = 1.4 GB system + accounts × (465 MB + 25 MB with MySQL + sites × 15 MB + extra PHP versions × 45 MB)
CPU  = system + accounts × 0.01 cores + page views in the busiest hour × 0.1 s ÷ 3600
Disk = system + selected images + accounts × (180 MB + sites × 145 MB)
```

For the setups above the RAM formula is within 6% of what the server used. The calculator adds some room for Caddy, which grows with the number of domains.

## What wasn't tested

- OpenLiteSpeed, OpenResty, Redis, Memcached, email, FTP and malware scanning. Their RAM and CPU in the calculator are estimates.
- Large databases, WooCommerce and heavy plugins. The sites here were new, with almost no content.
- More than 3 accounts. Larger numbers in the calculator are calculated from these results.

## Why the numbers changed

Until December 2026 this page said an idle account needs ~15 MB of RAM and 0.25 cores. The 15 MB was an account without a website, whose containers hadn't started. The 0.25 cores came from an overloaded server with 20 accounts on 8 cores and didn't repeat on 2.0.40, where an idle account used less than 0.01 cores.
