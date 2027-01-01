---
sidebar_position: 1
---

# Account backups

*OpenAdmin > Backups > Account backups* shows the backups the server makes of every account. Only what changed since the last backup is uploaded, so a daily backup of a large account takes little time and space.

Administrators see all accounts, resellers only their own. Where backups go, when they are made and how long they are kept is set in [Backup settings](/docs/admin/backups/settings/).

![Account backups with the state, last good backup, number and size of the backups of each account](/img/openadmin-screenshots/backups/accounts-list.png#gh-light-mode-only)
![Account backups with the state, last good backup, number and size of the backups of each account](/img/openadmin-screenshots/backups/accounts-list_dark.png#gh-dark-mode-only)

## Turn on backups for an account

1. Save and turn on the [Backup settings](/docs/admin/backups/settings/).
2. Open **Account backups** and click **Turn on** next to the account. To do it for more accounts at once, select them and choose the action above the table.
3. Click **Back up now**, or wait for the schedule.

Accounts created while the settings are on are backed up from the start.

### Accounts that have the old backups

An account on [User backups (old)](/docs/admin/backups/user/) stays there until you click **Turn on** for it. The old backups keep running until the first new one is finished and checked, then they stop for that account. The old archives are not deleted, the user can still restore from them.

If you turn the new backups off, the old ones continue.

## What you see in the list

- the state: on, paused, running, failed or off,
- the time of the last good backup,
- the number of backups and the space they take,
- whose settings are used, the administrator's or the reseller's.

## Backups of one account

Click **Open** to see the backups of an account. Each one shows its time, what it has in it, its size and how much was added to the storage.

![Backups of one account with their size, what was added and the Restore button](/img/openadmin-screenshots/backups/accounts-one.png#gh-light-mode-only)
![Backups of one account with their size, what was added and the Restore button](/img/openadmin-screenshots/backups/accounts-one_dark.png#gh-dark-mode-only)

**Restore** opens the backup, where you can:

- browse the website files and restore or download a file or a folder,
- restore or download one database, mailbox or DNS zone,
- restore the web server settings of a domain or the cron jobs,
- restore everything.

![A backup opened on the Files tab, with tabs for databases, mailboxes, DNS zones, web server and cron jobs](/img/openadmin-screenshots/backups/accounts-restore.png#gh-light-mode-only)
![A backup opened on the Files tab, with tabs for databases, mailboxes, DNS zones, web server and cron jobs](/img/openadmin-screenshots/backups/accounts-restore_dark.png#gh-dark-mode-only)

There are two ways to restore files:

- **Put back what is in the backup**: files added after the backup stay.
- **Make it exactly like the backup**: anything added after the backup is deleted.

A backup marked **Incomplete** is missing at least one database. The reason is in **History**. Use another backup for the databases.

### Storage

The **Storage** tab has the work the server also does by itself:

| Button | What it does |
|---|---|
| **Check now** | Reads a part of the backups to see if they are damaged. |
| **Clean up now** | Deletes backups past their time and frees the space they took. |
| **Read again** | Reads the list from the storage, when backups are missing from it. |
| **Unlock** | Removes the lock that a backup leaves when it's cut off. Use it only when nothing is running for the account. |
| **Download the key** | Saves the encryption key of this account. |

## Encryption keys

Every account has its own key, and the backups can't be opened without it. The keys are only on the server, in `/etc/openpanel/backups/keys/`.

:::warning Keep a copy of the keys
If you lose the server and have no copy of the keys, nobody can open the backups. Download them from **Backup settings > Encryption keys** and keep the file in a password manager. Download it again after you add accounts.
:::

## More servers

On the master of a [Multi-server](/docs/admin/multi-server/account-backups/) cluster the list has the accounts of all servers, and the accounts of a lost server can be made again on another one.

## From the terminal

Everything on this page can also be done with [`opencli backups-…`](/docs/opencli/backups/).
