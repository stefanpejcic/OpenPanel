---
sidebar_position: 3.5
---

# CrowdSec

**Security > CrowdSec** installs and manages [CrowdSec](https://www.crowdsec.net/), which bans IPs that attack the server and IPs known for attacking other servers. It works next to the CSF firewall and is managed on the command line with [`opencli crowdsec`](/docs/opencli/crowdsec/).

Only administrators see this page.

## Install

When CrowdSec isn't installed, the page shows an **Install** button with the live output of the installation. It takes a minute or two.

## Status

The top of the page shows whether detection and the firewall bouncer are running. Detection finds attackers in the SSH and domain access logs, and the firewall bouncer blocks them. A **Start** button appears when either one is down.

Two counters show how many IPs are blocked now:

- **Blocked from this server:** IPs banned because of what they did here.
- **Blocked from CrowdSec lists:** IPs from the community blocklist. There are usually around 15,000 and they aren't listed one by one. On a new server the counter stays at 0 until CrowdSec's server sends the list, which can take several hours ([reported to CrowdSec](https://github.com/crowdsecurity/crowdsec/issues/4945)). Restarting or reinstalling CrowdSec doesn't speed it up, and attacks on this server are blocked in the meantime. To see the addresses themselves, run `cscli decisions list --origin CAPI` on the server.

## Sharing

Sharing is on by default. When an IP is banned on this server, the IP, the name of the rule that caught it and the time are reported to CrowdSec. Log lines, domain names and visitor data are not sent. In return the server gets the full community blocklist. Use the switch to turn sharing off.

## Blocked now

Lists the IPs and ranges banned on this server, with the reason, country and time left.

To block an address yourself, enter an IP or range, pick 4 hours, 24 hours, 7 days or 30 days and add a reason. The form refuses a block that would hurt the server:

- local, private and the server's own addresses;
- the address you are connected from;
- ranges bigger than /16 for IPv4 or /32 for IPv6.

**Unblock** removes the bans made on this server for that IP. If the IP is also on a CrowdSec blocklist it stays blocked. Add it to the CSF allow list or the [login whitelist](/docs/admin/settings/notifications/#login-whitelist) to let it through.

**Sync allow lists** copies the IPs from the CSF allow list, the [login whitelist](/docs/admin/settings/notifications/#login-whitelist) and the server's own IPs into CrowdSec, so they are never banned. This also happens on its own a few seconds after either list changes.

## Recent detections

The last 25 attacks seen on this server, with the country, network, number of log lines and whether the IP was banned.

## Sites behind Cloudflare

Bans are applied in the server's firewall. Visitors of a site behind Cloudflare or another proxy reach the server from the proxy's addresses, so banning the visitor's own IP doesn't stop them. The attack still shows under Recent detections.
