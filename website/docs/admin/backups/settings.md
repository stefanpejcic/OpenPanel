---
sidebar_position: 2
---

# Backup settings

*OpenAdmin > Backups > Backup settings* has the destination, schedule and retention of [Account backups](/docs/admin/backups/accounts/).

The administrator's settings are used for every account. A reseller can choose between **Use the administrator's settings** and **Use my own settings**, which are then used for the reseller's accounts.

If the server had a destination in [User backups (old)](/docs/admin/backups/user/), its settings are copied here once, when the server is updated. They are turned off. Check them, then click **Turn on and save**.

![Backup settings with an S3 destination and the Test the connection button](/img/openadmin-screenshots/backups/accounts-settings.png#gh-light-mode-only)
![Backup settings with an S3 destination and the Test the connection button](/img/openadmin-screenshots/backups/accounts-settings_dark.png#gh-dark-mode-only)

## Destination

| Destination | What you need |
|---|---|
| **S3** | Bucket, access key and secret key. For other storage than AWS, also the address of the server. |
| **SFTP** | Server, user and folder. Logs in with an SSH key only. |
| **WebDAV** | Address, user and password. |
| **Azure Blob Storage** | Storage account, container and its key or connection string. |
| **Backblaze B2** | Bucket, key ID and application key. |
| **Google Cloud Storage** | Bucket and the JSON key of a service account. |
| **Dropbox** | App key, app secret and refresh token. |
| **Folder on this server** | Path. Only for administrators. Use it for a mounted disk or network storage: backups on the server's own disk are lost together with the server. |

Click **Test the connection** before you save. Backups are encrypted before they leave the server.

### SFTP key

1. Fill in the server, user and folder.
2. Click **Show the public key** and add the key to `~/.ssh/authorized_keys` on the backup server.
3. Or click **Install it for me** and enter the password of the backup server. It's used once to add the key and is not stored.

The server's own host key is saved too, so backups never go to another server that took the address.

Settings copied from a server that used a password can't be turned on until the key is set up.

## Schedule

Every few hours, every day, week or month, or a cron schedule. The time is the server's. When accounts are due together, they're backed up a few at a time.

When the schedule is off, only backups you start by hand are made.

## How long to keep

- **The last days**: 14 by default.
- **A number of backups**
- **Some of every period**: for example 7 daily, 4 weekly and 6 monthly.
- **Everything**

Older backups are deleted after a good new one. When backups fail, the old ones stay.

## What to back up

Website files, databases, mailboxes, DNS zones, web server settings of domains and cron jobs. A restore can only bring back what is ticked here.

Under **Leave out** you can add patterns like `*.log` or `cache`, one on a line.

## Messages

Get a message when a backup fails, or after every backup, over Discord, Slack, Telegram, ntfy, Gotify, email (`smtp://`) or a web address.

## Advanced settings

- **Skip a backup when nothing changed**
- **Clean-up and checks**: how often unused space is freed and how often the backups are checked. Both are every 7 days by default.
- **Limits**: upload and download speed, CPU cores and memory for one backup, and how many accounts are backed up at the same time. **Let websites go first** gives backups the lowest priority.

## Encryption keys

**Download all keys** saves the keys of all accounts in one file. If this server is lost, you need it to restore the backups on a new one. Anyone with the file and access to the storage can read the backups, so keep it in a password manager.
