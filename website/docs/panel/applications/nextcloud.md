---
sidebar_position: 16
---

# Nextcloud

Install and manage [Nextcloud](https://nextcloud.com/) sites in an existing domain, via Nextcloud's own `occ maintenance:install` CLI installer. Install, an overview with live status, a one-time admin login, cache clearing, error logs, maintenance mode, in-place updates, cloning, backups, and uninstall. Simpler than the WordPress Manager: no dedicated Nextcloud Manager sidebar page, no filesystem scan for existing installs and no hardening rules.

---

## Install Nextcloud

Navigate to **OpenPanel > Websites > Install app** and click **Install Nextcloud**.

![Install Nextcloud form with the site details, domain and location, and admin credentials](/img/openpanel-screenshots/applications/nextcloud-form.png#gh-light-mode-only)
![Install Nextcloud form with the site details, domain and location, and admin credentials](/img/openpanel-screenshots/applications/nextcloud-form_dark.png#gh-dark-mode-only)

On the install page, configure:

* **Domain** – The domain (and optional subfolder) to install into. Leave the subfolder blank to install at the domain root.
* **Nextcloud version** – Latest, or pin to a specific release, fetched live from [download.nextcloud.com](https://download.nextcloud.com/server/releases/) (Nextcloud doesn't publish release assets on GitHub, so this is scraped from the official releases directory instead).
* **Admin username / password / email** – The initial administrator account Nextcloud creates during install. Leave the password blank to generate one.

Behind the scenes, this downloads the matching `nextcloud-<version>.zip` release archive, extracts it into the docroot, creates a dedicated MySQL/MariaDB database, and runs Nextcloud's own `occ maintenance:install` CLI installer with the details you provided. It then sets `trusted_domains` and `overwrite.cli.url` to the installed domain, required steps, since a fresh Nextcloud install otherwise refuses requests from any domain other than `localhost`. Progress is streamed live as each step completes.

## Manage a Nextcloud site

Every Nextcloud install shows up on the general **Site manager** page (`/sites`) alongside your other websites. Click **Manage** on a Nextcloud site to open its overview page:

* **Screenshot** and **Nextcloud / PHP / MariaDB / Created** status cards, matching the other CMS managers.
* **Files** – Docroot path, a File Manager shortcut, and live folder size.
* **Database** – Host, name, table prefix, and password (read live from `config/config.php`, not stored anywhere separately), plus a phpMyAdmin shortcut.
* **PHP version** – Editable for root-level installs; subdirectory installs inherit the domain's PHP version.

### Login as Admin

The **Login as admin** button generates a one-time login link and opens the Nextcloud dashboard already authenticated, without needing the admin password. Nextcloud core has no built-in CLI command for this, so OpenPanel deploys a small login helper file into the docroot at install time that authenticates through Nextcloud's own public `IUserSession::completeLogin()` API; each click issues a fresh token valid for 10 minutes and usable once.

### Cache

The **Cache** widget clears Nextcloud's generated preview/thumbnail cache and, if a distributed memcache backend is configured, its entries too. Nextcloud has no single "clear all caches" CLI command, and the common local object cache (APCu) is per-PHP-process and can't be cleared remotely.

### Logs

The **Logs** tab shows the tail of `data/nextcloud.log`, Nextcloud's default JSON-lines application log.

### Maintenance mode

The **Maintenance mode** toggle runs `occ maintenance:mode --on` or `--off`, so visitors and the sync clients see Nextcloud's maintenance page while you make changes.

### Update

The **Update** tab compares the installed version with the newest Nextcloud release and **Update now** updates the site in place: it downloads the latest release, replaces every file except `config/` and `data/`, and runs `occ upgrade` with maintenance mode on, turning it off again when done. Progress is streamed live. Take a backup from the **Backups** tab first.

### Clone

The **Clone** tab copies the site to another domain or subfolder: it copies every file, creates a new database (named `nc_clone_…` unless you set a name and user) from a dump of the source database, points the copy's `config/config.php` at the new database and domain, rewrites links to the source domain in the cloned database, and adds the copy to Site Manager. Make sure the target isn't used by another website, files already there may be overwritten.

### Backups

The **Backups** tab lists the site's backups, newest first, with a search box. **Back up now** saves the files and the database into `backups/<domain>/<timestamp>/` (`files.tar.gz` and `database.sql`) in your account's `html_data` volume. Each backup's actions menu has **Restore**, **Download files**, **Download database** and **Delete**. Restoring extracts `files.tar.gz` over the docroot, and replaces the site's database tables with `database.sql`. There's no scheduled backup, each one is started manually.

### Remove

The **Remove** tab's **Delete application** button fully uninstalls the site: drops the database and database user, deletes every file in the docroot, and removes it from Site Manager. This cannot be undone.

