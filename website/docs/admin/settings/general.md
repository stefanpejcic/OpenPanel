---
sidebar_position: 1
---

# General settings

From this page Administrators can configure the domain to access both OpenPanel and OpenAdmin interfaces, as well as ports for those services.

## Domain

Both OpenAdmin and OpenPanel are accessed through the same single **Hostname** field: enter either a domain name or the server's IP address there, and both interfaces become reachable at `https://HOSTNAME:PORT/`.

![Domain section of General Settings with the hostname field](/img/openadmin-screenshots/settings/general-domain.png#gh-light-mode-only)
![Domain section of General Settings with the hostname field](/img/openadmin-screenshots/settings/general-domain_dark.png#gh-dark-mode-only)

If the Hostname is an IP address, a recommendation is shown to use a domain instead if the mail server will be used, since the hostname is also used for the SSL certificate on SMTP.

To enable access to both OpenAdmin and OpenPanel through a domain name, such as srv.your-domain.com:2083, follow these three steps:

1. Set hostname:
   Set the desired subdomain as server hostname:
   ```
   hostnamectl set-hostname server.example.net
   ```
2. Configure DNS:
   Point the subdomain to the public IP of the server.
   Use a tool such as https://www.whatsmydns.net/ to check that domain is pointed to server ip.
   
3. Set in General Settings
   Set the domain name in the **Hostname** field on **Settings > General**.

:::info
You can also [set a separate domain just for OpenPanel UI](/docs/articles/dev-experience/separate-domain-for-openpanel-access)
:::

The **SSL** row below the hostname shows the current SSL status of the panel domain; **Manage SSL** opens its certificate page.

![SSL section of General Settings with the current SSL status and the Manage SSL button](/img/openadmin-screenshots/settings/general-ssl.png#gh-light-mode-only)
![SSL section of General Settings with the current SSL status and the Manage SSL button](/img/openadmin-screenshots/settings/general-ssl_dark.png#gh-dark-mode-only)

## Set IP address for OpenPanel

To access OpenPanel and OpenAdmin via the server's public IP address, enter the IP address in the same **Hostname** field in **Settings > General** (this field accepts either a domain name or an IP address).

## Ports

Port configurations for OpenAdmin and OpenPanel interfaces can be modified from their default settings (`2087` for OpenAdmin and `2083` for OpenPanel). 

![Ports section of General Settings with the OpenAdmin and OpenPanel ports](/img/openadmin-screenshots/settings/general-ports.png#gh-light-mode-only)
![Ports section of General Settings with the OpenAdmin and OpenPanel ports](/img/openadmin-screenshots/settings/general-ports_dark.png#gh-dark-mode-only)

- To change the port for the OpenPanel from the default `2083` to another value, set the desired port in the "OpenPanel port" field.
- To change the port for the OpenAdmin from the default `2087` to another value, set the desired port in the "OpenAdmin port" field.

## Redirect

By default, when users add a domain, the addition of "/openpanel" to the domain URL will redirect them to the OpenPanel interface. However, you have the flexibility to customize this, such as changing it to "/awesome," allowing users to access their OpenPanel via "their-domain.com/awesome".

![Redirect section of General Settings with the /openpanel redirect name](/img/openadmin-screenshots/settings/general-redirect.png#gh-light-mode-only)
![Redirect section of General Settings with the /openpanel redirect name](/img/openadmin-screenshots/settings/general-redirect_dark.png#gh-dark-mode-only)

To change the "/openpanel" to something else, simply set the value in the "/openpanel" field and click on save. Changes take effect instantly without service interruption.

## Debugging (dev mode)

Toggle **Dev mode** to enable verbose/detailed logging for OpenPanel and OpenAdmin, useful for error diagnostics. Logs can be viewed under **Services > Log files**.

![Debugging (Dev Mode) section of General Settings with the Dev mode toggle](/img/openadmin-screenshots/settings/general-debug.png#gh-light-mode-only)
![Debugging (Dev Mode) section of General Settings with the Dev mode toggle](/img/openadmin-screenshots/settings/general-debug_dark.png#gh-dark-mode-only)

:::info
After saving, an OpenAdmin restart is needed for the new value to take effect.
:::

## Usage stats

Turn on **Usage stats** to see which modules your users really use. It's off by default, and the numbers stay on your server.

While it's on, OpenPanel counts for each account and feature:

- pages opened and changes made in the panel, API calls, and actions made by [MCP](/docs/panel/account/mcp/) clients or the AI assistant
- requests that ended with a server error

It saves only the feature, the account and those numbers, never file names, domains, form values or IP addresses. Panel sessions opened from OpenAdmin, its API or `opencli user-login` aren't counted, so your own visits don't look like the user's.

There is one file per day in `/etc/openpanel/openpanel/usage/`, updated every minute and kept for 90 days.

Where the numbers are shown:

- the **Module usage** section of the [Daily summary](/docs/admin/daily-summary/) and its email
- on [Modules](/docs/admin/settings/modules/) and in the [Feature manager](/docs/admin/plans/feature-manager/), a warning when you switch off something people used in the last 7 days

Users can leave their account out under **Account > Privacy**. When some did, the setting lists their names, and the pages above say how many are missing from the numbers.

Some modules, like `temporary_links`, have no page of their own, so their use is never counted.

## Share usage stats with the OpenPanel project

You can share anonymous totals with the OpenPanel project. It helps decide which modules to improve, and nothing is sent unless you agree.

The dashboard asks each server's administrators once, in a small window in the corner. **Share totals** turns on both [usage stats](/docs/admin/settings/general/#usage-stats) and sharing, **Don't share** sends nothing. The first answer counts for the whole server and the window doesn't come back. You can change your mind any time with the **Share anonymous totals with the OpenPanel project** switch, shown here while usage stats are on.

Once a day the server sends one report about the day before:

| Sent | Example |
|---|---|
| Random ID of this install | `0b6f4c1e-…`, made when sharing starts and deleted when you turn it off |
| Day, panel version and edition | `2026-12-21`, `2.0.40`, `enterprise` |
| Rough number of accounts | `21-100` |
| Number of accounts that used the panel, and that opted out | `14`, `2` |
| Enabled modules | `["dns","wordpress"]` |
| Per module: users, uses, changes, errors and how it was used | `{"users":9,"uses":120,"writes":14,"errors":1,"via":{"session":118,"jwt":2}}` |

Usernames, domains, the hostname, IP addresses and the license key are never in it. Plugins that aren't on the official list are reported together as `plugin:other`, since a plugin's name could tell who you are. Accounts that opted out are left out. Like with any request, the receiving server sees the IP address it comes from.

Click **See yesterday's report** to read exactly what would be sent. It works before you turn sharing on. [`opencli usage-report --dry-run`](/docs/opencli/usage-report/) prints the same.

Days from before you turned sharing on are never sent. Turning usage stats off also turns sharing off.
