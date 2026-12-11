---
sidebar_position: 7.5
---

# Migrate Emails

The **Migrate emails** page copies all folders and messages from an email account on another server (cPanel, Plesk, DirectAdmin, Gmail, Outlook or any other IMAP server) into one of your email accounts on OpenPanel.

The migration runs in the background with [imapsync](https://imapsync.lamiral.info/), so you can close the page while it works. Nothing is deleted on the old server, and messages that were already copied are skipped, so you can run the same migration again, for example right before you switch the domain's MX records.

## Before you start

* Create the email account you want to migrate into under [**Email > Accounts**](/docs/panel/emails/new/). You need its password.
* Get the IMAP server, username and password of the old account from your old provider. For Gmail, Outlook and other providers with two-factor login, create an **app password** and use it instead of your normal password.

## Starting a migration

1. Go to **Email > Migrate**.
2. In step 1, **Source server**, enter the old server's details, or click one of the **Quick fill** buttons (Gmail, Outlook / Microsoft 365, Yahoo, iCloud) to fill in the server, then click **Next**:

   | Field | Description |
   |---|---|
   | **IMAP server** | Hostname or IP address of the old server, e.g. `imap.gmail.com` or `mail.oldhost.com`. |
   | **Security** | `SSL/TLS` (port 993), `STARTTLS` (port 143) or `None`. Use SSL/TLS unless the old server doesn't support it. |
   | **Port** | Changes with **Security**, set it by hand only if the old server uses a different port. |
   | **Username** | Usually the full email address. |
   | **Password** | The password, or the app password, of the old account. |

3. In step 2, **Destination account**, select your email account on this server, enter its **Account password** and click **Next**.
4. Leave **Skip Spam, Junk and Trash folders** checked unless you want those copied too.
5. In step 3, **Test and start**, click **Test connection**. It logs in to both servers and shows whether each login worked, without copying anything.
6. Click **Start migration**.

![Step 1 of the Migrate wizard with the Quick fill buttons and the source server, security, port, username and password fields](/img/openpanel-screenshots/emails/migrate-form.png#gh-light-mode-only)
![Step 1 of the Migrate wizard with the Quick fill buttons and the source server, security, port, username and password fields](/img/openpanel-screenshots/emails/migrate-form_dark.png#gh-dark-mode-only)

:::info
The source server can't be a private or reserved address (e.g. `192.168.x.x` or `10.x.x.x`). To migrate from a server on a private network, ask your hosting provider.
:::

## Following the progress

While a migration runs, the page shows its log as it is written, and the form is hidden. Only one migration can run at a time for your account, so start the next one when this one is done.

Click **Cancel** and confirm with **Stop migration** to stop it. Messages copied until then stay in the destination account, and running the migration again continues where it stopped.

![Migration in progress with the live imapsync log and the Cancel button](/img/openpanel-screenshots/emails/migrate-running.png#gh-light-mode-only)
![Migration in progress with the live imapsync log and the Cancel button](/img/openpanel-screenshots/emails/migrate-running_dark.png#gh-dark-mode-only)

## Recent migrations

**Recent migrations** lists your last 10 migrations with the source and destination, and whether each one **Completed**, **Failed** or was **Cancelled**. Click **View log** to see the full log, for example to find which login failed or which messages couldn't be copied.

![Recent migrations table with a completed migration and its log](/img/openpanel-screenshots/emails/migrate-history.png#gh-light-mode-only)
![Recent migrations table with a completed migration and its log](/img/openpanel-screenshots/emails/migrate-history_dark.png#gh-dark-mode-only)

A finished migration shows what went wrong in plain words. Common reasons for a failed migration:

* *Login to the source server failed* or *Login to the destination account failed*: check the username and password, and use an app password for Gmail and Outlook.
* *Could not connect to the source server*: check the IMAP server, security and port, and that the old server allows IMAP access. *The SSL/TLS connection failed* means another **Security** option is needed.
* *The destination account is full*: raise its quota under **Email > Accounts** and run the migration again.
* *Messages were bigger than this server's limit*: those messages were not copied, the rest were.

## For administrators

The page is available when the `email_migrate` module is enabled under **OpenAdmin > Settings > Modules** and is in the user's [feature set](/docs/admin/plans/feature-manager/). These optional `openpanel.config` settings change how migrations run:

* `imapsync_max_jobs` (default `10`): migrations running at once on the whole server.
* `imapsync_timeout_hours` (default `24`): a migration is stopped after this many hours.
* `imapsync_memory` and `imapsync_cpus` (default `512m` and `1`): limits for each migration container.
* `imapsync_starts_per_hour` and `imapsync_tests_per_hour` (default `10` and `30`): per user.
* `imapsync_allow_private` (default `no`): set to `yes` to allow private source addresses.
* `imapsync_host`, `imapsync_port` and `imapsync_security`: where the destination mailbox is reached. By default that's the user's IP, on port 993 with SSL when it is open, otherwise on port 143.
* `imapsync_image` (default `docker.io/gilleslamiral/imapsync:latest`): the imapsync image.

Each migration runs as an `imapsync` container under the user's account and is removed when it finishes. Logs are kept in `/home/<username>/imapsync/`.
