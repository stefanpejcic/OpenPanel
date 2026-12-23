---
sidebar_position: 35
---

# CrowdSec

`opencli crowdsec` installs and manages [CrowdSec](https://www.crowdsec.net/) as an IP reputation layer next to CSF.

CrowdSec reads the SSH log and the access logs of every domain. An IP that attacks the server, for example by probing for files that don't exist or guessing SSH logins, is banned in the firewall. The server also downloads CrowdSec's community blocklist, a list of IPs that attacked other servers.

The same settings are in OpenAdmin under [**Security > CrowdSec**](/docs/admin/security/crowdsec/).

## What it doesn't cover

- **Sites behind Cloudflare or another proxy.** Bans are applied in the server's firewall. Visitors of a proxied site reach the server from the proxy's addresses, so a ban on the visitor's own IP doesn't stop them. The attack is still detected and shown in the list.
- **Local and private addresses.** They are never banned.

## Install

```bash
opencli crowdsec install
```

<details>
  <summary>Example output</summary>

```bash
# opencli crowdsec install
Adding the CrowdSec package repository...
...
Installing the firewall bouncer...
...
Installing parsers and scenarios for Caddy, HTTP attacks and WordPress...
Pointing CrowdSec at the domain access logs and the SSH journal...
Copying the CSF allow list, OpenAdmin's login whitelist and the server's own IPs into CrowdSec...
Install completed!
```
</details>

Install sets up:

- CrowdSec's package repository and the `crowdsec` and `crowdsec-firewall-bouncer-nftables` packages. No install script is downloaded, and the packages are signature-checked by `dnf` or `apt`.
- The firewall bouncer with its own nftables tables, `crowdsec` and `crowdsec6`. CSF's rules are not changed, and `csf -r` doesn't remove the bans.
- CrowdSec's local API on `127.0.0.1`, on the first free port from 818. Only root can open a port below 1024, so no hosting account can take the port the bouncer trusts. The command stops with an error when no such port is free.
- The log sources: `/var/log/caddy/domlogs/*/access.log` and the SSH entries of the system journal, with the `caddy`, `base-http-scenarios`, `http-cve` and `wordpress` collections.
- An allowlist named `openpanel` with the IPs from `/etc/csf/csf.allow`, OpenAdmin's [login whitelist](/docs/admin/settings/notifications/#login-whitelist) (`/etc/openpanel/openadmin/ssh_whitelist.conf`) and the server's own public IPs, so they are never banned.
- The `openpanel-crowdsec-refresh` systemd path unit, which runs `opencli crowdsec refresh` when a domain is added or one of the two lists changes.
- A CrowdSec entry in *OpenAdmin > Services*.

### Managed files

`/etc/crowdsec/config.yaml.local` holds the local API address and the sharing setting. The command changes only the `listen_uri` and `sharing` lines in it and leaves anything else you add there. If the file has an `api:` section without those two lines, it is saved as `config.yaml.local.bak` and written again.

`/etc/crowdsec/acquis.d/openpanel-caddy.yaml` and `/etc/crowdsec/acquis.d/setup.sshd.yaml` are written by the command. Put your own log sources in other files in that folder.

## Status

```bash
opencli crowdsec status
```

<details>
  <summary>Example output</summary>

```bash
# opencli crowdsec status
CrowdSec 1.8.2 is running.
Firewall bouncer is running.
Sharing is on.
Blocked IPs: 4 found on this server, 15046 from CrowdSec blocklists.
```
</details>

Add `--json` for a machine-readable report:

```bash
opencli crowdsec status --json
```

<details>
  <summary>Example output</summary>

```bash
# opencli crowdsec status --json
{"installed":true,"running":true,"bouncer_running":true,"registered":true,"sharing":true,"version":"1.8.2","blocked_local":4,"blocked_community":15046}
```
</details>

## Start and stop

```bash
opencli crowdsec start
opencli crowdsec stop
```

<details>
  <summary>Example output</summary>

```bash
# opencli crowdsec start
CrowdSec started.
# opencli crowdsec stop
CrowdSec stopped.
```
</details>

`start` brings up CrowdSec first and the firewall bouncer only after CrowdSec is listening on its port. Both commands exit with 1 and an error when a service doesn't reach the requested state.

## Sharing

Sharing is **on by default**. When CrowdSec bans an IP on this server, it reports that IP to CrowdSec together with the name of the scenario that caught it and the time. Log lines, domain names and visitor data are not sent. In return the server gets the full community blocklist.

```bash
opencli crowdsec sharing
```

<details>
  <summary>Example output</summary>

```bash
# opencli crowdsec sharing
Sharing is on: attacker IPs seen on this server are reported to CrowdSec.
```
</details>

Turn it off or on with:

```bash
opencli crowdsec sharing off
opencli crowdsec sharing on
```

<details>
  <summary>Example output</summary>

```bash
# opencli crowdsec sharing off
Sharing turned off.
```
</details>

Changing the setting restarts CrowdSec.

## Refresh

```bash
opencli crowdsec refresh
```

Copies `csf.allow`, OpenAdmin's login whitelist and the server's own public IPs into the `openpanel` allowlist and reloads CrowdSec so it reads the logs of new domains. It prints nothing when it succeeds. It runs on its own when a domain is added or one of the lists changes, so you only need it after editing a list by hand on a server where the path unit is off.

## Uninstall

```bash
opencli crowdsec uninstall
```

<details>
  <summary>Example output</summary>

```bash
# opencli crowdsec uninstall
Stopping CrowdSec...
Removing packages...
...
Removing configuration...
Uninstall complete.
```
</details>

Removes both packages, the firewall tables with all bans, `/etc/crowdsec`, `/var/lib/crowdsec`, the package repository and the entry in *OpenAdmin > Services*.

## Bans

Bans are managed with CrowdSec's own `cscli`:

```bash
cscli decisions list
cscli decisions add --ip 203.0.113.5 --duration 24h --reason "spam"
cscli decisions delete --ip 203.0.113.5
```
