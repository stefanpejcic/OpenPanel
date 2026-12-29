---
sidebar_position: 1.5
---

# SMTP restrictions

**Security > SMTP restrictions** prevents user accounts from sending email directly to remote mail servers on port 25. Email has to go through the OpenPanel mail server instead. This is the same protection as SMTP Restrictions in WHM.

Only administrators see this page. It requires [ConfigServer Firewall](/docs/admin/security/firewall/), which applies the restriction with its `SMTP_BLOCK` setting. The same settings are available on the command line with [`opencli email-smtp-block`](/docs/opencli/email/).

![SMTP restrictions page with the Restrict outgoing SMTP switch, how it works and the allowed accounts with the Allow account form](/img/openadmin-screenshots/security/smtp-restrictions-page.png#gh-light-mode-only)
![SMTP restrictions page with the Restrict outgoing SMTP switch, how it works and the allowed accounts with the Allow account form](/img/openadmin-screenshots/security/smtp-restrictions-page_dark.png#gh-dark-mode-only)

## Why use it

Malware on a compromised website usually sends spam by connecting straight to other mail servers on port 25. That damages the reputation of the server's IP address and can get it blacklisted. With SMTP restrictions enabled, those connections are blocked.

## Enable or disable

SMTP restrictions are enabled by default on servers installed with OpenPanel 2.0.39 or later. Servers installed earlier keep their setting. Use the **Restrict outgoing SMTP** switch at the top of the page to turn them on or off.

When enabled:

- **Blocked:** direct connections from user accounts to port 25 on remote mail servers.
- **Allowed:** email sent through the OpenPanel mail server, and authenticated SMTP to external providers such as Gmail or SendGrid on ports 465 and 587.
- **Not affected:** the OpenPanel mail server itself, the root user, and the allowed accounts.

## Allowed accounts

Some accounts may need to connect to remote mail servers on port 25, for example an application that delivers its own email. Select the account and click **Allow account**. Click **Remove** to restrict the account again.

The list only has an effect while SMTP restrictions are enabled.

## Blocked connections

[Sentinel](/docs/admin/settings/notifications/) checks the firewall log and sends a notification when an account was blocked, with the number of attempts. These accounts most likely have malware on a website, so scan them with [ImunifyAV](/docs/admin/security/imunify/). Blocked connections are also logged in `/var/log/openpanel/admin/smtp_block.log` and shown in the **SMTP restrictions** row of the [Security center](/docs/admin/security/center/).
