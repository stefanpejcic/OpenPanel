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
- **Branding** – Set their own name, logos, favicon and support link, see [Branding](#branding).
- **Nameservers** – Set their own nameservers, see [Nameservers](#nameservers).
- **OpenPanel theme** – Choose how OpenPanel looks for their users, see [OpenPanel theme](#openpanel-theme).
- **My activity log** – The button in the page header opens their own [Activity Log](/docs/admin/accounts/activity). Resellers can only see their own log, not the logs of other resellers or administrators.

![Reseller Account page with the My Activity Log button, Change Password and Branding](/img/openadmin-screenshots/accounts/resellers-account.png#gh-light-mode-only)
![Reseller Account page with the My Activity Log button, Change Password and Branding](/img/openadmin-screenshots/accounts/resellers-account_dark.png#gh-dark-mode-only)

Resellers also have their own **Two-factor authentication** and **Passkeys** pages under Security, scoped to their own login only.

## Branding, nameservers and theme

Resellers set these on their **Reseller Account** page, and administrators in the reseller's **Edit plans & limits**. They apply to every account the reseller owns, existing ones too, and an empty field uses the server's value. When an account gets another owner, it gets that owner's settings.

### Branding

| Field | Where users see it |
|---|---|
| **Brand name** | In the browser tab, next to the menu when there is no logo, and as the name in two-factor authentication apps |
| **Logo URL**, **Dark mode logo URL** | At the top of the menu. With only one of them set, it's used in both modes |
| **Favicon URL** | In the browser tab |
| **Support link** | **Support** in the account menu, a page or an address like `mailto:support@example.com`. The *Found a bug?* link is hidden then |

The login page and the emails sent by the server keep the server's branding, since the login page doesn't know yet whose user is logging in.

### Nameservers

Shown when the [DNS module](/docs/admin/settings/modules) is on. The reseller's nameservers are used in the DNS zones of new domains and shown to their users in OpenPanel. Set at least **Nameserver 1** and **Nameserver 2**.

1. At the domain registrar, register `ns1.example.com` and `ns2.example.com` as nameservers (glue records) with the IP address of this server.
2. Add A records for both names, with the same IP address.
3. Enter them under **Nameservers** and save. If a name doesn't point to this server yet, it's saved and a warning is shown.

DNS zones of existing domains are changed only when **Also change the nameservers in the DNS zones of existing domains** is ticked. An administrator can do the same with [`opencli domains-update_ns --reseller=<name>`](/docs/opencli/domains).

### OpenPanel theme

Resellers can choose any theme that is installed on the server. Installing, updating and removing themes stays with administrators, in [**Settings > OpenPanel**](/docs/admin/settings/openpanel).

A user's own choice comes first, when users are allowed to pick a theme, then the reseller's, then the server's. When a theme is uninstalled, the accounts that used it get the server's theme.

## Reseller notifications

Resellers have their own **Notifications** page. It shows only what is about their accounts and limits, never the server, its services or other people's accounts:

| Alert | When |
|---|---|
| **Disk usage** | An account is close to the disk or inode limit of its plan, or reached it. |
| **Malware** | A malware scan found infected files on an account. |
| **SSL certificates** | A certificate of an account's domain expires soon, has expired or could not be renewed. |
| **Your limits** | The reseller uses 90% or more of the accounts or the disk space they can have. It's checked every 4 hours, repeated after 7 days and marked **Resolved** once there is room again. |

The first three come from the same checks that email the user, see [Limit warnings, malware and SSL](/docs/panel/account/notifications/). The reseller gets them even when the user turned their own emails off or has no email address.

Under **Settings > Notifications** the reseller sets a contact email and turns each alert on or off. Until an address is set, alerts are only shown on the page. Pausing and snoozing are for administrators only.

What a reseller reads or deletes doesn't change the administrators' notifications, and administrators get the same ones as before. The entries are in `/var/log/openpanel/admin/resellers/<reseller>.log`, the settings in `/etc/openpanel/openadmin/resellers/<reseller>.notifications.ini`.

## Pages resellers can use

Besides their users, [User Packages](/docs/admin/plans/hosting_plans), the Feature Manager and their own account, resellers can open these OpenAdmin pages. Each one only shows the users a reseller owns, those users' domains, databases and the emails on those domains:

| Page | What resellers can do |
|---|---|
| **Users** | Manage their users, and [send a message](/docs/admin/accounts/users#send-a-message) to the selected or all of them. |
| **Usage report** | Disk, traffic and websites of their accounts per month, with a CSV export. See [Usage report](/docs/admin/accounts/usage-report). |
| **Notifications** | Problems on their accounts and their own limits. See [Reseller notifications](#reseller-notifications). |
| **Domains > Domains** | List, add, suspend, unsuspend and delete their users' domains, change PHP version, WAF, HSTS, Cloudflare and DNS for them, and use the bulk actions. The SSL, VirtualHost, Caddy and config file editors stay with administrators. |
| **Domains > DNS zone editor** | Edit the DNS zones of their users' domains. |
| **Domains > Rate limiting** | Set default, custom or no rate limits for their users' domains. The server default can only be changed by administrators. |
| **Websites** | See the websites of their users, log in to WordPress, update it, check PageSpeed, vulnerabilities and malware, pull and deploy Git repositories, scan their users for websites that are missing and detach websites. The VirtualHost editor stays with administrators. See [Websites](/docs/admin/websites/websites). |
| **Databases** | See the MySQL, MariaDB, PostgreSQL and MongoDB databases of their users, and export, import or open them in phpMyAdmin. See [MySQL Databases](/docs/admin/databases/mysql). |
| **Emails > Accounts** | Add email accounts on their users' domains, change their password, quota and send/receive restrictions, delete them and open webmail. |
| **Emails > Queue** | See queued messages sent from their users' domains or sent only to their users, and retry or delete them. Retry all and Delete all only act on those messages. |
| **Emails > Email deliverability** | See the DKIM, SPF and DMARC status of their users' domains. See [Email Deliverability](/docs/admin/emails/deliverability). |
| **Emails > Track delivery** | See sent and received emails of their users. See [Track delivery](/docs/admin/emails/track_delivery). |
| **Backups > Import Account** | Upload OpenPanel, cPanel, CyberPanel and DirectAdmin backups and import them as their own users, within their limits, and see the logs of their own imports. See [Imports by resellers](/docs/admin/backups/import#imports-by-resellers). |
| **Services > FTP** | See FTP accounts on their users' domains and set their quota. The Configuration tab isn't shown. |
| **Security > Web firewall (Coraza)** | The Domains and Logs tabs for their users' domains, including per domain and per user WAF rules. The overview and server wide rules stay with administrators. |
| **Security > ImunifyAV** | A list of their users with the last scan and infected files. **Scan** queues a scan of the user's files and **Open** opens ImunifyAV logged in as that user, so only that user's files are shown. Installing ImunifyAV is up to the administrator. |
| **Server > Resource usage** | See the server load and how much of the CPU, memory and disk is used, in percent, now and in the past. The hardware, sizes, disks, network and versions are only shown to administrators, on the Dashboard and in the API too. |
| **Settings > Locales** | Install and update locales. Setting the default locale and deleting locales stays with administrators. |
| **Settings > API Access** | A reference with only the endpoints a reseller can call, where they can be tried on their own users. Shown when the administrator turned on the [API](/docs/admin/settings/api). |

The same rules apply to the API endpoints behind these pages when they're called with a reseller's token, see [Reseller tokens](/docs/admin/api/#reseller-tokens).

Business guide: [How to offer reseller hosting with OpenPanel](/docs/articles/hosting-business/reseller-hosting/)
