---
sidebar_position: 7
---

# Backups of all servers

[Account backups](/docs/admin/backups/accounts/) work across the whole cluster: one list, one place for the settings, and accounts can be made again on another server when theirs is lost.

Every server makes the backups of its own accounts and sends them straight to the destination, not through the master. All servers need a version with account backups. One that is older shows a notice until you update it.

## One list

**Backups > Account backups** on the master shows the accounts of every server, with a **Server** column and filter. Buttons in a row work on the server that has the account.

A server that doesn't answer is shown above the list, with the number of accounts it had.

![Account backups on the master with the accounts of every server and a notice about one that does not answer](/img/openadmin-screenshots/multi-server/backups-list.png#gh-light-mode-only)
![Account backups on the master with the accounts of every server and a notice about one that does not answer](/img/openadmin-screenshots/multi-server/backups-list_dark.png#gh-dark-mode-only)

## Same settings on every server

Under **Dashboard > Multi-server > [Sync settings](/docs/admin/multi-server/sync-settings/)** check **Account backup settings and their destination**. It's off at the start. The destination is copied with its password or key, which never shows in **Differences**.

Which accounts are backed up, their keys and the settings of resellers don't sync.

To keep other settings on one slave, add `backups:settings` to its **Pinned settings**. One setting can be pinned too, like `backups:schedule`.

## Moving an account

When you [move an account](/docs/admin/multi-server/move-accounts/), its backups go along. The new server continues where the old one stopped, so nothing is uploaded again and older backups can still be restored.

- The old server stops backing the account up once the copy is done.
- **Cancel, delete copy** gives the backups back to the old server.
- If one of the servers doesn't answer, it's tried again every 5 minutes. The reason is next to the move.
- If the new server has no account backups yet, they stay on the old one.

Backups in a **folder on the server** don't move with the account, unless both servers have the same network storage mounted in that folder.

## Recover the accounts of a lost server

The master keeps the encryption keys of the other servers, and the login of their destination. If a server is gone for good, you can make its accounts again on another one from their newest backup.

1. Turn the lost server off, or make sure it's gone. One that is only cut off from the master still makes backups.
2. On the master, open **Backups > Account backups** and click **Recover its accounts** next to the server.
3. Choose the accounts and the server to **Recover to**. For a single account you can also enter a new name.
4. Click **Recover** and type the name of the lost server.
5. When an account is **Recovered**, check its websites and point its DNS to the new server.

![Recover accounts page with the accounts of the lost server and the server to recover to](/img/openadmin-screenshots/multi-server/backups-recover.png#gh-light-mode-only)
![Recover accounts page with the accounts of the lost server and the server to recover to](/img/openadmin-screenshots/multi-server/backups-recover_dark.png#gh-dark-mode-only)

Accounts are made one after another. Only the main administrator can do this, and only while the lost server doesn't answer.

Changes made after the last backup are lost. What was left out of the backup under **What to back up** can't be brought back either.

### When the lost server comes back

The master tells it to stop the backups of the accounts that were recovered elsewhere, so two servers never write to the same backups. Delete the old copies there. A server you removed from the cluster can't be told, so don't turn it on again with its old accounts.

### What can't be recovered

- Accounts that were never backed up.
- Backups in a **folder on the lost server**. Use storage outside of the server.
- Accounts of the **master itself**, when the master is the one that's lost. Download its keys from **Backup settings > Encryption keys** and keep them off the server.

## Security

The keys and the login of the destination are on the master in `/etc/openpanel/backups/v2/kits/`, readable only by root. They open the backups of every server, so protect the master the most. They are sent only between servers of the cluster, and no page shows them.

When you [make another server the master](/docs/admin/multi-server/manage-servers/#make-another-server-the-master), it gets them too.

## From the terminal

The same can be done by hand between any two servers, with [`backups-kit`, `backups-recover`, `backups-handoff` and `backups-takeover`](/docs/opencli/backups/#another-server).
