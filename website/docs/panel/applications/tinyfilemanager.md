---
sidebar_position: 18
---

# TinyFileManager

Install and manage [TinyFileManager](https://github.com/prasathmani/tinyfilemanager) in an existing domain. This installs a standalone, password-protected, web-based file manager as a regular PHP application into a domain's docroot, a separate tool visitors log into at the site's own URL, which is entirely distinct from OpenPanel's own built-in [File Manager](/docs/panel/files/) used for browsing your hosting account's files from inside the panel. TinyFileManager is a single PHP file with no database, no CLI installer, no versioning, and no update mechanism upstream, so this manager is deliberately minimal: no dedicated sidebar page, no cloning, no scanning for existing installs, no hardening rules, no maintenance mode, no admin auto-login, and no cache to clear.

---

## Install TinyFileManager

Navigate to **OpenPanel > Websites > Install app** and click **Install TinyFileManager**.

![Install TinyFileManager form with the site details, domain and location, and admin credentials](/img/openpanel-screenshots/applications/tinyfilemanager-form.png#gh-light-mode-only)
![Install TinyFileManager form with the site details, domain and location, and admin credentials](/img/openpanel-screenshots/applications/tinyfilemanager-form_dark.png#gh-dark-mode-only)

On the install page, configure:

* **Domain** – The domain (and optional subfolder) to install into. Leave the subfolder blank to install at the domain root.
* **Admin username / password** – The login TinyFileManager itself will prompt for when the site is visited.

Behind the scenes, this downloads `tinyfilemanager.php` from the project's master branch (there are no tagged releases upstream, so it always installs current master), hashes the provided admin password with PHP's own `password_hash()` run inside the domain's own PHP container (guaranteeing a hash format that container's `password_verify()` call will accept), and rewrites the file's default sample `$auth_users` array down to just the one admin account provided. Progress is streamed live as each step completes.

## Manage a TinyFileManager installation

Every TinyFileManager install shows up on the general **Site manager** page (`/sites`) alongside your other websites. Click **Manage** on a TinyFileManager site to open its overview page:

* **Screenshot** and **TinyFileManager / PHP / Created** status cards. TinyFileManager always reports as "main" since there is no real versioning upstream.
* **Files** – Docroot path, a File Manager shortcut, and live folder size. There is no Database card, TinyFileManager has no database.
* **PHP version** – Editable for root-level installs; subdirectory installs inherit the domain's PHP version.
* **Setup** – A reminder that TinyFileManager is ready to use immediately, log in with the admin credentials set at install time, with a link to open the site.

### Backups

The **Backups** tab lists the site's backups, newest first, with a search box. **Back up now** saves the files into `backups/<domain>/<timestamp>/` (`files.tar.gz`) in your account's `html_data` volume. Each backup's actions menu has **Restore**, **Download files** and **Delete**. Restoring extracts `files.tar.gz` over the docroot. There's no scheduled backup, each one is started manually. There's no database.

### Remove

The **Remove** tab's **Delete application** button fully uninstalls the site: deletes `tinyfilemanager.php` and removes it from Site Manager. This cannot be undone.
