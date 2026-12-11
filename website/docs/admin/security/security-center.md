---
sidebar_position: 0
---

# Security center

:::info Coming soon
The Security center isn't in OpenAdmin yet, it will be added in an upcoming update. Until then, run [`opencli security status`](/docs/opencli/security/) to get the same report in the terminal.
:::

**Security > Security center** shows every protection on the server on one page: what each one does, whether it's on, what it costs the server and a button to the page where you change it.

![Security center with the summary, filters and protection rows grouped by where they act](/img/openadmin-screenshots/security/security-center-page.png#gh-light-mode-only)
![Security center with the summary, filters and protection rows grouped by where they act](/img/openadmin-screenshots/security/security-center-page_dark.png#gh-dark-mode-only)

The top of the page shows how many protections are on, how many need attention and how much memory they use together, measured on this server.

## Checking the server

The page reads the report of [`opencli security status`](/docs/opencli/security/). The check takes 5 to 20 seconds, so the page shows the last result and runs a new check in the background once it's older than 10 minutes. While a check runs, the page says so and reloads with the new result.

Click **Check again** after you change something, for example after turning on a firewall blocklist, to see the new state right away.

## Rows

Rows are grouped by where they act:

| Group | Rows |
|---|---|
| Before traffic reaches the server | Firewall, Brute-force blocking, Spam and botnet lists |
| At the website | Web application firewall, WAF rule updates, SSL certificates, Bot control |
| If something gets in | Real-time file scanning, Malware scanner |
| Mail | Server IP blacklist check |
| The server itself | Security updates, Operating system, Admin two-factor login, SSH login, SSH sessions, Admin panel access, API access |

Each row has a status, what the protection does on this server right now, and its server cost (No cost, Low, Medium or High). Click a row to see why it matters, what we recommend and, where there is any, recent activity such as blocked IPs or quarantined files.

![SSH sessions row opened, with why it matters, the recommendation and the recent logins](/img/openadmin-screenshots/security/security-center-row.png#gh-light-mode-only)
![SSH sessions row opened, with why it matters, the recommendation and the recent logins](/img/openadmin-screenshots/security/security-center-row_dark.png#gh-dark-mode-only)

The status is one of:

- **On** - working as it should.
- **Partly on** - on, but not everywhere, for example the WAF only monitors some domains.
- **Unsafe** - set up unsafely, for example root logged in over SSH with a password, or the server IP is on a blacklist.
- **Off** - installed, but switched off.
- **Not installed** - the tool isn't on the server.
- **No answer** - the tool didn't answer in time. Click **Check again**.

The button at the end of each row opens the page that changes it, such as [Firewall](/docs/admin/security/firewall), [Web firewall](/docs/admin/security/waf), [AI & Bot Control](/docs/admin/security/bot-control), [ImunifyAV](/docs/admin/security/imunify), [Two-factor authentication](/docs/admin/security/2fa) or [Basic auth](/docs/admin/security/basic_auth).

Some rows combine more than one check:

- **Malware scanner** is one row for ImunifyAV and ClamAV, since one working scanner is enough.
- **Admin two-factor login** counts how many active administrators have 2FA turned on. Resellers aren't counted.
- **Operating system** warns when the release's security support ends within about six months, or when a newer kernel is waiting for a reboot.
- **API access** warns when the OpenAdmin API is on and its port is open to everyone, because Basic Auth doesn't cover `/api`.

## Filters

- **All**, **Needs attention** or **On** - show every row, only the rows that are off, partly on or unsafe, or only the ones that are on.
- **Any cost** or **No or low cost** - hide the protections with a medium or high server cost.
- **Expand all** opens every row at once.

:::info
Only administrators see the Security center. Resellers don't.
:::
