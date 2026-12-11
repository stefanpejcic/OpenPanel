---
sidebar_position: 9
---

# OpenCart

Install and manage [OpenCart](https://www.opencart.com/) sites in an existing domain, via OpenCart's own CLI installer. Install, an overview with live status, a one-time admin login, cache clearing, error logs, maintenance mode, a version check, cloning, backups, and uninstall. Simpler than the WordPress Manager: no dedicated OpenCart Manager sidebar page, no filesystem scan for existing installs and no hardening rules.

---

## Install OpenCart

Navigate to **OpenPanel > Websites > Install app** and click **Install OpenCart**.

![Install OpenCart form with the site details, domain and location, and admin credentials](/img/openpanel-screenshots/applications/opencart-form.png#gh-light-mode-only)
![Install OpenCart form with the site details, domain and location, and admin credentials](/img/openpanel-screenshots/applications/opencart-form_dark.png#gh-dark-mode-only)

On the install page, configure:

* **Domain** – The domain (and optional subfolder) to install into. Leave the subfolder blank to install at the domain root.
* **OpenCart version** – Latest, or pin to a specific release, fetched live from [OpenCart's GitHub releases](https://github.com/opencart/opencart/releases).
* **Admin username / password / email** – The initial administrator account OpenCart creates during install. Leave the password blank to generate one.

Behind the scenes, this downloads the matching `opencart-<version>.zip` release archive, extracts its `upload/` contents into the docroot, creates a dedicated MySQL/MariaDB database, prepares `config.php` and `admin/config.php` from their `-dist` templates, and runs OpenCart's own `install/cli_install.php install` CLI installer with the details you provided. The `install/` folder is removed automatically once the install succeeds. Progress is streamed live as each step completes.

## Manage an OpenCart site

Every OpenCart install shows up on the general **Site manager** page (`/sites`) alongside your other websites. Click **Manage** on an OpenCart site to open its overview page:

* **Screenshot** and **OpenCart / PHP / MariaDB / Created** status cards, matching the other CMS managers.
* **Files** – Docroot path, a File Manager shortcut, and live folder size.
* **Database** – Host, name, table prefix, and password (read live from `config.php`, not stored anywhere separately), plus a phpMyAdmin shortcut.
* **PHP version** – Editable for root-level installs; subdirectory installs inherit the domain's PHP version.

### Login as Admin

The **Login as admin** button generates a one-time login link and opens the OpenCart admin dashboard already authenticated, without needing the admin password. OpenCart core has no built-in CLI command for this, so OpenPanel deploys a small login helper file into the docroot at install time; each click issues a fresh token valid for 10 minutes and usable once.

### Cache

The **Cache** widget deletes every `cache.*` file under `system/storage/cache/`, the same thing the admin panel's own "Refresh Cache" tool does.

### Logs

The **Logs** tab shows the tail of `system/storage/logs/error.log`, the PHP warnings/errors OpenCart logs by default. A freshly installed, healthy site typically has none yet.

### Maintenance mode

The **Maintenance mode** toggle closes the store to visitors while you make changes. It sets OpenCart's `config_maintenance` setting in the database, the same one as **Maintenance Mode** in the OpenCart admin settings.

### Update

The **Update** tab compares the installed version with the newest release on [OpenCart's GitHub](https://github.com/opencart/opencart/releases). OpenCart has no safe unattended CLI updater, so **Open OpenCart admin** logs you into the OpenCart admin, from where you follow OpenCart's own upgrade instructions. Take a backup from the **Backups** tab first.

### Clone

The **Clone** tab copies the site to another domain or subfolder: it copies every file, creates a new database (named `oc_clone_…` unless you set a name and user) from a dump of the source database, points the copy's `config.php` and `admin/config.php` at the new database and domain, rewrites links to the source domain in the cloned database, and adds the copy to Site Manager. Make sure the target isn't used by another website, files already there may be overwritten.

### Backups

The **Backups** tab lists the site's backups, newest first, with a search box. **Back up now** saves the files and the database into `backups/<domain>/<timestamp>/` (`files.tar.gz` and `database.sql`) in your account's `html_data` volume. Each backup's actions menu has **Restore**, **Download files**, **Download database** and **Delete**. Restoring extracts `files.tar.gz` over the docroot, and replaces the site's database tables with `database.sql`. There's no scheduled backup, each one is started manually.

### Remove

The **Remove** tab's **Delete application** button fully uninstalls the site: drops the database and database user, deletes every file in the docroot, and removes it from Site Manager. This cannot be undone.
