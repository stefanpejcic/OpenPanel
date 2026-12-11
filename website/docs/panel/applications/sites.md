---
sidebar_position: 2
---

# Sites

The **Site manager** (`/sites`) lists every website on your account in one place, static sites, WordPress installs, PHP applications, Node.js/Bun/Python/Ruby/Java/.NET applications, domains pointed to a [Docker container](/docs/panel/containers/#pointing-a-domain-to-a-container), and sites created via other installers (Drupal, Joomla, OpenCart, etc.), grouped by type.

To create a new site, click **New website**, which opens the [Auto Installer](/docs/panel/applications/autoinstaller/).

## Table

Each row shows:

- **Type** – The site's application/framework (WordPress, static HTML, Node.js, Drupal, etc.).
- **Site name** – Domain (or subfolder) the site is installed on, with its favicon.
- **Created** – Date the site was added to Site Manager.
- **Version** – The installed application version, when applicable. If a newer version is available upstream, an **Update available** badge appears next to it (checked for WordPress, Drupal, Joomla, OpenCart, Nextcloud, PrestaShop, Matomo, Moodle and MediaWiki sites).
- **Speed** – The site's Google PageSpeed scores for mobile and desktop, with details on hover and a link to PageSpeed Insights. Scores need a Google PageSpeed API key: click the speed icon to create `pagespeed_api_key.txt` in File Manager and paste your key into it.
- **Actions** – Per-row buttons, shown depending on the site type:
  - **Login as admin** – One-click login to the application's admin area (WordPress sites).
  - **Manage** (files icon) – Opens the domain's files in [File Manager](/docs/panel/files/).
  - **Manage** (site icon) – Opens the site's management page (the deeper per-site tabs, e.g. the [WordPress Manager](/docs/panel/applications/wordpress/#site-manager) tabs for WordPress sites), or the [Website Builder](/docs/panel/applications/builder/) editor for builder sites.
  - **Clone** – Copies the site's files and database to another domain.
  - **Backups** – Jumps to the site's backup tab.
  - **Delete** – Removes the site.

  For **Docker containers** sites, **Manage** opens the container's **Edit** page and **Delete** deletes the container, which also removes its reverse proxy from the domain.

![Site Manager listing websites grouped by type with their version, creation date and PageSpeed scores](/img/openpanel-screenshots/applications/sites-list.png#gh-light-mode-only)
![Site Manager listing websites grouped by type with their version, creation date and PageSpeed scores](/img/openpanel-screenshots/applications/sites-list_dark.png#gh-dark-mode-only)

Use the search box and the column sort headers (Type, Site name, Created, Version) to organize the list.

## Scanning for Existing Installations

If an application was installed manually (outside Site Manager), click **Scan** to detect it. The scan looks for installation files across every supported application type on disk, repairs the database host in the detected config if it's empty, `localhost` or `127.0.0.1` (it becomes `localhost`, which PHP reaches through the MySQL socket, or the database container name on older accounts that don't have the socket yet), verifies the database connection, and imports every CMS installation it recognises as a new Site Manager entry right away.

Other PHP and static HTML sites it finds on disk are listed under **These sites are on disk but not in Site Manager**: tick the ones you want and click **Add selected**. They don't count towards your plan's website limit, and the next scan offers the ones you skipped again.

![Scan button in Site Manager and the confirmation box that explains the scan, with Start Scan and Cancel buttons](/img/openpanel-screenshots/applications/sites-scan.png#gh-light-mode-only)
![Scan button in Site Manager and the confirmation box that explains the scan, with Start Scan and Cancel buttons](/img/openpanel-screenshots/applications/sites-scan_dark.png#gh-dark-mode-only)

## Bulk Actions

Select multiple sites using the checkboxes to:

- **Update** – Update the selected sites to the latest available version (where supported).
- **Back up** – Create a backup of each selected site.
- **Detach** – Remove the sites from Site Manager only. Files and databases are left untouched.
- **Delete** – Permanently remove the selected sites, including their files and databases.

Each bulk action asks for confirmation before running.

![Site Manager with one site selected and the bulk action bar with Update, Backup, Detach and Delete buttons](/img/openpanel-screenshots/applications/sites-bulk.png#gh-light-mode-only)
![Site Manager with one site selected and the bulk action bar with Update, Backup, Detach and Delete buttons](/img/openpanel-screenshots/applications/sites-bulk_dark.png#gh-dark-mode-only)
