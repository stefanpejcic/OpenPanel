---
sidebar_position: 6
---

# Joomla

Install and manage [Joomla](https://www.joomla.org/) sites in an existing domain, via Joomla's own CLI installer. Install, an overview with live status, a one-time admin login, cache clearing, error logs, maintenance mode, a version check, cloning, backups, and uninstall. Simpler than the WordPress Manager: no dedicated Joomla Manager sidebar page, no filesystem scan for existing installs and no hardening rules.

---

## Install Joomla

Navigate to **OpenPanel > Websites > Install app** and click **Install Joomla**.

![Install Joomla form with the site details, domain and location, and admin credentials](/img/openpanel-screenshots/applications/joomla-form.png#gh-light-mode-only)
![Install Joomla form with the site details, domain and location, and admin credentials](/img/openpanel-screenshots/applications/joomla-form_dark.png#gh-dark-mode-only)

On the install page, configure:

* **Domain** – The domain (and optional subfolder) to install into. Leave the subfolder blank to install at the domain root.
* **Site name** – Displayed as the site's title.
* **Joomla version** – Latest, or pin to a specific release, fetched live from [Joomla's GitHub releases](https://github.com/joomla/joomla-cms/releases).
* **Admin full name / username / password / email** – The initial Super User account Joomla creates during install. Leave the password blank to generate one.

Behind the scenes, this downloads the matching `Joomla_<version>-Stable-Full_Package.tar.gz` release archive, extracts it into the docroot, creates a dedicated MySQL/MariaDB database, and runs Joomla's own `installation/joomla.php install` CLI installer with the details you provided. Progress is streamed live as each step completes.

## Manage a Joomla site

Every Joomla install shows up on the general **Site manager** page (`/sites`) alongside your other websites. Click **Manage** on a Joomla site to open its overview page:

* **Screenshot** and **Joomla / PHP / MariaDB / Created** status cards, matching the other CMS managers.
* **Files** – Docroot path, a File Manager shortcut, and live folder size.
* **Database** – Host, name, table prefix, and password (read live from `configuration.php`, not stored anywhere separately), plus a phpMyAdmin shortcut.
* **PHP version** – Editable for root-level installs; subdirectory installs inherit the domain's PHP version.

### Login as Admin

The **Login as admin** button generates a one-time login link and opens the Joomla administrator dashboard already authenticated, without needing the admin password. Joomla core has no built-in CLI command for this (unlike Drupal's `drush user:login`), so OpenPanel deploys a small login helper file into the docroot at install time; each click issues a fresh token valid for 10 minutes and usable once.

### Cache

The **Cache** widget runs Joomla's own `cli/joomla.php cache:clean`, clearing the system cache.

### Logs

The **Logs** tab shows the contents of `administrator/logs/*.php`, the PHP warnings/errors Joomla logs by default. A freshly installed, healthy site typically has none yet.

### Maintenance mode

The **Maintenance mode** toggle takes the site offline for visitors while you make changes. It sets Joomla's own `$offline` option in `configuration.php`, the same one as **Site Offline** in Joomla's Global Configuration.

### Update

The **Update** tab compares the installed version with the newest release on [Joomla's GitHub](https://github.com/joomla/joomla-cms/releases). Joomla has no safe unattended CLI updater, so **Update in Joomla admin** logs you into the Joomla administrator, where you run the update yourself under **System > Update > Joomla**. Take a backup from the **Backups** tab first.

### Clone

The **Clone** tab copies the site to another domain or subfolder: it copies every file, creates a new database (named `joomla_clone_…` unless you set a name and user) from a dump of the source database, points the copy's `configuration.php` at the new database and domain, rewrites links to the source domain in the cloned database, and adds the copy to Site Manager. Make sure the target isn't used by another website, files already there may be overwritten.

### Backups

The **Backups** tab lists the site's backups, newest first, with a search box. **Back up now** saves the files and the database into `backups/<domain>/<timestamp>/` (`files.tar.gz` and `database.sql`) in your account's `html_data` volume. Each backup's actions menu has **Restore**, **Download files**, **Download database** and **Delete**. Restoring extracts `files.tar.gz` over the docroot, and replaces the site's database tables with `database.sql`. There's no scheduled backup, each one is started manually.

### Remove

The **Remove** tab's **Delete application** button fully uninstalls the site: drops the database and database user, deletes every file in the docroot, and removes it from Site Manager. This cannot be undone.
