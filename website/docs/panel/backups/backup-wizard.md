---
sidebar_position: 2
---

# Backup Wizard

The **Backups > Backup wizard** page packs your whole account into one archive you can download and later use to restore your account on another server.

![Backup Wizard with the list of included items, the Generate Backup button and the existing backups](/img/openpanel-screenshots/files/backup-wizard-page.png#gh-light-mode-only)
![Backup Wizard with the list of included items, the Generate Backup button and the existing backups](/img/openpanel-screenshots/files/backup-wizard-page_dark.png#gh-dark-mode-only)

Unlike the [Backups](/docs/panel/backups/) feature, the Backup Wizard does not use a remote destination or a schedule: it creates a single local archive on demand that you download manually.

## What's Included

The generated backup archive includes:

- Home directory
- Databases
- Domains
- Websites
- Email accounts, filters, aliases
- FTP accounts
- DNS zones
- SSL certificates
- Cron jobs
- Containers and images

## Generate a Backup

Under **Back up**, click **Generate backup** to start creating a new backup. Only one backup can be created at a time: if a backup is already in progress, the button is disabled and a banner shows when it started and its current size. The page refreshes automatically once the backup completes.

## Existing Backups

The **Existing backups** table lists previously generated backups with their filename, size and creation date. Click **Download** next to a backup to download it. A backup that is still being generated shows an **In progress…** indicator instead of a download link.
