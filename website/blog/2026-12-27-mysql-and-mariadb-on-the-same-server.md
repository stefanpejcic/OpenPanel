---
title: "Can You Run MySQL and MariaDB on the Same Server? Yes, Here's How"
description: "MySQL and MariaDB can run on the same server when each has its own data folder, port and socket. How to do it with containers, what happens with apt, how much RAM both need, and how to move a database between them."
slug: mysql-and-mariadb-on-the-same-server
authors: stefanpejcic
tags: [MySQL, MariaDB, Containers, OpenPanel, Tutorial]
---

**Yes, you can run MySQL and MariaDB on the same server.** Each one needs its own data folder, port and socket, and the simplest way to get that is to run each in its own container. What you can't do is install both from the packages of your Linux distribution: the packages conflict.

This guide shows both ways to do it, with commands we ran on Ubuntu 26.04 with MySQL 8.4 and MariaDB 11.4.

<!-- truncate -->

## Why apt won't install both

MariaDB started as a fork of MySQL, and its packages still use the same names for many files, the same data folder (`/var/lib/mysql`), the same socket and the same port, `3306`. The packages are marked as conflicting, so `apt` refuses:

```bash
# apt-get install mysql-server mariadb-server
 mysql-server : Conflicts: mariadb-server but 1:11.8.6-5ubuntu0.1 is to be installed
                Conflicts: virtual-mysql-server
E: Unable to satisfy dependencies. Reached two conflicting assignments
```

Don't force it. If one of them is already installed, keep it and run the other in a container.

## Option 1: a database server for every account

If you host websites for more than one project or client, you usually don't need both servers for one website. You need one site on MySQL and another on MariaDB.

In [OpenPanel](/) every account has its own database server in its own container, so accounts on the same machine can use different ones. The administrator picks it when creating the account, in **OpenAdmin > Accounts > Users > New user**, under **Advanced**, or sets the default for all new accounts in [**Settings > User defaults**](/docs/admin/settings/defaults/).

Users can change it later in **MySQL > Server type**, if their plan includes the feature. They can choose MySQL, MariaDB or Percona:

![Database Server page with cards for MySQL, MariaDB and Percona, the current one marked, and a notice to remove existing databases before switching](/img/openpanel-screenshots/containers/mysql-page.png#gh-light-mode-only)
![Database Server page with cards for MySQL, MariaDB and Percona, the current one marked, and a notice to remove existing databases before switching](/img/openpanel-screenshots/containers/mysql-page_dark.png#gh-dark-mode-only)

:::danger
Switching the database server deletes the databases of that account. Export them first and import them after the switch.
:::

Nobody has to pick ports. Every server listens inside its own account, and websites connect to `localhost` from PHP, or to `mysql` or `mariadb` from other applications.

One account runs one of the two at a time. If you need both, use two accounts.

## Option 2: both in containers with Compose

On a server without a panel, use Docker or Podman. Save this as `compose.yml` and change the passwords:

```yaml
services:
  mysql:
    image: docker.io/library/mysql:8.4
    container_name: mysql
    environment:
      MYSQL_ROOT_PASSWORD: change-me-1
    ports:
      - "127.0.0.1:3306:3306"
    volumes:
      - mysql_data:/var/lib/mysql
    restart: unless-stopped
    mem_limit: 1g

  mariadb:
    image: docker.io/library/mariadb:11.4
    container_name: mariadb
    environment:
      MARIADB_ROOT_PASSWORD: change-me-2
    ports:
      - "127.0.0.1:3307:3306"
    volumes:
      - mariadb_data:/var/lib/mysql
    restart: unless-stopped
    mem_limit: 1g

volumes:
  mysql_data:
  mariadb_data:
```

Three things keep them apart:

- **Port:** both listen on 3306 inside their container, but MariaDB is on **3307** on the server.
- **Data:** each has its own volume. Never point both at the same folder, it damages the data.
- **Address:** `127.0.0.1` keeps the ports closed to the internet. Without it, anyone can try to log in.

If a database server from `apt` already uses 3306, change the first port of the MySQL container to a free one too.

Start both and check the versions:

```bash
docker compose up -d
docker exec mysql mysql -uroot -pchange-me-1 -e 'select version()'
docker exec mariadb mariadb -uroot -pchange-me-2 -e 'select version()'
```

```
8.4.13
11.4.14-MariaDB-ubu2404
```

## How to connect to the right one

From the server itself, always give the address and the port:

```bash
mysql -h 127.0.0.1 -P 3306 -uroot -p    # MySQL
mysql -h 127.0.0.1 -P 3307 -uroot -p    # MariaDB
```

:::tip
Don't use `-h localhost` here. The client then ignores the port and uses the local socket, so you can end up on a different server than you think.
:::

In WordPress, the port goes into the host in `wp-config.php`:

```php
define( 'DB_HOST', '127.0.0.1:3307' );
```

An application in the same Compose project connects to `mysql` or `mariadb` as the host, and to port 3306 for both.

## How much RAM do both need?

We started both with the file above and checked them without any databases:

| Server | RAM when idle |
|---|---|
| MySQL 8.4 | 445 MB |
| MariaDB 11.4 | 88 MB |

MySQL needs about five times more before it does any work, partly because its Performance Schema is on by default. Our [measurements with WordPress sites](/blog/how-much-ram-wordpress-sites-openpanel) showed the same direction: an account on MySQL used about 200 MB more than the same account on MariaDB.

## Moving a database from MySQL to MariaDB

Dump it from one server and import it into the other:

```bash
docker exec mysql mysqldump -uroot -pchange-me-1 --no-tablespaces shop > shop.sql
docker exec mariadb mariadb -uroot -pchange-me-2 -e 'create database shop'
docker exec -i mariadb mariadb -uroot -pchange-me-2 shop < shop.sql
```

Two differences to know about:

- **Collation.** MySQL 8 uses `utf8mb4_0900_ai_ci` by default. MariaDB 11.4 accepted it in our test. Older versions stop with `Unknown collation`, and then you replace it in the dump: `sed -i 's/utf8mb4_0900_ai_ci/utf8mb4_unicode_ci/g' shop.sql`.
- **JSON.** MariaDB stores JSON columns as `longtext` with a check that the value is valid. Our test table came over with its data, but queries that use MySQL's JSON operators, like `->`, have to be rewritten.

Never copy the data folder from one server to the other. The formats aren't compatible.

## FAQ

### Can I install MySQL and MariaDB on the same server without containers?

Yes, but not from the distribution's packages. You can unpack the binary archive of one of them into its own folder, with its own configuration, port, socket and service file. You then update it by hand, which is why containers are the better choice.

### Can both use port 3306?

Not on the same IP address. Give one of them another port, like 3307, or keep them in separate container networks and don't publish the ports at all.

### Can I run two versions of MySQL on one server?

Yes, the same way: two containers with different image tags, ports and volumes.

### Can WordPress use MySQL and MariaDB at the same time?

One WordPress site uses one database server. Different sites on the same machine can use different ones.

## Summary

MySQL and MariaDB work next to each other as long as they don't share a data folder, port or socket. For one server that you manage by hand, use two containers with different ports. If you host several sites or clients, [OpenPanel](/) gives each account its own MySQL, MariaDB or Percona server, so there are no ports to track and one busy database doesn't slow down the others.
