---
sidebar_position: 1
---

# Backups made by the server

When your hosting provider backs up your account, the **Backups** page lists those backups. You don't have to set anything up: the destination, schedule and how long backups are kept are up to your provider.

Each backup shows its time, what is in it and its size. Choose a date or **Type** above the list to find the right one.

![Backups page with the date and type filter and the list of backups, newest first](/img/openpanel-screenshots/files/server-backups_list.png#gh-light-mode-only)
![Backups page with the date and type filter and the list of backups, newest first](/img/openpanel-screenshots/files/server-backups_list_dark.png#gh-dark-mode-only)

A backup marked **Incomplete** is missing some of your data, because it couldn't be read when the backup was made. Open it to check that what you need is there.

## Look inside a backup

Click a backup to open it. The tabs show what it has: website files, domains, databases, mailboxes, DNS zones and cron jobs. You only see what your plan includes.

![A backup opened on the Files tab with its folders and the Restore all button](/img/openpanel-screenshots/files/server-backups_view.png#gh-light-mode-only)
![A backup opened on the Files tab with its folders and the Restore all button](/img/openpanel-screenshots/files/server-backups_view_dark.png#gh-dark-mode-only)

Click the download icon to save a file, folder, database, mailbox or DNS zone to your computer.

## Restore

Select what you need and click **Restore selected**, or use **Restore all** for the whole backup.

For website files, choose how to restore:

- **Overwrite, newer files stay**: files from the backup replace the ones you have. Files added since then are kept.
- **Make it exactly as it was**: files added since the backup are deleted. Your current files are backed up first.

What happens to the rest:

| | After a restore |
|---|---|
| **Databases** | Go back to how they were. Anything added since the backup is lost. |
| **Mailboxes** | Emails from the backup come back, newer emails stay. |
| **Domains** | Web server settings go back to how they were. |
| **DNS zones** | Records go back to how they were. |
| **Cron jobs** | Your current cron jobs are replaced. |

The restore runs on the server, so you can leave the page. The **Restore logs** tab shows what was restored and when. If a backup is running, the restore waits for it to finish. Restores that wait are in a queue and you can remove them, or stop the one that is running. Whatever was restored until then stays.

## Older archives

If you had [backups you set up yourself](/docs/panel/backups/) before, click **Find older backups** to list those archives too. You can restore from them the same way.
