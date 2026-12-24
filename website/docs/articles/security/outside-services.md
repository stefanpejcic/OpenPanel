---
sidebar_label: "Outside services & privacy"
---

# Outside Services and Privacy

Some features of OpenPanel ask a service outside your server, for example for the country of an IP address. This page lists all of them, what each one receives and how to turn it off.

A service that is off receives nothing. Every service you use sees the IP address that asks, like any website does.

## Turn services off

Open [**OpenAdmin > Settings > OpenPanel > Privacy**](/docs/admin/settings/openpanel/#privacy). Each service has its own switch.

**Turn off all optional services** switches all of them off at once, together with Gravatar and the Have I Been Pwned check. Nothing changes until you click **Save changes**.

You can do the same from the terminal:

```bash
opencli config update public_ip_url off
opencli config update country_url off
opencli config update screenshots off
opencli config update favicons off
opencli config update temporary_links off
opencli config update eol_url off
opencli config update pagespeed_check no
opencli config update vulnerability_check no
opencli config update image_versions no
opencli config update suffix_list no
opencli config update cloudflare_ranges no
opencli config update usage_stats_share off
opencli config update avatar_type letter
opencli config update password_breach_check no
```

The mail blocklist check is turned off with the **Mail blocklists** switch.

## Services you can turn off

| Service | What it receives | Who receives it | Setting | When it's off |
|---|---|---|---|---|
| Public IP lookup | Nothing | `ip.openpanel.com`, then `ifconfig.me` | `public_ip_url` | The current IP address is saved in the setting. Change it there if the server gets a new one. |
| Country lookup | IP addresses users log in from | `ip.openpanel.com`, then `api.country.is` | `country_url` | No country in the login history and login emails |
| Website screenshots | Domains of websites | `api.openpanel.com` | `screenshots` | No pictures of websites |
| Website icons | Domains of websites, from the user's browser | Google | `favicons` | A generic icon |
| Temporary links | The domain, and visits through the link | `preview.openpanel.org` | `temporary_links` | No Live Preview button |
| Support dates | Name and version of the OS, and names of PHP, Node.js and Python | `api.openpanel.com` | `eol_url` | No warnings about versions that are no longer supported, and users type the Node.js or Python version |
| WordPress vulnerability checks | The WordPress version and names of plugins and themes | `api.openpanel.com` | `vulnerability_check` | No checks |
| Image versions | Names of images | Docker Hub, Microsoft | `image_versions` | Users and administrators type a version instead of picking it from a list |
| Domain endings | Nothing, the server only downloads a list | `api.openpanel.com`, or `publicsuffix.org` if ours doesn't answer and the server has no list yet | `suffix_list` | Domains with any ending can be added, also ones that don't exist |
| Cloudflare IP ranges | Nothing, the server only downloads a list | `api.openpanel.com` | `cloudflare_ranges` | No new domains can be restricted to Cloudflare. Domains that already are keep the last list, and you can lift the restriction. |
| Mail blocklists | The server's IP address, over DNS | Spamhaus, SpamCop, Barracuda and others in `rbl.txt` | **Mail blocklists** | No daily check whether mail from the server is blocked |
| Google PageSpeed | Domains of websites, every night | Google | `pagespeed_check` | No speed scores |
| Usage stats | [Anonymous totals per module](#usage-stats) | `api.openpanel.com` | `usage_stats_share` | Nothing is sent, you still see the numbers in OpenAdmin |
| Gravatar | A hash of the user's email address, from the user's browser | Gravatar | `avatar_type` | The first letter of the username |
| Have I Been Pwned | The first 5 characters of the SHA-1 hash of a new password, never the password | `api.pwnedpasswords.com` | `password_breach_check` | New passwords aren't checked against known breaches |

New servers use letters instead of Gravatar and check PageSpeed only after you add an API key. Servers that were installed before 2.0.41 keep what they had.

## Services you turn on yourself

These do nothing until you set them up:

- **Google Safe Browsing** receives the addresses of websites, after you add its API key.
- **AI Assistant** sends questions, and the account data needed to answer them, to the [provider you choose](/docs/admin/settings/openpanel/#ai-assistant).
- **CAPTCHA** on the login page, and notifications to **Slack**, **Discord** or your own SMTP server.
- **Backups** to a remote destination.

## Use your own service

Under each of these services in **Privacy** there is a field for the address of your own. Leave it empty to use the default. The same settings also work with `opencli config update`:

- [Public IP and country lookup](/docs/articles/dev-experience/selfhosted-ip-and-country-api/)
- [Website screenshots](/docs/articles/dev-experience/selfhosted-screenshots-api/)
- [Temporary links](/docs/articles/dev-experience/selfhosted-temporary-links-api/)

**Website icons** (`favicons`) accept any address that returns an icon when the domain is added at the end.

**Support dates** (`eol_url`) accept the address of any service that answers like [endoflife.date](https://endoflife.date/docs/api), for example `https://endoflife.date/api/`.

## Services that go with a feature

These are used only while the feature is on:

| Feature | What is used | When it's off |
|---|---|---|
| [Web firewall (WAF)](/docs/admin/settings/modules/#waf) | Rules are downloaded from GitHub | No rules are downloaded or updated |
| WAF on a server with WordPress | Rules for WordPress plugins are downloaded from `virtual-patching.openpanel.com` | Without a domain that has the WordPress profile they aren't downloaded |
| [DNS](/docs/admin/settings/modules/#dns) | DNS servers are asked about records of your domains | **Email deliverability** and the DNS checks in the Security center, `opencli sentinel` and `opencli user-report` don't look anything up |
| Enterprise license | The license key and the IP address of the server are sent to `api.openpanel.com` | Community servers send nothing |

## What can't be turned off

- **Updates and installs:** OpenPanel, its images, WordPress and other apps are downloaded from GitHub, Docker Hub and the websites of those apps. You choose [when OpenPanel updates](/docs/admin/settings/updates/).
- **Finding addresses of other servers:** to connect to anything by its name, for example to download an update or issue an SSL certificate, the server asks its DNS resolver.
- **GitHub and WordPress.org in the browser:** some pages read news, help, default files, theme pictures and lists of app versions directly from GitHub or WordPress.org. Those see the IP address of whoever has the page open.

Scripts, fonts and app logos in OpenPanel and OpenAdmin come from your server, not from a CDN.

## Clusters

On a [cluster](/docs/admin/system/multi-server/), the other servers ask the master first and the master asks the service, so the same question isn't sent by every server. They ask the service themselves only if the master doesn't answer.

- Privacy settings are synced from the master to all servers.
- Each server keeps its own public IP address.
- Each server sends its own usage report, with its own random ID.

## Usage stats

OpenPanel counts which modules are used, so you can see what your users need. Once a week the server also sends anonymous totals to us, which shows us what to work on. **Both are on by default.**

The last widget on the OpenAdmin [dashboard](/docs/admin/dashboard/) says so until an administrator answers. **Customize** shows a switch for this and for each of our services that receives something. All others are in [**Privacy**](/docs/admin/settings/openpanel/#privacy). The first report goes out next week, so there is time to turn it off.

### What is counted

For each account and module:

- pages opened and changes made in the panel, API calls, and actions made by [MCP](/docs/panel/account/mcp/) clients or the AI assistant
- requests that ended with a server error

File names, domains, form values and IP addresses are never saved. Sessions opened from OpenAdmin, its API or `opencli user-login` aren't counted. The counts are saved in `/etc/openpanel/openpanel/usage/`, one file per day, for 90 days.

You see them in:

- the **Module usage** section of the [Daily summary](/docs/admin/daily-summary/) and its email
- [Modules](/docs/admin/settings/modules/) and the [Feature manager](/docs/admin/plans/feature-manager/), as a warning when you switch off something that was used in the last 7 days

Users can leave their account out under [**Account > Privacy**](/docs/panel/account/privacy/).

Some modules, like `temporary_links`, have no page of their own, so their use is never counted.

### What is sent

One report a week, with totals of the whole server and nothing about a single user:

| Sent | Example |
|---|---|
| Random ID, made with the first report and deleted when you turn sharing off | `0b6f4c1e-…` |
| Week, as the date of its Monday | `2026-12-21` |
| OpenPanel version | `2.0.41` |
| Edition | `Enterprise` |
| Users | 34 |
| Resellers | 2 |
| Users with 2FA | 5 |
| Users that opened the panel | 14 |
| Users that opted out | 2 |
| Plans | 4 |
| Domains | 61 |
| Websites | 48 |
| Mailboxes | 120 |
| Types of websites | WordPress 40, Node.js 3 |
| Versions of websites | WordPress 6.9.1: 31 |
| Domain endings, never the domains | .com 35, .net 12 |
| PHP versions | 8.4: 50 |
| Web servers | Nginx 30 |
| Databases | MariaDB 28 |
| Image versions | Redis 8.6.9: 34 |
| Users by number of domains | 1 domain: 20, 2-5 domains: 10 |
| Users by number of modules they used | 1-3 modules: 9, 4-10 modules: 5 |
| Operating system | Debian 13 |
| Processor type | amd64 |
| CPU cores | 8 |
| RAM | 32 GB |
| Cluster role | standalone |
| Mail server is used | yes |
| Custom theme is used | no |
| Automatic updates are on | yes |
| Enabled modules | DNS, WordPress |
| Users of each module | DNS 9 |
| Times each module was used | DNS 120 |
| Changes made in each module | DNS 14 |
| Errors in each module | DNS 1 |
| How each module was used | DNS: panel 118, API 2 |

Usernames, domains, email addresses, the hostname, IP addresses and the license key are never in it. Accounts that opted out are only in the number of users. Values that users can type themselves, like an unknown image version, are sent as `other`. Plugins that aren't on our list are sent as `plugin:other`, since a name could tell who you are.

We don't save the IP address with the report. Reports are deleted after 2 years.

To read exactly what would be sent, click **See the next report** or run [`opencli usage-report --dry-run`](/docs/opencli/usage-report/).

### Turn it off

- **Stop sending:** turn off **Share anonymous totals with the OpenPanel project**, or run `opencli config update usage_stats_share off`.
- **Stop counting too:** turn off **Count module usage**, or run `opencli config update usage_stats off`. Nothing is sent then either.

## Logo in the password reset email

On the Community edition, the password reset email that users get shows a logo from `openpanel.com`. Enterprise shows no logo. To change it, see [how to change that email](/docs/articles/dev-experience/customizing-openadmin-email-templates/#password-reset-email).

## Related

- [Privacy Policy](/privacy-policy): what we do with data our services receive
- [White-label OpenPanel](/docs/articles/hosting-business/white-label-openpanel/)
