---
sidebar_position: 0.5
---

# Security center

**Security > Security center** shows every security feature on the server in one list: what it does, whether it is working, and what to do when it is not.

Only administrators see this page.

![Security center with the filters, the Check again link and the security features grouped into Network, Websites, Malware, Email, Server and Users, each with its status and current state](/img/openadmin-screenshots/security/center-page.png#gh-light-mode-only)
![Security center with the filters, the Check again link and the security features grouped into Network, Websites, Malware, Email, Server and Users, each with its status and current state](/img/openadmin-screenshots/security/center-page_dark.png#gh-dark-mode-only)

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

Features marked **Disabled**, **Not installed**, **Review** or **At risk** are counted under **Needs attention**. All areas are shown on the page one under the other, and the list on the left jumps to an area and follows as you scroll. Use the filters at the top of the page (**All**, **Needs attention**) to narrow the list to the areas with problems.

After you save a setting on one of the linked pages, the features it affects are checked again, so the new status is there the next time you open the Security center.

Click a row to see why the feature matters, what we recommend, with links to the page where it is configured, and recent activity such as blocked requests or logins.

![Security updates row opened, with why it matters, what we recommend and the pending packages](/img/openadmin-screenshots/security/center-row.png#gh-light-mode-only)
![Security updates row opened, with why it matters, what we recommend and the pending packages](/img/openadmin-screenshots/security/center-row_dark.png#gh-dark-mode-only)

## What is checked

The list is grouped by where each feature works, in the same order as on the page.

**Network**
- **Firewall:** ConfigServer Firewall (CSF) is installed and running. Not required when the server is behind an external firewall.
- **Traffic flood protection:** Sentinel blocks IP addresses that open too many connections and enables SYN cookies during a SYN flood.
- **Brute-force blocking:** failed logins are blocked in the firewall (lfd).
- **[CrowdSec](/docs/admin/security/crowdsec/):** installed, running and blocking detected IP addresses (optional).
- **IP blocklists:** CSF blocklists (optional).

**Websites**
- **SSL certificates:** domains without a valid certificate or close to expiry.
- **[Web application firewall](/docs/admin/security/waf/):** enabled, detection only or disabled per domain.
- **WAF rule updates:** the rule set is up to date.
- **[Hidden files protection](/docs/admin/domains/vhost_templates/):** every server block in the Nginx, OpenResty and Apache VirtualHost templates blocks hidden files such as `.git` and `.env`, except `.well-known`.
- **Website rate limits:** domains with [rate limiting](/docs/admin/domains/ratelimit/) turned off.
- **[Cloudflare-only access](/docs/admin/domains/):** domains proxied through Cloudflare (their DNS points to Cloudflare IP addresses) without Cloudflare-only access, and domains with Cloudflare-only access that are not proxied, whose visitors get a 403 error.
- **Bot control:** [AI & bot control](/docs/admin/security/bot-control/) (optional).
- **Default PHP version:** the [default PHP version](/docs/admin/settings/defaults/) for new accounts compared with the latest one, and whether it reached its end of life.
- **End-of-life PHP versions:** domains that still use an end-of-life PHP version (optional).
- **WordPress vulnerabilities:** results of the scans on the **Websites** page.
- **phpMyAdmin image:** whether a newer image is available and the last vulnerability check from [Podman](/docs/admin/services/podman/).

**Malware**
- **Real-time file scanning:** new and changed files are scanned as they are written, with ImunifyAV, ClamAV or maldet. Turn it on or off with the button in this row, or with [`opencli malware-realtime`](/docs/opencli/malware-realtime/).
- **Malware scanner:** scheduled scans with ImunifyAV or ClamAV and their results. ClamAV [runs only while files are scanned](/docs/opencli/clamav/), so a stopped ClamAV that starts when a scan needs it is shown as working.

**Email**
- **Mail server image** and **Roundcube image:** whether a newer image is available and the last vulnerability check from [Podman](/docs/admin/services/podman/).
- **Spam and virus filtering:** [Rspamd](/docs/admin/emails/rspamd/), or Amavis with SpamAssassin, and ClamAV (optional).
- **Mail login protection:** Fail2ban for IMAP, POP3 and SMTP logins.
- **DKIM and DMARC:** the OpenDKIM and OpenDMARC services.
- **Reverse DNS (PTR):** the server IP has a PTR record that matches the mail server hostname.
- **Server IP blacklist check:** the daily check of the server IP against spam blacklists and its result.
- **[SMTP restrictions](/docs/admin/security/smtp-restrictions/):** user accounts can't connect to remote mail servers on port 25.
- **Email rate limits:** Postfwd is enabled and every domain with email accounts has a sending limit in [Domain limits](/docs/admin/emails/domain-limits/).
- **Mail queue monitoring:** the [mail queue](/docs/admin/settings/notifications/) alert, automatic hold of spam and mail that is currently on hold.

**Server**
- **Operating system:** how long the release receives security updates.
- **Kernel:** a kernel security update that is not installed, or a newer kernel that waits for a reboot. With [Canonical Livepatch, KernelCare or kpatch](/docs/articles/security/kernel-livepatch/) active, a waiting reboot is only a reminder. A newer kernel that is not a security update is only mentioned.
- **Security updates:** pending security updates for the other packages.
- **[OpenPanel updates](/docs/admin/settings/updates/):** the installed version, automatic updates and whether the last update completed.
- **Cluster:** on a [multi-server](/docs/admin/multi-server/) master, servers that are offline, have a service down or run an older version. On a slave, the follow mode and changes not applied yet.
- **Admin panel access:** whether the OpenAdmin login page is public, restricted in the firewall or behind [Basic Auth](/docs/admin/security/basic_auth/).
- **Admin two-factor authentication:** [2FA](/docs/admin/security/2fa/) or a [passkey](/docs/admin/security/passkeys/) for every administrator.
- **API access:** the API is enabled while the OpenAdmin port is public.
- **SSH login:** root login and password login over SSH.
- **Login notifications:** alerts for OpenAdmin and SSH logins.
- **FTP server:** while FTP is running, anonymous logins, chroot and TLS in its configuration.

**Users**
- **OpenPanel user logins:** OpenPanel users must not have a password or SSH key for the server itself.
- **Sudo access:** no OpenPanel user may have sudo, and no account may use sudo without a password.
- **User passwords:** [minimum password strength and the Have I Been Pwned check](/docs/admin/settings/openpanel/), enforcing 2FA is optional.
- **User resource limits:** [plans](/docs/admin/plans/hosting_plans/) with unlimited CPU, memory, disk, inodes or port speed that are used by several users.
- **Blocked user agents:** [blocked user agents](/docs/admin/security/blacklist-useragents/) for the OpenPanel user panel (optional).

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
