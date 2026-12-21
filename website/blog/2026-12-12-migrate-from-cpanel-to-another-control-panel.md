---
title: "How to Migrate from cPanel to Another Control Panel Without Downtime"
description: "Step-by-step guide to migrating websites, databases, email and DNS from cPanel to another control panel with almost no downtime: full cPanel backups, lowering DNS TTL, importing accounts, testing with a hosts file and switching DNS."
slug: migrate-from-cpanel-to-another-control-panel
authors: stefanpejcic
tags: [cPanel, cPanel alternative, Migration, WHM, DNS, OpenPanel, Tutorial]
hide_table_of_contents: false
---

**Short answer:** to migrate from cPanel to another control panel without downtime, set up the new server first, lower the TTL of your DNS records a day ahead, create a full cPanel backup of each account, import the backups on the new server, test every site through your hosts file, and only then point DNS to the new server. Keep the old cPanel server running for a few days until all traffic and email have moved over, and after 24 hours of real traffic, apply the PHP and MySQL tuning suggestions in the new panel.

This guide walks through each step, with what to check so nothing gets lost on the way: websites, databases, email, DNS zones, SSL certificates and cron jobs.

<!-- truncate -->

## What you need before you start

| | Why |
|---|---|
| Root or WHM access to the cPanel server | To create full account backups. A cPanel user login is enough for one account. |
| A new server with the new panel installed | A clean VPS or dedicated server, so both servers run side by side during the move. |
| Enough disk space on both servers | A full backup is about the size of the account, and the import needs room to unpack it. |
| Access to your DNS or domain registrar | To lower the TTL and switch the records at the end. |
| A list of what runs on each account | Sites, mailboxes, cron jobs, Node.js or Python apps, anything set up by hand. |

The examples use [OpenPanel](/) as the new panel, since it imports cPanel backups directly. The order of the steps is the same for any panel.

## What moves over, and what doesn't

A cPanel full backup (`cpmove-username.tar.gz` or `backup-...tar.gz`) holds almost everything that belongs to an account. The [OpenPanel cPanel importer](/docs/admin/backups/import/) reads it and recreates the account:

| Data | Imported |
|---|---|
| Primary domain, addon domains, aliases (parked domains) and subdomains | Yes |
| DNS zones | Yes |
| Website files | Yes |
| MySQL and PostgreSQL databases, users and grants, remote MySQL access | Yes |
| Email accounts (with the same passwords) and all messages in the mailboxes | Yes |
| FTP accounts | Yes |
| Cron jobs | Yes |
| SSL certificates | Paid certificates are copied. AutoSSL, Let's Encrypt and expired certificates are skipped, and a new free one is issued once DNS points to the new server. |
| PHP version from the CloudLinux PHP Selector | Yes |
| WordPress sites installed with WP Toolkit or Softaculous | Yes |
| Account password, locale, notification preferences, creation date | Yes |
| Node.js and Python apps | No, recreate them by hand |
| Server-wide settings (EasyApache modules, custom Apache includes, WHM hooks, firewall rules) | No, they are not part of an account backup |

Make a note of anything in the last two rows before you start.

## Step 1: Install the new panel on a new server

Don't install the new panel on the cPanel server. Use a second server, so the old one keeps serving your sites until the very end. That is what makes a migration with no downtime possible.

To install OpenPanel on a fresh Ubuntu, Debian, AlmaLinux or Rocky Linux server, run:

```bash
bash <(curl -sSL https://openpanel.org)
```

The [install page](/install/) lets you choose options like the web server and database, and the [system requirements](/docs/articles/install-update/system-requirements/) page shows how much RAM and disk you need for the number of accounts you are moving.

## Step 2: Create hosting plans that match your cPanel packages

Every imported account is assigned a hosting plan, so create the plans before you import. Open your packages in WHM under **Packages > Edit a Package** and create a plan with the same limits in OpenAdmin under [Plans > Create a plan](/docs/admin/plans/hosting_plans/#create-a-plan): disk, domains, databases, email accounts and so on.

OpenPanel plans also set CPU and RAM for each account, which cPanel only does with CloudLinux. Start with generous limits; you can [change the plan](/docs/admin/accounts/users/#change-package) of any account later.

From the terminal, the same is one command per plan:

```bash
opencli plan-create name="Standard plan" description="Migrated from cPanel" emails=100 ftp=10 domains=20 websites=10 disk=50 inodes=500000 databases=20 cpu=2 ram=2 bandwidth=100 feature_set=default max_email_quota=2G max_hourly_email=500
```

## Step 3: Lower the DNS TTL a day before the switch

The TTL (time to live) tells resolvers how long to cache a DNS record. Many zones use 14400 seconds (4 hours) or even 86400 (24 hours). If you switch an A record while the TTL is 24 hours, some visitors keep reaching the old server for up to a day.

At least 24 hours before the switch, lower the TTL of the `A`, `AAAA` and `MX` records to **300 seconds** (5 minutes), wherever your DNS is hosted:

- **DNS on the cPanel server**: in WHM, **DNS Functions > Edit DNS Zone**, or in cPanel, **Zone Editor**.
- **External DNS** (Cloudflare, your registrar): change it in their dashboard. Proxied Cloudflare records already have a short TTL.

Wait for the old TTL to pass before the switch. After the migration you can raise it again.

## Step 4: Create a full backup of each cPanel account

A full backup is one archive with the home directory, databases, email, DNS zones and account settings.

**From WHM**, as root on the cPanel server, the fastest way is `pkgacct`. It writes `cpmove-username.tar.gz` to the folder you give it:

```bash
/scripts/pkgacct username /home/migration
```

To back up every account in one go:

```bash
mkdir -p /home/migration
for user in $(ls /var/cpanel/users); do
    /scripts/pkgacct "$user" /home/migration
done
```

**From cPanel**, as the account owner, go to **Files > Backup** (or **Backup Wizard**), choose **Download a Full Account Backup**, select **Home Directory** as the destination and wait for the email that says the backup is ready.

If the server uses JetBackup, you can also download a full account backup from the JetBackup interface.

## Step 5: Copy the backups to the new server

Copy the archives straight from server to server with `rsync`, so you don't have to download and upload gigabytes through your own computer. Run this on the cPanel server:

```bash
rsync -avP /home/migration/ root@new-server.example.com:/root/cpanel-backups/
```

For a single small account you can also upload the file in the next step from the browser.

## Step 6: Import the accounts

In OpenAdmin, go to **Backups > Import Account**:

![Account Imports page with the import logs and the Import Account button](/img/openadmin-screenshots/advanced/cpanel-page.png#gh-light-mode-only)
![Account Imports page with the import logs and the Import Account button](/img/openadmin-screenshots/advanced/cpanel-page_dark.png#gh-dark-mode-only)

Click **Import Account**, pick the backup file from the server (or upload a `.tar.gz`), set the backup type to **cPanel**, choose the plan from Step 2 and start the import:

![Import Account from backup form opened from the Import Account button](/img/openadmin-screenshots/advanced/cpanel-form.png#gh-light-mode-only)
![Import Account from backup form opened from the Import Account button](/img/openadmin-screenshots/advanced/cpanel-form_dark.png#gh-dark-mode-only)

The import runs in the background, and the page shows its log. The log also lists anything the importer couldn't bring over, so read it to the end for every account. Importing accounts is part of [OpenPanel Enterprise](/enterprise/), and the same page imports DirectAdmin and CyberPanel backups too.

The importer is open source ([cPanel-to-OpenPanel on GitHub](https://github.com/stefanpejcic/cPanel-to-OpenPanel)). It has a `--dry-run` option that unpacks a backup and shows what it found without creating the account, which is useful to check a large or unusual account first.

:::tip Rather have us do it?
With an annual Enterprise license, [our team migrates up to 20 accounts and 500 GB for free](/migrations/), from cPanel, Plesk, DirectAdmin or CyberPanel.
:::

## Step 7: Test every site before you touch DNS

Now the sites exist on both servers, and DNS still points to the old one. To see the new copy, point your own computer to the new server with a hosts file entry. Nobody else is affected.

Add a line with the new server's IP and the domain:

```text
203.0.113.10  example.com www.example.com
```

The hosts file is in:

- **Linux and macOS**: `/etc/hosts`
- **Windows**: `C:\Windows\System32\drivers\etc\hosts` (open Notepad as administrator)

Then open the site in a private browser window and check it carefully:

- Pages, images and the admin area load, and you can log in.
- Forms, the shop checkout and anything else that writes to the database work.
- PHP version and extensions are right. If the site needs a different version, change it per domain on the [PHP page](/docs/panel/php/domains/) of the user's panel.
- Cron jobs are listed under [Cron Jobs](/docs/panel/cronjobs/) in the user's panel.
- Email accounts exist and old messages are in the mailboxes.

To confirm you're really looking at the new server, run `ping example.com` and check the IP. Remove the hosts entry when you're done.

If a WordPress site shows *"Error establishing a database connection"* on the new server, follow [this guide](/blog/wordpress-error-establishing-database-connection). After a migration, the usual reason is a `DB_HOST`, database name or user in `wp-config.php` that only worked on the old server.

## Step 8: Sync the last changes

Between the backup and the DNS switch, the old server keeps receiving new orders, comments and email. How you handle that depends on the site:

- **Static sites and blogs that rarely change**: nothing to do, switch DNS right away.
- **Busy sites and shops**: plan a short content freeze. Take the backup and import it again for that account right before the switch, or keep it in maintenance mode on the old server while DNS changes.
- **Email**: messages that reach the old server after the backup stay in its mailboxes. Copy them with an IMAP sync tool like [imapsync](https://imapsync.lamiral.info/), or check the old mailboxes for a few days after the switch.

## Step 9: Switch DNS

Once a site works through the hosts file, switch DNS for it. You have two options:

- **Change the A records** (and `AAAA`, if you use IPv6) to the new server's IP. With the TTL at 300 seconds, visitors move over within minutes. This is the safest choice if DNS is hosted with Cloudflare or your registrar.
- **Change the nameservers** at the registrar to the new server, if the new server hosts DNS. The imported zones are already there, under [DNS](/docs/panel/domains/dns/) in the user's panel. Nameserver changes can take up to 24–48 hours, so keep the old server running.

Remember the `MX` record, and the `SPF`, `DKIM` and `DMARC` TXT records if email is moving too. A wrong SPF record after a migration is a common reason for mail landing in spam.

Once DNS points to the new server, OpenPanel requests a free Let's Encrypt certificate for each domain automatically, the first time it's opened over `https://`.

## Step 10: Fine-tune PHP and MySQL after 24 hours

Settings that suited the old server aren't always right for the new one, which has different limits and runs each account's PHP and database as its own service. The best values only show once the sites have handled real traffic, so about **24 hours after the DNS switch**, log in to each account's panel and look at two pages.

**PHP > Options**: when you open a PHP version, OpenPanel checks it in the background and shows an **Optimize PHP** banner if it finds something to improve. The suggestions are based on the memory limit of the PHP service, how many domains and WordPress sites use that version, your current settings, and errors from the PHP-FPM log, like *Allowed memory size exhausted* or *POST Content-Length exceeds the limit*. If the sites ran out of PHP workers, the banner says so.

![PHP 8.5 Options page with editable values such as memory_limit, max_execution_time and upload limits](/img/openpanel-screenshots/php/options-page.png#gh-light-mode-only)
![PHP 8.5 Options page with editable values such as memory_limit, max_execution_time and upload limits](/img/openpanel-screenshots/php/options-page_dark.png#gh-dark-mode-only)

**MySQL > Configuration**: the **Optimize database** banner suggests settings from how the database has actually been used: the memory limit of the service, how much InnoDB and MyISAM data the imported databases have, temporary tables written to disk, refused connections, idle connections and recent errors in the log. Usage counters are only taken into account after the service has run for an hour, so a day of traffic gives much better suggestions than checking right after the import.

![MySQL Configuration page with a table of settings, editable values and the Save Changes button](/img/openpanel-screenshots/mysql/configuration-page.png#gh-light-mode-only)
![MySQL Configuration page with a table of settings, editable values and the Save Changes button](/img/openpanel-screenshots/mysql/configuration-page_dark.png#gh-dark-mode-only)

On both pages, click the optimize icon (⚡) next to a setting or **Review all** in the banner. The **Confirm changes** dialog shows the old value, the new one and why it's suggested, and **Save changes** applies them and restarts the service. See [Optimize PHP](/docs/panel/php/options/#optimize-php) and [Optimize Database](/docs/panel/mysql/configuration/#optimize-database) for everything that's checked.

Open the pages again after a week or after a traffic spike. As the sites keep running, new suggestions can show up.

## Step 11: Keep the old server for a few days

Don't cancel the cPanel server the moment DNS changes. Keep it for at least 3–7 days:

- Some resolvers ignore the TTL and keep the old IP longer.
- You can still copy a file, a database or an email that was missed.
- If something goes badly wrong, switching the A record back is a five-minute rollback.

When the old server's access logs show no more real traffic, take one last full backup of everything, store it somewhere safe and cancel the server and the cPanel license.

## Migration checklist

```text
[ ] New server installed, enough disk and RAM
[ ] Hosting plans created to match cPanel packages
[ ] DNS TTL lowered to 300, 24 hours ahead
[ ] Full backup of every account (pkgacct or Backup Wizard)
[ ] Backups copied to the new server (rsync)
[ ] Accounts imported, import logs read to the end
[ ] Every site tested through the hosts file
[ ] Node.js/Python apps and server-wide settings redone by hand
[ ] Last changes synced, email copied
[ ] A/MX records or nameservers switched, SPF/DKIM/DMARC updated
[ ] After 24 hours: PHP Options and MySQL Configuration suggestions reviewed
[ ] Old server kept 3-7 days, final backup stored, then cancelled
```

## Frequently asked questions

### How long does a cPanel migration take?

For a small account, the backup and import take a few minutes. Most of the time goes into testing and waiting for DNS. A server with 10–20 typical accounts is usually done in an afternoon, and moving them in batches of 10–20 keeps larger migrations manageable.

### Can I migrate from cPanel without downtime?

Yes. Run both servers side by side, lower the DNS TTL in advance, test on the new server through your hosts file and switch DNS only when everything works. Visitors reach either the old or the new copy of the site, never an error page. Only sites that change all the time, like shops, need a short content freeze for the last sync.

### Do email passwords stay the same?

With the OpenPanel importer, yes. Email accounts are created with their existing passwords, so users don't have to change anything in their mail apps, except the server name if it pointed to the old server's hostname.

### Can I migrate a single cPanel account without root access?

Yes. A cPanel user can create a full account backup from **Files > Backup** without WHM. The import on the new server is done by its administrator.

### How do I optimize PHP and MySQL after migrating from cPanel?

Wait about 24 hours after the DNS switch, so the sites have handled real traffic. In OpenPanel, open **PHP > Options** and **MySQL > Configuration** in the user's panel: both pages suggest values based on the service's memory limit, how the sites have been used and errors in the logs, and apply them with one click.

### Do I need a cPanel license on the new server?

No. The backup is a regular `.tar.gz` archive, and the new panel reads it without cPanel. You only need the old cPanel license until you cancel the old server.

### What about migrating from Plesk, DirectAdmin or CyberPanel?

OpenPanel imports DirectAdmin and CyberPanel backups on the same Import Account page. For Plesk, and for any panel when you'd rather not do it yourself, see the [free migration service](/migrations/).

## Summary

A migration from cPanel without downtime comes down to the order of the steps: new server first, DNS TTL lowered early, full backups imported and tested through the hosts file, DNS switched last, PHP and MySQL tuned after a day of real traffic, and the old server kept until nothing reaches it anymore.

If cost is the reason you are leaving cPanel, see [why hosting operators are switching to OpenPanel](/blog/honest-cpanel-alternative-openpanel) and the [cPanel vs OpenPanel comparison](/cpanel-alternative/). Each account on OpenPanel runs in its own isolated containers, with its own web server, PHP and database service, and a cPanel backup turns into one with a single import.
