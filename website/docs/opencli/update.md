---
sidebar_position: 14
---

# Update 

`opencli update` command is used to check if new update is available and to update.

Check if update is available:
```bash
opencli update --check
```

<details>
  <summary>Example output</summary>

```bash
# opencli update --check
{"status": "Update available", "installed_version": "2.0.11", "latest_version": "2.0.12"}
```
</details>

Start update immediately if `autoupdate` or `autopatch` is enabled:
```bash
opencli update
```

<details>
  <summary>Example output</summary>

```bash
# opencli update
[INFO] Update available and will be automatically installed
===== Starting update to version 2.0.12 =====
[INFO] Update log: /var/log/openpanel/updates/2.0.12.log
---- Updating OpenCLI ----
[INFO] Downloading terminal commands from github: https://github.com/stefanpejcic/opencli/releases/latest/download/opencli-amd64
[INFO] [✔] Terminal commands updated successfully
---- Updating OpenPanel container image ----
...
---- [✔] image openpanel/openpanel:2.0.12 downloaded successfully ----
---- Updating version in /root/.env ----
---- [✔] OpenPanel switched to version 2.0.12 without a restart ----
---- Cleaning up previous images ----
---- Updating installed locales ----
[INFO] Updated locale: de-de
[INFO] Updated locale: sr-rs
---- [✔] Locales updated: 2, failed: 0 ----
---- Updating OpenAdmin modules ----
---- Updating OpenAdmin ----
---- [✔] OpenAdmin switched to the new version without a restart ----
---- Regenerating logrotate configs ----
---- [✔] Minor update - skipping system updates ----
---- Checking for custom post-update scripts ----
---- Update completed successfully! ----
```
</details>

Update logs are written to `/var/log/openpanel/updates/<version>.log`. The directory and files are readable only by root, and passwords, secrets and tokens in the output (like `MYSQL_ROOT_PASSWORD=` in the `podman run` lines of recreated containers) are written as `***`. Each update, and `opencli server-logrotate`, also masks them in older logs and makes those root-only.

Add `--no-restart` to never restart the `openpanel` container or the `admin` service during the update. Both still switch to the new version when that [doesn't need a restart](#panel). When the container has to be recreated, the new version is applied when you do that, and `/root/openpanel_restart_needed` is created so OpenAdmin shows that a restart is needed. When OpenAdmin can't switch (it runs a version older than 2.0.39), `/root/openadmin_restart_needed` is created too and the new version is applied when the `admin` service is restarted:
```bash
opencli update --force --no-restart
```

<details>
  <summary>Example output</summary>

```bash
# opencli update --force --no-restart
...
---- [✔] image openpanel/openpanel:2.0.18 downloaded successfully ----
---- Updating version in /root/.env ----
---- [!] Skipping OpenPanel restart, restart the 'openpanel' container to apply the new version ----
...
---- [✔] OpenAdmin switched to the new version without a restart ----
...
```
</details>

If both `autoupdate` and `autopatch` are disabled, nothing is installed:

<details>
  <summary>Example output</summary>

```bash
# opencli update
[INFO] [!] Autopatch and Autoupdate are both disabled. No updates will be installed automatically.
```
</details>

`autopatch` allows minor versions (2.0.38 to 2.0.39 or 2.1.0) and `autoupdate` major ones (2.x to 3.0.0). A version that isn't allowed is not installed:

<details>
  <summary>Example output</summary>

```bash
# opencli update
[INFO] [!] Minor version 2.0.39 is available, but autopatch is disabled. Install it with: opencli update --force
```
</details>

With only `autopatch` enabled, a new major version doesn't stop minor updates, the newest version of the installed major is installed:

<details>
  <summary>Example output</summary>

```bash
# opencli update
[INFO] [!] Major version 3.0.0 is available, but autoupdate is disabled. Installing minor version 2.0.40
[INFO] Update available and will be automatically installed
...
```
</details>

Versions listed in `/etc/openpanel/upgrade/skip_versions`, one per line, [are not installed](/docs/articles/install-update/skip-specific-openpanel-version-update/), also not with `--force`.

The exit code is `0` when the update succeeded or there was nothing to install, and not `0` when the update or any of the given options failed, the latest version could not be checked, or another update is already running (`75`).

Only one update can run at a time. An update that doesn't finish within 30 minutes is stopped, and an update lock older than 30 minutes is treated as stale and deleted, so a stuck update can't block new ones.

<details>
  <summary>Example output</summary>

```bash
# opencli update
[INFO] Update available and will be automatically installed
[✘] Error: Update process is already running.
Lock /var/lock/openpanel_update.lock is held by PID: 12345
Please wait for it to complete before retrying.
```
</details>

Start update immediately, regardless of `autoupdate` or `autopatch` setting:
```bash
opencli update --force
```

<details>
  <summary>Example output</summary>

```bash
# opencli update --force
[INFO] [!] Forcing update, ignoring autopatch and autoupdate settings
[INFO] Update available and will be automatically installed
===== Starting update to version 2.0.12 =====
[INFO] Update log: /var/log/openpanel/updates/2.0.12.log
---- Updating OpenCLI ----
[INFO] Downloading terminal commands from github: https://github.com/stefanpejcic/opencli/releases/latest/download/opencli-amd64
[INFO] [✔] Terminal commands updated successfully
---- Updating OpenPanel container image ----
...
---- [✔] image openpanel/openpanel:2.0.12 downloaded successfully ----
---- Updating version in /root/.env ----
---- [✔] OpenPanel switched to version 2.0.12 without a restart ----
---- Cleaning up previous images ----
---- Updating installed locales ----
[INFO] Updated locale: de-de
[INFO] Updated locale: sr-rs
---- [✔] Locales updated: 2, failed: 0 ----
---- Updating OpenAdmin modules ----
---- Updating OpenAdmin ----
---- [✔] OpenAdmin switched to the new version without a restart ----
---- Regenerating logrotate configs ----
---- [✔] Minor update - skipping system updates ----
---- Checking for custom post-update scripts ----
---- Update completed successfully! ----
```
</details>

### Updating over many versions

When the server is several versions behind, the update runs the script of every version in between, oldest first. The ones not done yet are listed in `/etc/openpanel/upgrade/pending_scripts`. If the update is stopped or a script fails, the next `opencli update` goes on from there, also when automatic updates are off. A script that fails 3 times isn't tried again, the update log in `/var/log/openpanel/updates/` has the command to run it by hand.

## Admin

Update only OpenAdmin UI *(the `/usr/local/admin/openadmin-amd64` or `openadmin-arm64` binary from the [stefanpejcic/openadmin release](https://github.com/stefanpejcic/openadmin/releases), checked against its `SHA256SUMS` and that it runs before the `admin` service is stopped; a bad download keeps the current OpenAdmin)*:
```bash
opencli update --admin
```

<details>
  <summary>Example output</summary>

```bash
# opencli update --admin
Updating OpenAdmin
[✔] OpenAdmin switched to the new version without a restart
```
</details>

OpenAdmin 2.0.39 and newer switches to the new version without a restart: the running process passes its port to the new one and exits once its own requests are done. Admins stay logged in, and an open web terminal keeps working (for up to an hour), so the update can also be started from OpenAdmin. If the new version doesn't start, the previous one keeps running and its binary is put back:

<details>
  <summary>Example output</summary>

```bash
# opencli update --admin
Updating OpenAdmin
[ERROR] OpenAdmin could not switch to the new version (the new OpenAdmin exited while starting), the previous one keeps running
```
</details>

While an account is being moved between servers of a cluster, OpenAdmin doesn't switch. The new version is then applied when the `admin` service is restarted:

<details>
  <summary>Example output</summary>

```bash
# opencli update --admin
Updating OpenAdmin
[!] OpenAdmin updated, but an account is being moved between servers, restart the 'admin' service later to apply it
```
</details>

The first update from a version older than 2.0.39 still restarts the `admin` service once, which also adds `/etc/systemd/system/admin.service.d/openpanel-handover.conf` needed for the switch:

<details>
  <summary>Example output</summary>

```bash
# opencli update --admin
Updating OpenAdmin
[✔] OpenAdmin update triggered (applying in background)
```
</details>

## Panel

Update only OpenPanel UI *(container image from [openpanel/openpanel-ui](https://hub.docker.com/r/openpanel/openpanel))*:
```bash
opencli update --panel
```

<details>
  <summary>Example output</summary>

```bash
# opencli update --panel
...
[INFO] [✔] OpenPanel switched to openpanel/openpanel:2.0.40 without a restart
```
</details>

OpenPanel 2.0.39 and newer switches to the new version without restarting the container: the new `/openpanel` binary is copied from the image into the running container and started next to the old one, which exits once its own work is done. Users stay logged in, and open terminals, uploads and downloads continue (for up to 2 hours).

The switch waits for running backup restores and WordPress auto-updates. If they take longer than 30 seconds the command ends, and OpenPanel switches on its own when they're done:

<details>
  <summary>Example output</summary>

```bash
# opencli update --panel
...
[INFO] [!] A backup restore or WordPress update is running, OpenPanel switches to openpanel/openpanel:2.0.40 when it's done
```
</details>

If the new version doesn't start, the previous one keeps running:

<details>
  <summary>Example output</summary>

```bash
# opencli update --panel
...
[ERROR] OpenPanel could not switch to openpanel/openpanel:2.0.40 (the new version didn't start), the previous version keeps running
```
</details>

The container is still recreated, with a short interruption, when it runs a version older than 2.0.39 or when the new image also changes the system packages inside it.

## Terminal

Update only OpenCLI *(the `/usr/local/opencli/opencli` binary from the latest [stefanpejcic/opencli release](https://github.com/stefanpejcic/opencli/releases), checked against its `SHA256SUMS`, files left in `/usr/local/opencli` by older versions are removed; `/usr/local/opencli/opencli-fsagent`, the file agent of the accounts, is updated the same way)*:
```bash
opencli update --cli
```

<details>
  <summary>Example output</summary>

```bash
# opencli update --cli
Updating OpenCLI
[INFO] Downloading terminal commands from github: https://github.com/stefanpejcic/opencli/releases/latest/download/opencli-amd64
[INFO] [✔] Terminal commands updated successfully
```
</details>

Commands that are already running finish with the version they started with, every command started after the update uses the new one. The service for [real-time malware scanning](/docs/opencli/malware-realtime/) switches to the new version on its own once its current scan is done, changes made to files meanwhile are scanned after it.

## Locales

Update only translation files *(locale files from [stefanpejcic/openpanel-translations](https://github.com/stefanpejcic/openpanel-translations))*:
```bash
opencli update --translations
```

Each locale download is tried up to 3 times with a 60 second limit per try, a locale that can't be downloaded is counted as failed and keeps its current file, and the update continues.

<details>
  <summary>Example output</summary>

```bash
# opencli update --translations
Updating installed locales
[INFO] Updated locale: de-de
[INFO] Updated locale: sr-rs
[✔] Locales updated: 2, failed: 0
[INFO] Reloading OpenPanel
[INFO] [✔] Translations updated and OpenPanel reloaded
```
</details>

## System

Update system packages and kernel, remove older kernels and check if a reboot is required:
```bash
opencli update --system
```

<details>
  <summary>Example output</summary>

```bash
# opencli update --system
[INFO] Updating system packages
System package update ready to proceed. A full server backup is recommended beforehand. Continue? [y/N] y
[INFO] Installing required system tools
[INFO] Updating system packages
[INFO] Cleaning up packages
[INFO] Removing old kernels (Debian/Ubuntu), keeping the running one (6.8.0-45-generic) and the 2 newest others
[INFO] Purging: linux-headers-6.8.0-40-generic linux-image-6.8.0-40-generic linux-modules-6.8.0-40-generic
[INFO] Checking if reboot is required
[WARN] [!] Reboot required: new kernel 6.8.0-47-generic installed, running 6.8.0-45-generic
```
</details>

You'll be asked to confirm before packages are updated. A full server backup is recommended beforehand.

Packages are upgraded without prompts, changed config files keep the server's version. Old kernels are removed with their modules and headers, the running kernel and the newest installed one are always kept. On Ubuntu `apt autoremove` already leaves only those two, elsewhere up to 2 kernels besides the running one stay. When a reboot is needed (a newer kernel is installed than the one running, `/var/run/reboot-required` exists, or `needs-restarting -r` says so) a **Reboot required** notification is sent to OpenAdmin > Notifications and by email/webhook, it follows the **update** toggle on OpenAdmin > Settings > Notifications. For a new kernel it links the [guide for patching the kernel without a reboot](/docs/articles/security/kernel-livepatch/), and with Canonical Livepatch, KernelCare or kpatch active it's sent as info instead of a warning, since the running kernel is already patched. The server is never rebooted automatically. This also runs on major version updates. The full log is in `/var/log/openpanel/updates/`.

If the packages can't be updated, the command ends with an error, and a major version update ends as **completed with errors**. Nothing is cleaned up and old kernels stay in that case. If only the package lists can't be refreshed, for example because of one broken repository, that is reported too and the rest is still updated:

<details>
  <summary>Example output</summary>

```bash
# opencli update --system
...
[INFO] Updating system packages
[ERROR] Failed to update system packages (apt-get full-upgrade), see /var/log/openpanel/updates/system_20261228_101500.log and run: opencli update --system
[INFO] Checking if reboot is required
[INFO] [✔] No reboot required
```
</details>

## Caddy

Download a new image for the running `caddy` container (for example `openpanel/caddy-coraza:latest` when the WAF is enabled) and replace the container with one on the new image:
```bash
opencli update --caddy
```

Since 2.1.0 a second Caddy on the new image serves the websites while the container is replaced, so they stay available. It needs about as much memory as the running one. If there isn't enough, or the second Caddy doesn't start, the container is recreated as before and websites are unavailable for a few seconds.

The new image first has to validate the current `/etc/openpanel/caddy/Caddyfile`. If the download or the validation fails, the running Caddy is left as it was. If the new Caddy doesn't answer within a minute, or stops right after the start, the previous image is started again. If Podman couldn't completely delete the old container, what is left of it is removed so that the new one can start. If the container already runs the newest image, nothing is restarted. Major version updates run this step automatically, after the system update.

<details>
  <summary>Example output</summary>

```bash
# opencli update --caddy
[INFO] Downloading new caddy image docker.io/openpanel/caddy-coraza:latest
[INFO] [✔] caddy already runs the newest docker.io/openpanel/caddy-coraza:latest
```
</details>

## Modules

Update only the OpenAdmin modules/features list *(`/etc/openpanel/openadmin/config/features.json` from [stefanpejcic/openpanel-configuration](https://github.com/stefanpejcic/openpanel-configuration))*:
```bash
opencli update --modules
```

<details>
  <summary>Example output</summary>

```bash
# opencli update --modules
Updating OpenAdmin modules
```
</details>

If the file can't be downloaded or isn't valid JSON, the current `features.json` is kept.

## Templates

Update only the `docker-compose.yml` template used for new users *(`/etc/openpanel/docker/compose/2.0/docker-compose.yml`)*:
```bash
opencli update --compose
```

<details>
  <summary>Example output</summary>

```bash
# opencli update --compose
[INFO] Updating /etc/openpanel/docker/compose/2.0/docker-compose.yml
[INFO] Previous file saved as /etc/openpanel/docker/compose/2.0/docker-compose.yml.bak
[INFO] [✔] docker-compose.yml updated
```
</details>

Update only the `.env` template used for new users *(`/etc/openpanel/docker/compose/2.0/.env`)*:
```bash
opencli update --env
```

<details>
  <summary>Example output</summary>

```bash
# opencli update --env
[INFO] Updating /etc/openpanel/docker/compose/2.0/.env
[INFO] Previous file saved as /etc/openpanel/docker/compose/2.0/.env.bak
[INFO] [✔] .env updated
```
</details>

The previous file is saved with a `.bak` extension. Existing users are not changed.

## PHP

Update PHP files and add new PHP versions to the template and to all existing users:
```bash
opencli update --php
```

<details>
  <summary>Example output</summary>

```bash
# opencli update --php
===== Updating PHP =====
[INFO] Downloading configuration files from github
[INFO] PHP versions on github: 5.6 7.0 7.1 7.2 7.3 7.4 8.0 8.1 8.2 8.3 8.4 8.5
[INFO] Overwriting /etc/openpanel/php/
[INFO] [✔] /etc/openpanel/php/ updated
[INFO] Checking template in /etc/openpanel/docker/compose/2.0
[INFO] [template] up to date
[INFO] Checking user stefan (1)
[INFO] [stefan] mounts added: php-fpm-8.5:/etc/openpanel/php/ioncube/ioncube_loader_lin_8.5.so php-fpm-8.5:/etc/openpanel/php/ioncube_extension.ini
[INFO] [stefan] backups: /home/stefan/docker-compose.yml.php_20260924_103000.bak, /home/stefan/.env.php_20260924_103000.bak
[INFO] Checking user demo (2)
[INFO] [demo] added: php-fpm-8.5 PHP_FPM_8_5_CPU PHP_FPM_8_5_RAM PHP_FPM_8_5_PIDS php.ini/8.5.ini
[INFO] [demo] backups: /home/demo/docker-compose.yml.php_20260924_103000.bak, /home/demo/.env.php_20260924_103000.bak
===== PHP update summary =====
  template: unchanged
  stefan: changed: | mounts: php-fpm-8.5:/etc/openpanel/php/ioncube/ioncube_loader_lin_8.5.so php-fpm-8.5:/etc/openpanel/php/ioncube_extension.ini
  demo: changed: php-fpm-8.5 PHP_FPM_8_5_CPU PHP_FPM_8_5_RAM PHP_FPM_8_5_PIDS php.ini/8.5.ini
  Users checked: 2 | updated: 2 | up to date: 0 | skipped: 0 | failed: 0
```
</details>

This will:
- replace `/etc/openpanel/php/` (ini files, ionCube loaders, composer) with the latest files from [stefanpejcic/openpanel-configuration](https://github.com/stefanpejcic/openpanel-configuration),
- add any missing `php-fpm-X.Y` services to `docker-compose.yml` and their `PHP_FPM_X_Y_*` limits to `.env`,
- add missing PHP mounts (php.ini, ionCube) to the OpenLiteSpeed service,
- add missing ionCube mounts to existing `php-fpm-X.Y` services (e.g. when a loader for a PHP version becomes available),
- copy the `php.ini/X.Y.ini` file for each new version.

The template and every user in `/home/` are checked. Before changing a file, a backup is saved as `docker-compose.yml.php_<date>.bak` and `.env.php_<date>.bak`. If the new configuration is invalid, the backup is restored and that user is skipped. A summary is shown at the end.

Running containers are not restarted. New mounts take effect the next time the user's PHP or OpenLiteSpeed service is restarted.

## Service files

These options download the latest files for a single service from [stefanpejcic/openpanel-configuration](https://github.com/stefanpejcic/openpanel-configuration) and overwrite the files in `/etc/openpanel/`. Files that exist only on your server are kept. Several options can be combined, the files are downloaded only once.

### WP-CLI

Update WP-CLI *(`/etc/openpanel/wordpress/wp-cli.phar`)*:
```bash
opencli update --wp
```

<details>
  <summary>Example output</summary>

```bash
# opencli update --wp
[INFO] Downloading configuration files from github
[INFO] [✔] /etc/openpanel/wordpress/wp-cli.phar updated
```
</details>

### OpenLiteSpeed

Update OpenLiteSpeed files *(`/etc/openpanel/openlitespeed/` from [stefanpejcic/openpanel-configuration](https://github.com/stefanpejcic/openpanel-configuration/tree/main/openlitespeed))*:
```bash
opencli update --ols
```

<details>
  <summary>Example output</summary>

```bash
# opencli update --ols
[INFO] Downloading configuration files from github
[INFO] [✔] /etc/openpanel/openlitespeed updated
```
</details>

### LiteSpeed

Update LiteSpeed Enterprise files *(`/etc/openpanel/litespeed/` from [stefanpejcic/openpanel-configuration](https://github.com/stefanpejcic/openpanel-configuration/tree/main/litespeed))*:
```bash
opencli update --litespeed
```

<details>
  <summary>Example output</summary>

```bash
# opencli update --litespeed
[INFO] Downloading configuration files from github
[INFO] [✔] /etc/openpanel/litespeed updated
```
</details>

### Apache

Update Apache files *(`/etc/openpanel/apache/` from [stefanpejcic/openpanel-configuration](https://github.com/stefanpejcic/openpanel-configuration/tree/main/apache))*:
```bash
opencli update --apache
```

<details>
  <summary>Example output</summary>

```bash
# opencli update --apache
[INFO] Downloading configuration files from github
[INFO] [✔] /etc/openpanel/apache updated
```
</details>

### ClamAV

Update ClamAV files *(`/etc/openpanel/clamav/`)*. If the `clamav` container is running, a newer image is downloaded if there is one, and the container is recreated. If the download fails, it keeps the current image:
```bash
opencli update --clamav
```

<details>
  <summary>Example output</summary>

```bash
# opencli update --clamav
[INFO] Downloading configuration files from github
[INFO] [✔] /etc/openpanel/clamav updated
[INFO] Checking for a newer clamav image
[INFO] Recreating clamav container
[INFO] [✔] clamav container restarted with the new image
```
</details>

If ClamAV is [stopped because nothing is scanned](/docs/opencli/clamav/), the image is downloaded and the next scan starts ClamAV with it:

<details>
  <summary>Example output</summary>

```bash
# opencli update --clamav
[INFO] Downloading configuration files from github
[INFO] [✔] /etc/openpanel/clamav updated
[INFO] Checking for a newer clamav image
[INFO] [✔] clamav is stopped, the next scan starts it with this image
```
</details>

If ClamAV is turned off or not enabled, only the files are updated:

<details>
  <summary>Example output</summary>

```bash
# opencli update --clamav
[INFO] Downloading configuration files from github
[INFO] [✔] /etc/openpanel/clamav updated
[INFO] clamav container is not running, skipping image update
```
</details>

### phpMyAdmin

Update phpMyAdmin files *(`/etc/openpanel/mysql/phpmyadmin/`)*. If the `phpmyadmin` container is running, a newer image is downloaded if there is one, and the container is recreated. If the download fails, it keeps the current image:
```bash
opencli update --phpmyadmin
```

<details>
  <summary>Example output</summary>

```bash
# opencli update --phpmyadmin
[INFO] Downloading configuration files from github
[INFO] [✔] /etc/openpanel/mysql/phpmyadmin updated
[INFO] Checking for a newer phpmyadmin image
[INFO] Recreating phpmyadmin container
[INFO] [✔] phpmyadmin container restarted with the new image
```
</details>

### PostgreSQL

Update PostgreSQL files *(`/etc/openpanel/postgres/` from [stefanpejcic/openpanel-configuration](https://github.com/stefanpejcic/openpanel-configuration/tree/main/postgres))*:
```bash
opencli update --postgres
```

<details>
  <summary>Example output</summary>

```bash
# opencli update --postgres
[INFO] Downloading configuration files from github
[INFO] [✔] /etc/openpanel/postgres updated
```
</details>

### Skeleton

Update the files copied to new user accounts *(`/etc/openpanel/skeleton/` from [stefanpejcic/openpanel-configuration](https://github.com/stefanpejcic/openpanel-configuration/tree/main/skeleton))*:
```bash
opencli update --skeleton
```

<details>
  <summary>Example output</summary>

```bash
# opencli update --skeleton
[INFO] Downloading configuration files from github
[INFO] [✔] /etc/openpanel/skeleton updated
```
</details>

### SSH

Update SSH files *(`/etc/openpanel/ssh/` from [stefanpejcic/openpanel-configuration](https://github.com/stefanpejcic/openpanel-configuration/tree/main/ssh))*:
```bash
opencli update --ssh
```

<details>
  <summary>Example output</summary>

```bash
# opencli update --ssh
[INFO] Downloading configuration files from github
[INFO] [✔] /etc/openpanel/ssh updated
```
</details>

### Varnish

Update Varnish files *(`/etc/openpanel/varnish/` from [stefanpejcic/openpanel-configuration](https://github.com/stefanpejcic/openpanel-configuration/tree/main/varnish))*:
```bash
opencli update --varnish
```

<details>
  <summary>Example output</summary>

```bash
# opencli update --varnish
[INFO] Downloading configuration files from github
[INFO] [✔] /etc/openpanel/varnish updated
```
</details>

### Cron

Update the OpenPanel cron jobs *(`/etc/openpanel/cron`)* and install them to `/etc/cron.d/openpanel`:
```bash
opencli update --cron
```

<details>
  <summary>Example output</summary>

```bash
# opencli update --cron
[INFO] Downloading configuration files from github
[INFO] [✔] /etc/openpanel/cron updated
[INFO] [✔] /etc/cron.d/openpanel updated
```
</details>

## Combining options

Several options can be combined. They run in the order given:
```bash
opencli update --compose --env
```

<details>
  <summary>Example output</summary>

```bash
# opencli update --compose --env
[INFO] Updating /etc/openpanel/docker/compose/2.0/docker-compose.yml
[INFO] Previous file saved as /etc/openpanel/docker/compose/2.0/docker-compose.yml.bak
[INFO] [✔] docker-compose.yml updated
[INFO] Updating /etc/openpanel/docker/compose/2.0/.env
[INFO] Previous file saved as /etc/openpanel/docker/compose/2.0/.env.bak
[INFO] [✔] .env updated
```
</details>

