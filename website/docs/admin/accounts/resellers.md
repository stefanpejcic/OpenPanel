---
sidebar_position: 2
---

# Resellers

The **Resellers** feature allows administrators to create and manage Reseller users within OpenPanel. Resellers can act as sub-administrators, managing their own set of user accounts within the limits defined by the root administrator.

This feature is useful for hosting providers who want to delegate control to third-party resellers, while still maintaining overall control and isolation.

:::info
Resellers is an Enterprise-only feature.
:::

Resellers are managed from **Accounts > Resellers**. Reseller logins do not see this page - they instead manage their own account from **Reseller Account** at `/account`.

---

## Reseller management interface

The interface displays a table of existing reseller users with the following columns:

![Resellers page listing reseller accounts with their status, security, activity, limits and actions](/img/openadmin-screenshots/accounts/resellers-list.png#gh-light-mode-only)
![Resellers page listing reseller accounts with their status, security, activity, limits and actions](/img/openadmin-screenshots/accounts/resellers-list_dark.png#gh-dark-mode-only)

- **Username**  
  The unique identifier of the reseller user, with the name of their [Reseller Package](/docs/admin/plans/reseller_packages) below it when they're on one.

- **Status**  
  Indicates whether the reseller account is active or suspended.

- **Security**  
  A green **2FA** badge when the reseller has Two-Factor Authentication enabled and a green **Passkeys** badge when they have a passkey registered; the one that isn't set up is shown in grey. Empty when the reseller has neither.

- **Activity**  
  The last change the reseller made, linking to their [Activity Log](/docs/admin/accounts/activity), with the IP address and time of their last login below it. Hover the action to see when it happened.

- **Accounts**  
  The number of user accounts currently managed by the reseller, shown as current/maximum (for example `3/10`, or `3/∞` when there is no limit). The current count links to the reseller's users on the Users page, and the maximum links to the reseller's Edit Plans & Limits page.

- **Storage**  
  A progress bar showing how much of the reseller's disk usage allowance is currently used.

- **Hosting plans**  
  The number of hosting plans available to the reseller for assigning to their users.

Click the arrows next to a column name to sort the table by that column.

Each row also has an Edit menu with the available actions:

- **Edit plans & limits** - move the reseller to another [Reseller Package](/docs/admin/plans/reseller_packages) with **Apply package**, or set their Max Accounts, Max Disk Usage (in blocks), and the hosting plans they're allowed to assign to their users by hand. Limits set by hand are replaced when the reseller's package is edited or another package is applied.
- **Rename** - change the reseller's username.
- **Change password** - set a new password for the reseller.
- **Activity Log** - open the reseller's [Activity Log](/docs/admin/accounts/activity).
- **Disable 2FA** / **Disable passkeys** - shown only when enabled for that reseller; lets the Super Admin remove it.
- **Suspend** / **Unsuspend** - temporarily disable the reseller's access.
- **Delete** - permanently remove the reseller account.

To create a new reseller, click **Create New**, set a username and password, optionally pick a **Reseller Package**, and click **Create**. The package's limits are applied to the new reseller. Without a package, or before any packages exist, the reseller gets the default limits from `/etc/openpanel/openadmin/config/reseller_template.json`.

Resellers can be turned off for the whole server with the **Disable resellers** button next to **Create New**, and turned back on with **Enable resellers**. While reseller accounts exist the **Disable resellers** button is greyed out, hover it to see how many reseller accounts have to be deleted first.

---

Reseller users have access only to the features and account management tools assigned to them by the root administrator. They cannot exceed the limits defined in their reseller settings (Max Accounts, Max Disk Usage, and the Hosting Plans made available to them), see [How limits are enforced](/docs/admin/plans/reseller_packages#how-limits-are-enforced).

Resellers can create their own hosting plans and edit or delete them. Plans you assign to a reseller can only be given to their users, the reseller can't change them.

---

## Bulk actions

Tick the checkbox of one or more resellers, or the checkbox in the table header to select all resellers shown by the current search. A bar appears at the bottom of the page with the number selected, a **Clear** link and these actions:

![Two resellers selected with the bulk actions bar offering Suspend, Unsuspend and Delete](/img/openadmin-screenshots/accounts/resellers-bulk.png#gh-light-mode-only)
![Two resellers selected with the bulk actions bar offering Suspend, Unsuspend and Delete](/img/openadmin-screenshots/accounts/resellers-bulk_dark.png#gh-dark-mode-only)

| Action | What it does |
|---|---|
| **Suspend** | Suspends the selected resellers, they can't log in until unsuspended. |
| **Unsuspend** | Unsuspends the selected resellers. |
| **Delete** | Permanently deletes the selected reseller accounts. |

Click an action, confirm it, and it runs on the selected resellers one after another. When it's done the page reloads with a notice listing the resellers it worked for, or which ones failed and why.

## Reseller account

When a Reseller logs in, they see a **Reseller Account** page (`/account`) instead of the full Accounts section, where they can:

- **Change password** – Set a new password for their own login.
- **Branding** – Set a custom **Logo URL** shown instead of the default OpenPanel logo on every account they own (does not apply to the login page).
- **My activity log** – The button in the top right opens their own [Activity Log](/docs/admin/accounts/activity). Resellers can only see their own log, not the logs of other resellers or administrators.

![Reseller Account page with the My Activity Log button, Change Password and Branding](/img/openadmin-screenshots/accounts/resellers-account.png#gh-light-mode-only)
![Reseller Account page with the My Activity Log button, Change Password and Branding](/img/openadmin-screenshots/accounts/resellers-account_dark.png#gh-dark-mode-only)

Resellers also have their own **Two-factor authentication** and **Passkeys** pages under Security, scoped to their own login only.

## Pages resellers can use

Besides their users, [User Packages](/docs/admin/plans/hosting_plans), the Feature Manager and their own account, resellers can open these OpenAdmin pages. Each one only shows the users a reseller owns, those users' domains, databases and the emails on those domains:

| Page | What resellers can do |
|---|---|
| **Domains > Domains** | List, add, suspend, unsuspend and delete their users' domains, change PHP version, WAF, HSTS, Cloudflare and DNS for them, and use the bulk actions. The SSL, VirtualHost, Caddy and config file editors stay with administrators. |
| **Domains > DNS zone editor** | Edit the DNS zones of their users' domains. |
| **Domains > Rate limiting** | Set default, custom or no rate limits for their users' domains. The server default can only be changed by administrators. |
| **Websites** | See the websites of their users, log in to WordPress, update it, check PageSpeed, vulnerabilities and malware, pull and deploy Git repositories, scan their users for websites that are missing and detach websites. The VirtualHost editor stays with administrators. See [Websites](/docs/admin/websites/websites). |
| **Databases** | See the MySQL, MariaDB, PostgreSQL and MongoDB databases of their users, and export, import or open them in phpMyAdmin. See [MySQL Databases](/docs/admin/databases/mysql). |
| **Emails > Accounts** | Add email accounts on their users' domains, change their password, quota and send/receive restrictions, delete them and open webmail. |
| **Emails > Queue** | See queued messages sent from their users' domains or sent only to their users, and retry or delete them. Retry all and Delete all only act on those messages. |
| **Emails > Email deliverability** | See the DKIM, SPF and DMARC status of their users' domains. See [Email Deliverability](/docs/admin/emails/deliverability). |
| **Emails > Track delivery** | See sent and received emails of their users. See [Track delivery](/docs/admin/emails/track_delivery). |
| **Backups > Import Account** | Upload and restore OpenPanel backups as their own users, within their limits, and see the logs of their own imports. See [Imports by resellers](/docs/admin/backups/import#imports-by-resellers). |
| **Services > FTP** | See FTP accounts on their users' domains and set their quota. The Configuration tab isn't shown. |
| **Security > Web firewall (Coraza)** | The Domains and Logs tabs for their users' domains, including per domain and per user WAF rules. The overview and server wide rules stay with administrators. |
| **Security > ImunifyAV** | A list of their users with the last scan and infected files. **Scan** queues a scan of the user's files and **Open** opens ImunifyAV logged in as that user, so only that user's files are shown. Installing ImunifyAV is up to the administrator. |
| **Server > Resource usage** | See the server load and how much of the CPU, memory and disk is used, in percent, now and in the past. The hardware, sizes, disks, network and versions are only shown to administrators, on the Dashboard and in the API too. |
| **Settings > Locales** | Install and update locales. Setting the default locale and deleting locales stays with administrators. |
| **Settings > API Access** | A reference with only the endpoints a reseller can call, where they can be tried on their own users. Shown when the administrator turned on the [API](/docs/admin/settings/api). |

The same rules apply to the API endpoints behind these pages when they're called with a reseller's token, see [Reseller tokens](/docs/admin/api/#reseller-tokens).

Business guide: [How to offer reseller hosting with OpenPanel](/docs/articles/hosting-business/reseller-hosting/)
