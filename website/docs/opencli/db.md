---
sidebar_position: 32
---

# Database

`opencli db-password` changes the password of the OpenPanel database, the `root` and `panel` users in the `openpanel_mysql` container. It's the same password for both, as set up by the installer.

Since 2.0.40 the OpenPanel container connects as its own user, `openpanel_ui`, that can't read password hashes and 2FA keys or change logins. It gets a new random password of its own at the same time, never the one of `root`.

```bash
opencli db-password
```

<details>
  <summary>Example output</summary>

```bash
# opencli db-password
[✔] Password changed for 3 database account(s)
[✔] Updated /root/.env
[✔] Updated /etc/openpanel/mysql/host_my.cnf
[✔] Updated /etc/openpanel/mysql/container_my.cnf
[✔] Recreated openpanel_mysql
[✔] Restarted OpenPanel
[✔] Restarted OpenAdmin
```
</details>

Without `--password` a random 32 character password is generated. It changes the password for every `root` and `panel` account in `mysql.user` (all hosts), writes it to `MYSQL_ROOT_PASSWORD` (and `MYSQL_PASSWORD` if present) in `/root/.env`, `/etc/my.cnf`, puts a new password for `openpanel_ui` in `/etc/openpanel/mysql/container_my.cnf`, recreates the `openpanel_mysql` and `openpanel` containers so the database container's environment has the new password (`openpanel` is created with a dependency on `openpanel_mysql`, so they go together), and restarts the `admin` service. OpenPanel is unavailable for a few seconds while this runs. If the files can't be written or the panel can't connect with the new password, the previous password is restored. The password is never passed on the command line of `mariadb` or `podman`, so it doesn't show in the process list.

Set a specific password, 16-128 characters from `A-Z a-z 0-9 . _ -`:

```bash
opencli db-password --password=MyNew.Strong_Password123
```

<details>
  <summary>Example output</summary>

```bash
# opencli db-password --password=short
[✘] Password must be 16-128 characters and only contain A-Z a-z 0-9 . _ -
```
</details>

Add `--no-restart` to only change the password and the files, without recreating the `openpanel_mysql` and `openpanel` containers or restarting OpenAdmin:

```bash
opencli db-password --no-restart
```

<details>
  <summary>Example output</summary>

```bash
# opencli db-password --no-restart
[✔] Password changed for 3 database account(s)
[✔] Updated /root/.env
[✔] Updated /etc/openpanel/mysql/host_my.cnf
[✔] Updated /etc/openpanel/mysql/container_my.cnf
[!] Skipped restarts, recreate openpanel_mysql and restart openpanel and admin to apply it everywhere
```
</details>
