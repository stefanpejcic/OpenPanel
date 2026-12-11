---
sidebar_position: 8
---

# PrestaShop

Install and manage [PrestaShop](https://www.prestashop.com/) sites in an existing domain, via PrestaShop's own `install/index_cli.php` CLI installer. Install, an overview with live status, a one-time admin login, cache clearing, error logs, maintenance mode, a version check, cloning, backups, and uninstall. Simpler than the WordPress Manager: no dedicated PrestaShop Manager sidebar page, no filesystem scan for existing installs and no hardening rules.

---

## Install PrestaShop

Navigate to **OpenPanel > Websites > Install app** and click **Install PrestaShop**.

![Install PrestaShop form with the site details, domain and location, and admin credentials](/img/openpanel-screenshots/applications/prestashop-form.png#gh-light-mode-only)
![Install PrestaShop form with the site details, domain and location, and admin credentials](/img/openpanel-screenshots/applications/prestashop-form_dark.png#gh-dark-mode-only)

On the install page, configure:

* **Domain** – The domain (and optional subfolder) to install into. Leave the subfolder blank to install at the domain root.
* **PrestaShop version** – Latest, or pin to a specific release, fetched live from GitHub's releases API (only versions that actually ship a downloadable `prestashop_<version>.zip` release asset are listed).
* **Admin first/last name / password / email** – The initial administrator account PrestaShop creates during install. Leave the password blank to generate one.

Behind the scenes, this downloads the matching `prestashop_<version>.zip` GitHub release asset (a two-layer package: the outer zip contains an inner `prestashop.zip`, which is the actual flat-root application), extracts it into the docroot, creates a dedicated MySQL/MariaDB database, and runs PrestaShop's own `install/index_cli.php` CLI installer with the details you provided. Immediately afterward, OpenPanel renames the `admin/` directory to a random name and removes the leftover `install/` folder, PrestaShop's own admin panel does this rename automatically the first time anyone visits it in a browser, but doing it right away means the directory is never left at the guessable default. Progress is streamed live as each step completes.

## Manage a PrestaShop site

Every PrestaShop install shows up on the general **Site manager** page (`/sites`) alongside your other websites. Click **Manage** on a PrestaShop site to open its overview page:

* **Screenshot** and **PrestaShop / PHP / MariaDB / Created** status cards, matching the other CMS managers.
* **Files** – Docroot path, a File Manager shortcut, and live folder size.
* **Database** – Host, name, table prefix, and password (read live from `app/config/parameters.php`, not stored anywhere separately), plus a phpMyAdmin shortcut.
* **PHP version** – Editable for root-level installs; subdirectory installs inherit the domain's PHP version.

### Login as Admin

The **Login as admin** button generates a one-time login link and opens the PrestaShop back office already authenticated, without needing the admin password. PrestaShop core has no built-in CLI command for this, so OpenPanel deploys a small login helper file into the (randomly-named) admin directory at install time that binds an employee session the same way PrestaShop's own login controller does after a successful password check, it never touches password verification itself. Each click issues a fresh token valid for 10 minutes and usable once.

### Cache

The **Cache** widget clears PrestaShop's Symfony production cache (`bin/console cache:clear --env=prod`), PrestaShop's standard, documented cache-clearing mechanism.

### Logs

The **Logs** tab shows the tail of the newest file under `var/logs/`, PrestaShop's Symfony logger writes one file per environment per day (e.g. `prod-2026-08-15.log`).

### Maintenance mode

The **Maintenance mode** toggle closes the shop to visitors while you make changes. It switches PrestaShop's `PS_SHOP_ENABLE` setting in the database, the same one as **Enable store** under **Shop Parameters > General > Maintenance**.

### Update

The **Update** tab compares the installed version with the newest PrestaShop release. PrestaShop has no safe unattended CLI updater, so **Update in PrestaShop admin** logs you into the PrestaShop back office, where you run the update yourself under **Advanced Parameters > Update**. Take a backup from the **Backups** tab first.

### Clone

The **Clone** tab copies the site to another domain or subfolder: it copies every file, creates a new database (named `presta_clone_…` unless you set a name and user) from a dump of the source database, points the copy's `app/config/parameters.php` at the new database and domain, rewrites links to the source domain in the cloned database, and adds the copy to Site Manager. Make sure the target isn't used by another website, files already there may be overwritten.

### Backups

The **Backups** tab lists the site's backups, newest first, with a search box. **Back up now** saves the files and the database into `backups/<domain>/<timestamp>/` (`files.tar.gz` and `database.sql`) in your account's `html_data` volume. Each backup's actions menu has **Restore**, **Download files**, **Download database** and **Delete**. Restoring extracts `files.tar.gz` over the docroot, and replaces the site's database tables with `database.sql`. There's no scheduled backup, each one is started manually.

### Remove

The **Remove** tab's **Delete application** button fully uninstalls the site: drops the database and database user, deletes every file in the docroot, and removes it from Site Manager. This cannot be undone.

