---
sidebar_position: 34
---

# Security status

`opencli security status` checks every security layer on the server in one go and says which ones are on, off or set up unsafely.

The checks run side by side and take 5 to 20 seconds, most of it for the list of waiting OS updates. Nothing is changed on the server.

## Status

```bash
opencli security status
```

Add `--only` to check just some of the layers, for example `opencli security status --only=waf,firewall`.

Prints one line per layer, the ones that need attention first, with the numbers each check found.

<details>
  <summary>Example output</summary>

```bash
# opencli security status
8 of 13 layers on (checked in 6120ms)

warn     os_updates       reboot_needed=false security_updates=12
warn     ssh              password_login=true port=22 root_login=yes
partial  waf              blocked_24h=51 domains=36 domains_off=[example.com example.net] domains_on=34 image=true logged_24h=97 module=true
off      blocklists       enabled=[]
off      realtime_scan    scanner=imunify
on       firewall         deny_count=200 running=true testing=false
on       brute_force      blocks_24h=36 blocks_total=349 ftp_tries=10 mail_tries=5 ssh_tries=5
on       waf_rules        age_days=3 updated=2026-11-30 version=4.31.0
on       bot_control      blocked=1 domains=36 rate_limited=1
on       imunify_scan     interval=month last_scan=2026-12-01 last_scan_files=2394 last_scan_malicious=0
on       clamav           container=stopped module=true on_demand=true
on       auto_repair      license=imunifyAVPlus
on       rbl_server       checked=9 checked_at=2026-12-04 00:00:14 listed=[]
```
</details>

Add `--json` for the full report. `memory_mb` is the memory the layer's service uses right now, swap included, and `took_ms` how long its check took.

```bash
opencli security status --json
```

<details>
  <summary>Example output</summary>

```bash
# opencli security status --json
{
  "checked_at": "2026-12-04T11:38:02Z",
  "took_ms": 6120,
  "layers": [
    {
      "id": "firewall",
      "state": "on",
      "took_ms": 12,
      "facts": {
        "deny_count": 200,
        "running": true,
        "testing": false
      }
    },
    {
      "id": "brute_force",
      "state": "on",
      "memory_mb": 34,
      "took_ms": 310,
      "facts": {
        "blocks_24h": 36,
        "blocks_total": 349,
        "ftp_tries": 10,
        "mail_tries": 5,
        "ssh_tries": 5
      }
    },
    ...
  ]
}
```
</details>

## States

| State | Meaning |
|---|---|
| `on` | Working as it should. |
| `partial` | On, but not everywhere, for example the WAF is off for some domains. |
| `warn` | On or available, but set up unsafely, for example root can log in over SSH with a password. |
| `off` | Installed, but switched off. |
| `missing` | Not installed. |
| `unknown` | The tool did not answer in time. |

## Layers

| ID | What is checked | On when |
|---|---|---|
| `firewall` | CSF is running, `TESTING` in `/etc/csf/csf.conf`, entries in `/etc/csf/csf.deny` | CSF runs and is not in testing mode (`warn` while testing) |
| `brute_force` | lfd is running, `LF_SSHD`, `LF_FTPD`, `LF_SMTPAUTH`, blocks in `/var/log/lfd.log` | lfd runs and `LF_SSHD` is above 0 |
| `blocklists` | lists turned on in `/etc/csf/csf.blocklists` | at least one list is on |
| `waf` | WAF module, the `openpanel/caddy-coraza` image, `SecRuleEngine` per domain in `/etc/openpanel/caddy/domains/`, requests blocked in the last 24 hours | on for every domain (`partial` if some are off) |
| `waf_rules` | OWASP CRS version and age in `/etc/openpanel/caddy/coreruleset` | updated in the last 62 days, `warn` if older |
| `bot_control` | domains that block or rate-limit AI crawlers | `/etc/openpanel/caddy/botcontrol.conf` exists |
| `realtime_scan` | `opencli malware-realtime status --json` | enabled |
| `imunify_scan` | ImunifyAV scan schedule and the last scheduled scan | a schedule is set |
| `clamav` | the `clamav` container | running, or stopped until a scan needs it (`on_demand=true`) |
| `auto_repair` | ImunifyAV license type | a license that can clean files (ImunifyAV+ or Imunify360) |
| `rbl_server` | the last Sentinel blacklist check in `/var/lib/openpanel/rbl/` | the server IP is not listed (`warn` if it is) |
| `os_updates` | waiting security updates (`dnf updateinfo` or `apt-get -s full-upgrade`, once for all repositories and once for the security one), whether a reboot is needed, and on Debian and Ubuntu `kernel_available`, the newest kernel APT offers above the running one, also when it isn't a security update | no security updates are waiting, `warn` if there are, `unknown` if the package manager gives no answer |
| `os` | release name from `/etc/os-release`, its end of security support from [endoflife.date](https://endoflife.date/) (cached a week), the running kernel and the newest one in `/boot`, and `livepatch` when Canonical Livepatch, KernelCare or kpatch patches the running kernel | support ends in more than about six months and no newer kernel waits for a reboot (`partial` within six months, `warn` once support ended or a reboot is waiting without a livepatch) |
| `ssh` | port, root login and password login from `sshd -T`, or from `/etc/ssh/sshd_config` and its `Include` files when sshd gives no answer | `warn` if root can log in with a password |
| `admin_access` | the OpenAdmin port in CSF `TCP_IN` and `csf.allow`, the hostname Caddy serves OpenAdmin on over 443, Basic Auth, whether OpenAdmin is disabled | the login page isn't open to everyone, Basic Auth is on or OpenAdmin is disabled (`partial` if the login page is open to everyone) |
| `api_access` | whether the OpenAdmin API is on, and the same exposure as `admin_access` | the API is off, or not open to everyone (`warn` if it is on and open, Basic Auth doesn't cover `/api`) |
| `ssl` | every domain's certificate (valid, expiring within 14 days, expired, self-signed, none, AutoSSL or custom) and the domains Caddy failed to get a certificate for in the last 24 hours | every domain has a valid certificate (`partial` for missing or self-signed ones, `warn` for expiring or expired ones or a Let's Encrypt rate limit) |
| `ssh_sessions` | who is logged in over SSH now, logins of the last 7 days and failed logins of the last 24 hours from the journal | root didn't log in with a password in the last 7 days (`warn` if it did) |

The OS update check runs with low CPU and disk priority.

The WAF count reads each audit log from the end and stops at the first entry older than 24 hours, so its cost follows the last day's traffic and not the size of the logs. It reads at most 8 MB per log and 256 MB in one run. When a cap cuts the count short, the `waf` layer gets `blocked_24h_capped=true` and the real numbers are higher.
