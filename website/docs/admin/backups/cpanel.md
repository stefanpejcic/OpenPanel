---
sidebar_position: 3
---

# Import cPanel account

Use **Backups > Import Account** (Enterprise) to create an OpenPanel account from a cPanel, CyberPanel, DirectAdmin or OpenPanel backup. On the import page, select the backup file and choose the backup type (**OpenPanel**, **cPanel**, **CyberPanel** or **DirectAdmin**) before starting the import.

![Account Imports page with the import logs and the Import Account button](/img/openadmin-screenshots/advanced/cpanel-page.png#gh-light-mode-only)
![Account Imports page with the import logs and the Import Account button](/img/openadmin-screenshots/advanced/cpanel-page_dark.png#gh-dark-mode-only)

:::info
This menu item is only available with an **Enterprise** license. A **View logs** button on the same page links to the account import history.
:::

Instead of picking a backup that's already on the server you can upload one: choose the `.tar.gz` file under **Backup file**, click **Upload** and it's selected once the upload finishes. Administrators can also upload DirectAdmin's `.tar.zst` and plain `.tar` backups, resellers `.tar.gz` only. Uploads are saved to `/home/reseller_imports/<your username>/`.

### DirectAdmin backups

DirectAdmin backups are imported with [DirectAdmin-to-OpenPanel](https://github.com/stefanpejcic/DirectAdmin-to-OpenPanel), the same way as cPanel and CyberPanel backups. The file picker lists DirectAdmin's backup names (`user.<creator>.<user>.tar.gz`, `.tar.zst` or `.tar`, and `backup-*.tar.gz` from DirectAdmin's own Create Backup page). The **DirectAdmin options** section has two optional fields:

- **New username**: leave it empty to keep the DirectAdmin username. Needed when that name isn't allowed on OpenPanel, like `admin`, or is already taken.
- **PHP versions**: the old server's PHP versions in DirectAdmin's order (`php1_release`, `php2_release` in `custombuild/options.conf`), for example `8.3,7.4`. The backup only says which of them each domain used, so domains on a version that isn't listed get the server's default PHP.

The import log lists anything the importer couldn't bring over.

### Imports by resellers

Resellers can import **OpenPanel** backups too, cPanel, CyberPanel and DirectAdmin imports are only available to administrators.

- A reseller can only restore backups they uploaded themselves.
- The restored account belongs to the reseller and counts toward their limits: the import is refused when the reseller has reached Max Accounts or Max Disk Usage, or when the plan from the backup doesn't exist on this server or isn't assigned to the reseller.
- An existing account is never overwritten.
- Resellers only see the logs of their own imports.

For detailed instructions, see the [Import cPanel backup guide](https://openpanel.com/docs/articles/transfers/import-cpanel-backup-to-openpanel/)

![Import Account from backup form opened from the Import Account button](/img/openadmin-screenshots/advanced/cpanel-form.png#gh-light-mode-only)
![Import Account from backup form opened from the Import Account button](/img/openadmin-screenshots/advanced/cpanel-form_dark.png#gh-dark-mode-only)
