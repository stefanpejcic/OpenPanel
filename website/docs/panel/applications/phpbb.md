---
sidebar_position: 10
---

# phpBB

Install and manage [phpBB](https://www.phpbb.com/) forums in an existing domain, via phpBB's own dedicated CLI installer, deliberately simpler than the WordPress Manager: no dedicated phpBB Manager sidebar page, no scanning the filesystem for existing installs, no hardening rules, and no one-click self-update. Install, a read-only overview with live status, cloning, a full backup/restore system, and uninstall, updates are pointed at phpBB's own Admin Control Panel rather than automated.

---

## Install phpBB

Navigate to **OpenPanel > Websites > Install app** and click **Install phpBB**.

![Install phpBB form with the site details, domain and location, and admin credentials](/img/openpanel-screenshots/applications/phpbb-form.png#gh-light-mode-only)
![Install phpBB form with the site details, domain and location, and admin credentials](/img/openpanel-screenshots/applications/phpbb-form_dark.png#gh-dark-mode-only)

On the install page, configure:

* **Domain** – The domain (and optional subfolder) to install into. Leave the subfolder blank to install at the domain root.
* **phpBB version** – Latest, or pin to a specific release, fetched live from the [phpBB GitHub repository's tags](https://api.github.com/repos/phpbb/phpbb/tags) (`release-x.y.z` tags).
* **Board name / description** – The forum's display name and tagline.
* **Admin username / password / email** – The initial administrator account phpBB creates during install. Leave the password blank to generate one.

Behind the scenes, this downloads the matching `phpBB-<version>.tar.bz2` release archive, extracts it into the docroot, creates a dedicated MySQL/MariaDB database, and runs phpBB's own `install/phpbbcli.php install` CLI installer, a full non-interactive equivalent of the browser setup wizard, against it. The `install/` folder is removed automatically once the install succeeds (phpBB's own documented post-install security step). Progress is streamed live as each step completes.

## Manage a phpBB forum

Every phpBB install shows up on the general **Site manager** page (`/sites`) alongside your other websites. Click **Manage** on a phpBB site to open its overview page:

* **Screenshot** and **phpBB / PHP / MariaDB / Created** status cards, matching the other CMS managers.
* **Files** – Docroot path, a File Manager shortcut, and live folder size.
* **Database** – Host, name, and password (read live from `config.php`, not stored anywhere separately), plus a phpMyAdmin shortcut.
* **PHP version** – Editable for root-level installs; subdirectory installs inherit the domain's PHP version.

### Update

phpBB has no safe unattended CLI updater, so the Update tab shows the currently installed version and an **Open admin control panel** button linking to `/adm/index.php?i=acp_help`. Updating is done from phpBB's own ACP > System > Update using its Automatic Update Package, following phpBB's documented procedure, a backup beforehand is recommended.

### Clone

The **Clone** tab copies a phpBB forum, files and database, to another domain or subfolder. You can optionally set the destination database name, user, and password; otherwise they're auto-generated. Cloning copies the docroot, dumps and imports the database, rewrites the `dbname`/`dbuser`/`dbpasswd` values in the new `config.php`, and runs a search-and-replace across the database for the old domain URL (phpBB derives its base URL from the request at runtime rather than storing it in `config.php`, so this only fixes hardcoded links left in post/page content, not the config itself).

### Backups

The **Backups** tab lists the site's backups, newest first, with a search box. **Back up now** saves the files and the database into `backups/<domain>/<timestamp>/` (`files.tar.gz` and `database.sql`) in your account's `html_data` volume. Each backup's actions menu has **Restore**, **Download files**, **Download database** and **Delete**. Restoring extracts `files.tar.gz` over the docroot, and replaces the site's database tables with `database.sql`. There's no scheduled backup, each one is started manually.

### Remove

The **Remove** tab's **Delete application** button fully uninstalls the site: drops the database, deletes every file in the docroot, and removes it from Site Manager. This cannot be undone.

