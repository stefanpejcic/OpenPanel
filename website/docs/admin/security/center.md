---
sidebar_position: 0.5
---

# Security center

**Security > Security center** shows every security feature on the server in one list: what it does, whether it is working, and what to do when it is not.

Only administrators see this page.

## Status

Each feature has one of these statuses:

| Status | Meaning |
| --- | --- |
| **OK** | Nothing to do, the feature is set up as recommended. |
| **Review** | Works, but could be better, for example the WAF is off on some domains or a newer version is available. |
| **At risk** | Enabled or available, but set up in a way that is not safe, for example root can log in over SSH with a password. |
| **Disabled** / **Not installed** | A recommended feature that is off or missing. |
| **Optional** | Off, and not required on this server. |
| **Unknown** | The check did not respond in time. Click **Check again**. |

Features marked **Disabled**, **Not installed**, **Review** or **At risk** are counted under **Needs attention**. Use the filters at the top of the page (**All**, **Needs attention**, **OK**, **Optional**) to narrow the list.

Click a row to see why the feature matters, what we recommend, with links to the page where it is configured, and recent activity such as blocked requests or logins.

## What is checked

The list is grouped by where each feature works:

- **Network:** firewall (CSF), brute-force blocking (lfd), IP blocklists, [CrowdSec](/docs/admin/security/crowdsec/) and traffic flood protection.
- **Websites:** the [default PHP version](/docs/admin/settings/defaults/) for new accounts, domains on end-of-life PHP versions (optional), the phpMyAdmin image, [hidden files protection](/docs/admin/domains/vhost_templates/) in the VirtualHost templates, [rate limiting](/docs/admin/domains/ratelimit/), [Cloudflare-only access](/docs/admin/domains/domains/) for domains proxied through Cloudflare, [web application firewall](/docs/admin/security/waf/), WAF rule updates, SSL certificates, [AI & bot control](/docs/admin/security/bot-control/) and WordPress vulnerabilities from the scans on the **Websites** page.
- **Malware:** real-time file scanning and the scheduled malware scanner ([ImunifyAV](/docs/admin/security/imunify/) or ClamAV).
- **Email:** [SMTP restrictions](/docs/admin/security/smtp-restrictions/), sending limits for every domain with email accounts ([Domain limits](/docs/admin/emails/domain-limits/)), the mail server and Roundcube images (whether a newer image is available, and the last vulnerability check from [Podman](/docs/admin/services/podman/)), spam and virus filtering, Fail2ban for mail logins, DKIM and DMARC, [mail queue monitoring](/docs/admin/settings/notifications/), reverse DNS (a PTR record for the server IP that matches the mail server hostname), and the daily check of the server IP against spam blacklists.
- **Server:** [OpenPanel updates](/docs/admin/settings/updates/) (version, automatic updates and whether the last update completed), login notifications, the FTP server configuration while FTP is running (anonymous logins, chroot and TLS), operating system support, the kernel (security updates and whether a newer kernel waits for a reboot), package security updates, [admin two-factor authentication](/docs/admin/security/2fa/) and [passkeys](/docs/admin/security/passkeys/), SSH login, [multi-server](/docs/admin/system/multi-server/) state (servers with problems on a master, follow mode and pending changes on a slave), [admin panel access](/docs/admin/security/basic_auth/) and API access.
- **Users:** OpenPanel user logins (OpenPanel users must not have a password or SSH key for the server), sudo access (no OpenPanel user may have sudo, and no account sudo without a password), user password rules ([minimum strength and Weakpass.com check](/docs/admin/settings/openpanel/)), [user resource limits](/docs/admin/plans/hosting_plans/) on plans shared by several users and [blocked user agents](/docs/admin/security/blacklist-useragents/) for the OpenPanel user panel.

## Servers without email

The Email rows are shown only while the mail server is running. SMTP restrictions stay visible, because they also stop websites and user containers from sending spam directly.

## Servers without websites

When the server hosts no websites (no sites in **Websites**), for example a mail-only server, the website features, malware scanning and SMTP restrictions are shown as **Optional** instead of **Needs attention**.

## Servers with resellers

When resellers log in to OpenAdmin, **Admin panel access** is shown as **Optional**, because restricting the OpenAdmin port to trusted IP addresses would lock them out. Enable [Basic Auth](/docs/admin/security/basic_auth/) instead to protect the login page without blocking resellers.

## Paused notifications

While notifications are [paused](/docs/admin/notifications/), rows that depend on Sentinel alerts show until when they are paused. Login notifications, mail queue monitoring and the blacklist check are shown as **Review**, because the checks still run but nobody is notified.

## When the data is refreshed

The checks run with [`opencli security status`](/docs/opencli/security/) in the background. The last result is saved, so the page always opens immediately and shows when it was last checked. A result older than 10 minutes is refreshed in the background when the page is opened, and OpenAdmin also refreshes it a minute after it starts.

Click **Check again** to run all checks now. The page reloads when the check is complete. The first check on a new server can take up to a minute.
