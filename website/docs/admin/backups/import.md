---
sidebar_position: 3
---

# Import account

Use **Backups > Import Account** (Enterprise) to create an OpenPanel account from a backup made on another server. Supported backups:

| Backup type | Backup file | Package | Who can import |
|---|---|---|---|
| **OpenPanel** | `<user>_<date>_<time>.tar.gz` | taken from the backup | administrators and resellers |
| **cPanel** | `cpmove-<user>.tar.gz` or `backup-*.tar.gz` | required | administrators |
| **CyberPanel** | `backup-*.tar.gz` | required | administrators |
| **DirectAdmin** | `user.<creator>.<user>.tar.gz`, `.tar.zst` or `.tar`, and `backup-*.tar.gz` | required | administrators |

![Account Imports page with the import logs and the Import Account button](/img/openadmin-screenshots/advanced/cpanel-page.png#gh-light-mode-only)
![Account Imports page with the import logs and the Import Account button](/img/openadmin-screenshots/advanced/cpanel-page_dark.png#gh-dark-mode-only)

:::info
This menu item is only available with an **Enterprise** license. A **View logs** button on the same page links to the account import history.
:::

## Import a backup

1. Click **Import Account**.
2. Choose the **Backup type**: the panel the backup was made with.
3. Select the **Backup file**, or upload one.
4. For cPanel, CyberPanel and DirectAdmin backups, select the **Package** for the new account. It sets the account's disk, CPU and memory, and how many domains, sites and mailboxes it can have. OpenPanel backups use the plan saved in the backup.
5. Click **Import from backup**.

The import runs in the background. Its log is listed on the **Account imports** page with the status *Running*, *Completed* or *Failed*, and lists anything the importer couldn't bring over.

![Import Account from backup form opened from the Import Account button](/img/openadmin-screenshots/advanced/cpanel-form.png#gh-light-mode-only)
![Import Account from backup form opened from the Import Account button](/img/openadmin-screenshots/advanced/cpanel-form_dark.png#gh-dark-mode-only)

### Backup file

The file picker lists backups in `/`, `/home` and `/root` whose names match the table above, and the ones you uploaded.

To upload a backup instead, choose the file under **Backup file**, click **Upload** and it's selected once the upload finishes. Administrators can upload `.tar.gz`, and for DirectAdmin also `.tar.zst` and plain `.tar` backups. Resellers can upload `.tar.gz` only. Uploads are saved to `/home/reseller_imports/<your username>/`.

## OpenPanel backups

Restores an account from a backup made on another OpenPanel server, with the username and plan from the backup. An existing account is never overwritten.

To move an account from another OpenPanel server without downloading a backup first, see [Transfer an OpenPanel account to another server](/docs/articles/transfers/transfer-openpanel-account-to-another-server/).

## cPanel and CyberPanel backups

Imported with [cPanel-to-OpenPanel](https://github.com/stefanpejcic/cPanel-to-OpenPanel) and [CyberPanel-to-OpenPanel](https://github.com/stefanpejcic/CyberPanel-to-OpenPanel). The importer is downloaded again for each import, so it's always the latest version.

From a CyberPanel backup, domains, files, databases with their users and paid SSL certificates are imported. The account's name is the website's system user on the old server, read from the backup, so websites with the same CyberPanel owner come in as separate accounts. CyberPanel passwords can't be imported, so set a new password for the account after the import.

For detailed instructions, see the [Import cPanel backup guide](/docs/articles/transfers/import-cpanel-backup-to-openpanel/).

## DirectAdmin backups

Imported with [DirectAdmin-to-OpenPanel](https://github.com/stefanpejcic/DirectAdmin-to-OpenPanel), based on [the importer by caesarmind](https://github.com/caesarmind/DirectAdmin-to-OpenPanel). The **DirectAdmin options** section has two optional fields:

- **New username**: leave it empty to keep the DirectAdmin username. Needed when that name isn't allowed on OpenPanel, like `admin`, or is already taken.
- **PHP versions**: the old server's PHP versions in DirectAdmin's order (`php1_release`, `php2_release` in `custombuild/options.conf`), for example `8.3,7.4`. The backup only says which of them each domain used, so domains on a version that isn't listed get the server's default PHP.

## Imports by resellers

Resellers can import **OpenPanel** backups. cPanel, CyberPanel and DirectAdmin imports are only available to administrators.

- A reseller can only restore backups they uploaded themselves.
- The restored account belongs to the reseller and counts toward their limits: the import is refused when the reseller has reached Max Accounts or Max Disk Usage, or when the plan from the backup doesn't exist on this server or isn't assigned to the reseller.
- An existing account is never overwritten.
- Resellers only see the logs of their own imports.

## API

The same imports are available with `POST /api/import/<type>`, where the type is `openpanel`, `cpanel`, `cyberpanel` or `directadmin`. See [Import & Transfer](/docs/admin/api/#import--transfer) in the API reference.
