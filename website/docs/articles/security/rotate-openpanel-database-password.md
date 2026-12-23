---
sidebar_label: "Rotate the OpenPanel database password"
---

# How to Change the OpenPanel Database Password

OpenPanel keeps its users, plans, domains and websites in a MariaDB database in the `openpanel_mysql` container, listening on `127.0.0.1:3306`. The installer generates a random password for its `root` and `panel` users and stores it in `/root/.env` and `/etc/my.cnf`. The OpenPanel container has a user of its own, `openpanel_ui`, with another password in `/etc/openpanel/mysql/container_my.cnf` (since 2.0.40).

Change it if the password may have been exposed (it was shared, pasted in a ticket, found in a log or a backup that left the server), when a server administrator leaves, or after migrating the server.

## Change the password

Run as root:

```bash
opencli db-password
```

This generates a new random password, sets it for the database users, gives `openpanel_ui` a new one too, updates all three files, recreates the `openpanel_mysql` and `openpanel` containers and restarts OpenAdmin. OpenPanel is unavailable for a few seconds while this runs. If anything fails, the previous password is restored.

To set a specific password instead of a random one:

```bash
opencli db-password --password=MyNew.Strong_Password123
```

See [`opencli db-password`](/docs/opencli/db/) for all options.

## After changing it

- Any external tool or script that connects to the panel database with the old password needs the new one, read it from `/etc/my.cnf`.
- The password is only readable by root. Old update logs in `/var/log/openpanel/updates/` from versions before 2.0.32 could contain it, updating to 2.0.32 masks it in those logs and makes them root-only.
