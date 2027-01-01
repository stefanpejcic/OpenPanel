---
sidebar_label: "Services"
---

# Control Panel System Services and How to Restart Them

OpenPanel uses the following services:

## Caddy

[Caddy](https://caddyserver.com/) is utilized as a reverse proxy to manage traffic to and from user websites hosted in their containers. It also handles SSL certificate generation and renewals for both user domains and the main control panel domain.

Configuration Files:
- `/etc/openpanel/caddy/Caddyfile`: This is the main configuration file that includes all others.
- `/etc/openpanel/caddy/check.conf`: This file manages domain verification for SSL generation on the server.
- `/etc/openpanel/caddy/redirects.conf`: Contains redirections for `/openpanel`, `/openadmin`, and `/webmail` for all domains.
- `/etc/openpanel/caddy/domains/`: This directory holds a `.conf` file for each domain added to the server.
- `/etc/openpanel/caddy/templates/`: Contains configuration templates for new and suspended domains.
- `/etc/openpanel/caddy/suspended_domains/`: Stores user domains once they have been suspended.

You can view the default Caddy configuration [here](https://github.com/stefanpejcic/openpanel-configuration/tree/main/caddy).

Admins can set memory (RAM) and CPU limits for Caddy by modifying the `/root/.env` file:

```
CADDY_RAM="1g"
CADDY_CPUS="1.0"
```

OpenPanel uses a custom Caddy image, which includes [OWASP Coraza WAF](https://coraza.io/), a high-performance open-source Web Application Firewall. The source for this custom image can be found [here](https://github.com/stefanpejcic/OpenPanel/blob/main/caddy/Dockerfile).

If you prefer not to use Coraza WAF, you can switch to the official Caddy image by updating the `/root/.env` file:

To use the custom Caddy image with Coraza:

```
CADDY_IMAGE="openpanel/caddy-coraza"
```

To use the official Caddy image without Coraza:

```
CADDY_IMAGE="caddy:latest"
```

## Podman


[Podman](https://podman.io/) rootful is used to run all the shared services, defined in `/root/docker-compose.yml`. Default services can be viewed [here](https://github.com/stefanpejcic/openpanel-configuration/blob/main/docker/compose/docker-compose.yml).

Rootless Podman is used for each user account to isolate their containers. See [how OpenPanel isolates users](/docs/articles/containers/how-does-openpanel-isolate-users/).

## MySQL

[MySQL](https://www.mysql.com/) is used as a database to store all user related information:

- Users
- Plans
- Domains
- Websites

MySQL login information is stored in files: `/etc/openpanel/mysql/host_my.cnf` and `/etc/openpanel/mysql/container_my.cnf`. 

- `/etc/openpanel/mysql/host_my.cnf` is symlinked to `/etc/my.cnf` and is used for OpenAdmin service and OpenCLI commands.
- `/etc/openpanel/mysql/container_my.cnf` is mounted to `/etc/my.cnf` in OpenPanel container and is used by it. Its user `openpanel_ui` can read what the interface shows, but not password hashes or 2FA keys, and it can't change logins: `openpanel-broker` does that for the account that is logged in.

The service runs in the `openpanel_mysql` container (MariaDB image) and its data is stored inside the `mysql` volume.

Admins can set memory (RAM) and CPU limits for MySQL service by modifying the `/root/.env` file:

```
MYSQL_RAM="0.5g"
MYSQL_CPUS="1.0"
```

`MARIADB_VERSION` sets the MariaDB image tag, new installs use `11.4`. Servers installed before 2.0.32 have `image: mariadb:10-focal` in `/root/docker-compose.yml` instead. Back up the `mysql` volume before raising the version, the data directory is upgraded on the first start (`MARIADB_AUTO_UPGRADE`) and can't go back to an older version:
```
MARIADB_VERSION="11.4"
```

`MYSQL_ROOT_PASSWORD` stores the random mysql root password:
```
MYSQL_ROOT_PASSWORD=
```

## SQLite

SQLite database is used by the OpenAdmin panel in order to completely separate the Admin and end-user interface.
Database file: `/etc/openpanel/openadmin/users.db` contains all administrator accounts.

## Named

[Named (BIND9)](https://www.isc.org/bind/) container is used for DNS.

Administrators can set custom nameservers on *OpenAdmin > Settings > OpenPanel* to be used for OpenPanel websites.

[default `named.conf.options` configuration file](https://github.com/stefanpejcic/openpanel-configuration/blob/main/bind9/named.conf.options)

Recursive queries are answered only for the server itself and the private networks in the `trusted` list of `/etc/bind/named.conf.options`. To let another network use the server as its resolver, add it to that list and run `podman exec openpanel_dns rndc reload`.

Admins can set memory (RAM) and CPU limits for BIND9 service by modifying the `/root/.env` file:

```
BIND9_RAM="0.1g"
BIND9_CPUS="0.1"
```

BIND9 version can be set by changing the `latest` tag to any version from [hub.docker.com](https://hub.docker.com/r/ubuntu/bind9/tags):
```
BIND9_VERSION="latest"
```

Timezone for the BIND9 service can be changed by editing:

```
BIND_TIMEZONE="America/New_York"
```

## GoAccess

OpenPanel uses [GoAccess](https://goaccess.io/) to generate HTML reports from the Caddy access logs of each domain, when the `goaccess` module is enabled. Reports are generated by [`opencli domains-stats`](/docs/opencli/domains/#stats), which runs the `allinurl/goaccess` image in a short-lived container limited to 256 MB of RAM and half a CPU.
The [GeoLite2 City](https://dev.maxmind.com/geoip/geolite2-free-geolocation-data) database from `/etc/openpanel/goaccess/` is used to show the location of each IP address in reports. IP addresses listed in `/etc/openpanel/openpanel/core/users/<username>/domains/excluded_ips_for_goaccess` are left out of that user's reports. Users see the reports on [*Statistics > Visitor statistics*](/docs/panel/statistics/goaccess/).


## OpenPanel

[openpanel/openpanel](https://hub.docker.com/r/openpanel/openpanel) container image is used to provide access to the OpenPanel interface that allows users to manage their accounts.

Admins can set the OpenPanel version by changing the tag in the `/root/.env` file with any tag from [hub.docker.com](https://hub.docker.com/r/openpanel/openpanel/tags):
```
VERSION="2.0.35"
```

By default OpenPanel is accesible on port `2083` but this can also be configured by Admin by editing the `PORT` value:

```
PORT="2083"
```


OpenPanel is a Go application that uses [MySQL](#mysql) to store user data and runs in its own container with a built-in web server. This configuration ensures that OpenPanel remains functional even if the web server is down, thereby providing complete isolation between user websites and the admin panel.

The container runs as the `openpanel` system user (its uid and gid are `OPENPANEL_UID` and `OPENPANEL_GID` in `/root/.env`) with no Linux capabilities and without the root Podman socket. Three services on the host do the privileged work for it:

- `openpanel-broker` runs the opencli commands the interface uses, and refuses and logs everything else.
- `openpanel-fsagent@<user>` is one file agent per account. It runs as the account inside its rootless user namespace, and OpenPanel reaches the account's files, Podman socket and database sockets through it. It starts on demand through its socket and quits after 10 idle minutes. It is a small binary of its own, `/usr/local/opencli/opencli-fsagent`, that uses about 2 MB of memory. If that binary is missing or doesn't run, the agent runs from `opencli` itself and works the same, with more memory.
- `openpanel-fsagent-system` serves the folders outside homes that OpenPanel writes (Caddy domains, account settings, FTP users, DNS zones, mailboxes, Caddy logs). It runs as root but serves only those folders and runs no commands, Landlock keeps it from opening anything else.

The broker checks every login and signs a grant for that one account. It also changes passwords, email addresses, 2FA, passkeys and MCP tokens, and sends the password reset email. The broker and the file agents act for an account only with its grant, so one account can't reach another through OpenPanel. A grant ends early when the user logs out (after 10 minutes, so what they started can finish) or ends the session, and at once when the password changes or the account is suspended, renamed or deleted. This is on when `/etc/openpanel/openpanel/grant.enforce` exists, the installer and the update to 2.0.40 create it. Users log in again once after that update.

If a page in OpenPanel fails with a permission or connection error, check them:

```bash
systemctl status openpanel-broker openpanel-fsagent-system.socket
systemctl status openpanel-fsagent@USERNAME.socket
journalctl -u openpanel-broker | grep refused
```

and restart them with:

```bash
systemctl restart openpanel-broker
systemctl restart openpanel-fsagent-system.socket openpanel-fsagent@USERNAME.socket
```

OpenPanel operates in production mode by default, logging only [errors and access logs](/docs/admin/services/logs/). For developers needing more detailed logs for troubleshooting or development purposes, it is possible to switch to a more verbose logging mode by enabling dev_mode.




## OpenAdmin

`admin` service is used by the OpenAdmin interface.

By default, OpenAdmin is accessible on port `2087`, but this can be changed by the Admin by modifying the `port` value in the admin service configuration. However, due to limitations in billing systems like WHMCS, which do not support custom port settings, changing the port through the admin interface is not allowed. If the port is changed via the terminal, it may disrupt any third-party integrations that rely on the default port `2087`.

OpenAdmin is a Go application that utilizes [SQLite](https://www.sqlite.org/) for its database and runs as a separate systemd service. It operates independently from the OpenPanel and webserver.

## ClamAV

[ClamAV](https://www.clamav.net/) is an open-source antivirus engine for detecting trojans, viruses, malware & other malicious threats. OpenPanel uses ClamAV for the `malware_scanner` feature.

ClamAV runs only while files are scanned: a scan started from OpenPanel, the API or the terminal, or by the weekly cron, starts it. It stops 10 minutes after the last scan, which frees about 1 GB of memory. While real-time scanning uses ClamAV, it runs all the time. The number of minutes is `CLAMAV_IDLE_STOP` in `/root/.env`, see [`opencli clamav`](/docs/opencli/clamav/).


Admins can set memory (RAM) and CPU limits for ClamAV service by modifying the `/root/.env` file:

```
CLAMAV_RAM="2g"
CLAMAV_CPUS="2.0"
```
*Note:ClamAV requires at least 1GB of RAM and 1 CPU: https://docs.clamav.net/#recommended-system-requirements*

ClamAV version can be set by changing the `latest` tag to any version from [hub.docker.com](https://hub.docker.com/r/clamav/clamav/tags):
```
CLAMAV_VERSION="latest"
```

ClamAV keeps its signature database in RAM while it runs and updates it daily. If it was stopped, the signatures are updated before the scan that starts it, at most once a day. The container runs on `openpanel_network` with the fixed IP `172.20.0.8`, which has internet access for the update. The `CLAMAV_DB_AUTOUPDATE` setting from `/root/.env` is no longer used, except on servers that had it set to `"none"` before 2.0.35: those keep running ClamAV without a network and without updates.

Before this change ClamAV used `network_mode: ${CLAMAV_DB_AUTOUPDATE}` without a fixed IP. If it started before the DNS container, it could take `172.20.0.2` from bind9. The 2.0.35 update moves ClamAV to the fixed IP on existing servers, and recreates `openpanel_dns` if it lost its IP.

Admins can specify the delay in seconds to wait for the signature database to load before starting the deamon:

```
CLAMD_STARTUP_DELAY=30
```


## Redis

Redis service is used by the OpenPanel user interface to keep user session data and temporary files in the meomory.

Admins can set memory (RAM) and CPU limits for Redis service by modifying the `/root/.env` file:

```
REDIS_RAM="0.25g"
REDIS_CPUS="0.25"
```

By default `/tmp/redis/` is used for the redis.sock file for conencting the OpenPanel and Redis services. This path can be changed by editing:
```
REDIS_SOCKET="/tmp/redis/"
```

## FTP

[vsftpd](https://security.appspot.com/vsftpd.html) is used as FTP server for the Enterprise edition. OpenPanel provides terminal commands and UI for managing ftp sub-accounts.

Admins can set memory (RAM) and CPU limits for FTP service by modifying the `/root/.env` file:

```
FTP_RAM="0.5g"
FTP_CPUS="0.5"
```

Port range for passive ftp can also be configured:
```
FTP_PORT_RANGE="21000-21010"
```

Public IPv4 address sent to clients in passive mode, leave empty to detect it when the service starts:
```
FTP_PASV_ADDRESS=""
```

## MailServer

OpenPanel Enterprise supports mailserver. [Docker Mailserver](https://docker-mailserver.github.io/docker-mailserver/latest/) is used as a fullstack mail server (SMTP, IMAP, LDAP, Anti-spam, Anti-virus, etc.)

OpenPanel provides [terminal commands](/docs/opencli/email/) and [UI](https://openpanel.com/docs/panel/intro/) for users to manage emails.

## Webmail

[Golub](https://golubmail.com/) is the default webmail client, [Roundcube](https://roundcube.net/) can be used instead, and servers that had it before OpenPanel 2.2 keep it. Switch between them on *OpenAdmin > Emails > Settings* or with `opencli email-webmail client <golub|roundcube>`, see [Email settings](/docs/admin/emails/settings/).
