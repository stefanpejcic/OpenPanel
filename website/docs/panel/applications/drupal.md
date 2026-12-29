---
sidebar_position: 7
---

# Drupal

Install and manage [Drupal](https://www.drupal.org/) sites in an existing domain, via [Composer](https://getcomposer.org/) and [Drush](https://www.drush.org/). Install, an overview with live status, a one-time admin login, cache rebuild, the watchdog log, maintenance mode, Composer-based updates, cloning, backups, and uninstall. Simpler than the WordPress Manager: no dedicated Drupal Manager sidebar page, no filesystem scan for existing installs and no hardening rules.

---

## Install Drupal

Navigate to **OpenPanel > Websites > Install app** and click **Install Drupal**.

![Install Drupal form with the site details, domain and location, and admin credentials](/img/openpanel-screenshots/applications/drupal-form.png#gh-light-mode-only)
![Install Drupal form with the site details, domain and location, and admin credentials](/img/openpanel-screenshots/applications/drupal-form_dark.png#gh-dark-mode-only)

On the install page, configure:

* **Domain** – The domain (and optional subfolder) to install into. Leave the subfolder blank to install at the domain root.
* **Site name** – Displayed as the site's title.
* **Drupal version** – The newest Drupal 11 release, or an older version. Drupal 12 isn't offered yet: the panel manages Drupal sites with [Drush](https://www.drush.org/), and no stable Drush release installs on Drupal 12.
* **Admin username / password / email** – The initial administrator account Drupal creates during install. Leave the password blank to generate one.

Behind the scenes, this runs `composer create-project drupal/recommended-project`, requires `drush/drush`, creates a dedicated MySQL/MariaDB database, and runs `drush site:install standard` with the admin details you provided. Progress is streamed live as each step completes.

## Manage a Drupal site

Every Drupal install shows up on the general **Site manager** page (`/sites`) alongside your other websites. Click **Manage** on a Drupal site to open its overview page:

* **Docroot** – Where the Drupal codebase lives.
* **Drupal version** – The exact installed version, read live from `composer.lock`.
* **Database name / user / host** – Read live from `settings.php`, not stored anywhere separately.
* **Created** – When the site was installed.

### Login as Admin

The **Login as admin** button generates a one-time login link with Drush's own `user:login`, and opens the Drupal admin already signed in.

### Cache

The **Cache** widget runs `drush cache:rebuild`, clearing every cache bin (render, page, config and so on).

### Logs

The **Logs** tab shows the newest watchdog (dblog) entries, read with `drush watchdog:show`.

### Maintenance mode

The **Maintenance mode** toggle shows visitors Drupal's own maintenance page while you make changes. It sets `system.maintenance_mode` with `drush state:set`, the same flag Drupal's admin uses.

### Update

The **Update** tab compares the installed version with the newest Drupal release and **Update now** updates the site in place: `composer update` of `drupal/core-recommended` and its dependencies, then Drush's database updates and a cache rebuild, Drupal's documented Composer update procedure. Progress is streamed live. There's no automatic backup first, take one from the **Backups** tab.

### Clone

The **Clone** tab copies the site to another domain or subfolder: it copies every file, creates a new database (named `drupal_clone_…` unless you set a name and user) from a dump of the source database, points the copy's `sites/default/settings.php` at the new database, and adds the copy to Site Manager. Drupal builds its URLs from the request, so the database isn't searched and replaced, links hardcoded in content still point at the source domain. Make sure the target isn't used by another website, files already there may be overwritten.

### Backups

The **Backups** tab lists the site's backups, newest first, with a search box. **Back up now** saves the files and the database into `backups/<domain>/<timestamp>/` (`files.tar.gz` and `database.sql`) in your account's `html_data` volume. Each backup's actions menu has **Restore**, **Download files**, **Download database** and **Delete**. Restoring extracts `files.tar.gz` over the docroot, and replaces the site's database tables with `database.sql`. There's no scheduled backup, each one is started manually.

### Remove

The **Remove** tab's **Delete application** button fully uninstalls the site: drops the database and database user, deletes every file in the docroot, and removes it from Site Manager. This cannot be undone.
