---
sidebar_position: 23
---

# CorazaWAF

`opencli waf` command can be used to enable/disable CorazaWAF on the server, enable/disable WAF per domain, view rules, view statistics, etc.

## Status

```bash
opencli waf status
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf status
CorazaWAF is ENABLED
```
</details>


## Enable
To enable the WAF and ensure it is used for new domains, run:

Response body inspection is turned off (`SecResponseBodyAccess Off` in `/etc/openpanel/caddy/coraza_rules.conf`), since buffering every HTML page for the CRS data-leakage checks adds around 230 ms per page.

This also disables the OWASP CRS data-leakage rulesets for stacks OpenPanel doesn't use or rarely hosts, by renaming them to `.conf.disabled`: `RESPONSE-952-DATA-LEAKAGES-JAVA`, `RESPONSE-954-DATA-LEAKAGES-IIS` and `RESPONSE-956-DATA-LEAKAGES-RUBY`. They can be re-enabled from OpenAdmin > Security > CorazaWAF. The Java request ruleset (`REQUEST-944-APPLICATION-ATTACK-JAVA`) stays enabled, it is the one that catches Log4Shell payloads sent in a request header.

WAF is turned on for all existing domains, except domains of users that have it turned off with [`opencli waf user USERNAME disable`](#user).

It is safe to run again, for example after a failed install: an OWASP CRS already downloaded to `/etc/openpanel/caddy/coreruleset` is reused, and a failed rules download keeps the existing `coraza_rules.conf`. The command exits with a non-zero code if the Coraza rules or OWASP CRS can't be downloaded or the web server container fails to restart.

It also downloads the official OWASP CRS rule exclusion plugins for WordPress, Drupal, Nextcloud, DokuWiki, phpBB, XenForo and phpMyAdmin into `/etc/openpanel/caddy/coreruleset-plugins/`. Users can turn these on per domain as *App profiles* in OpenPanel > WAF, so the app's normal requests are not blocked as false positives.

The [OpenPanel Rule Set](#openpanel-rule-set) for WordPress plugins is downloaded too, unless you turned it off.

```bash
opencli waf enable
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf enable
Downloading Coraza rules..
...
Downloading OWASP CRS..
Cloning into '/etc/openpanel/caddy/coreruleset'...
Disabling rulesets not used by the stack..
- Disabled ruleset RESPONSE-952-DATA-LEAKAGES-JAVA
- Disabled ruleset RESPONSE-954-DATA-LEAKAGES-IIS
- Disabled ruleset RESPONSE-956-DATA-LEAKAGES-RUBY
Downloading CRS plugins for app profiles..
- Installed plugin wordpress-rule-exclusions
- Installed plugin drupal-rule-exclusions
...
Enabling WAF module..
Setting container image 'openpanel/caddy-coraza'..
Restarting Web Server to use the new image with CorazaWAF..
...
CorazaWAF is ENABLED
```
</details>


## Disable
To completely disable the WAF for all existing domains (including domains in monitor only mode) and prevent it from being applied to new domains, run:

```bash
opencli waf disable
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf disable
Checking if CorazaWAF is used by any user domains..
WARNING: WAF is still active on some domains:
 - example.com
 - example.net
Do you really want to disable WAF protection on these domains and stop using Coraza WAF on the server? [y/N]: y
Disabling Coraza WAF...
Disabling WAF module...
CorazaWAF is DISABLED: 'waf' module is not enabled in OpenAdmin > Settings > Modules.)
```
</details>

Add `-y` to skip the confirmation prompt:
```bash
opencli waf disable -y
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf disable -y
Checking if CorazaWAF is used by any user domains..
WARNING: WAF is still active on some domains:
 - example.com
 - example.net
Disabling Coraza WAF...
Disabling WAF module...
CorazaWAF is DISABLED: 'waf' module is not enabled in OpenAdmin > Settings > Modules.)
```
</details>



## Domain


### Status
Check if CorazaWAF is enabled (`On`), disabled (`Off`) or in monitor only mode (`DetectionOnly`) for domain:

```bash
opencli waf domain <DOMAIN_NAME>
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf domain example.com
SecRuleEngine is set to On for domain example.com
```
</details>

### Enable
Enable WAF for a domain:

```bash
opencli waf domain <DOMAIN_NAME> enable
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf domain example.com enable
SecRuleEngine On is now set for domain example.com
```
</details>

### Disable
Disable WAF for a domain:

```bash
opencli waf domain <DOMAIN_NAME> disable
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf domain example.com disable
SecRuleEngine Off is now set for domain example.com
```
</details>

### Monitor only

Check and log requests for a domain without blocking anything (`SecRuleEngine DetectionOnly`). Turn blocking back on with `enable`:

```bash
opencli waf domain <DOMAIN_NAME> monitor
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf domain example.com monitor
SecRuleEngine DetectionOnly is now set for domain example.com
```
</details>

### Several domains at once

`enable`, `disable` and `monitor` take any number of domains. Caddy reloads once for all of them:

```bash
opencli waf domain <DOMAIN_NAME> <DOMAIN_NAME> ... <enable|disable|monitor>
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf domain example.com example.net missing.com disable
Domain missing.com not found!
SecRuleEngine Off is now set for domain example.com
SecRuleEngine Off is now set for domain example.net
```
</details>

The enable, disable and monitor commands return once Caddy has reloaded, so the change is live when they finish. If Caddy does not accept its configuration, for example because another domain's file is broken, the domain is put back to the setting it had and the command exits with a non-zero code:

<details>
  <summary>Example output</summary>

```bash
# opencli waf domain example.com enable
Failed setting SecRuleEngine On for domain example.com. Caddy did not accept the configuration, so nothing was changed: adapting config using caddyfile: /etc/openpanel/caddy/domains/example.net.conf:2: unrecognized directive: ...
```
</details>

### App profiles

Show the protection level (`compatibility`, `standard`, `strict`, or `custom` when edited by hand) and the app profiles (CRS plugins) turned on for a domain:

```bash
opencli waf domain <DOMAIN_NAME> plugins
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf domain example.com plugins
Protection level for domain example.com: standard
App profiles active for domain example.com:
 - wordpress
```
</details>

## User

Users can have CorazaWAF turned off for all their domains, including domains they add later. Turning it off creates `/home/<CONTEXT>/waf.disabled`, and `opencli domains-add` sets `SecRuleEngine Off` for new domains of that user while the file exists.

Enable and disable return once Caddy has reloaded. If Caddy does not accept its configuration, the user's domains and the `waf.disabled` file are left as they were and the command exits with a non-zero code.

### Status
Check if CorazaWAF is used for new domains of a user and show the status of each of their domains:

```bash
opencli waf user <USERNAME>
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf user stefan
CorazaWAF is enabled for new domains of user stefan
SecRuleEngine is set to On for domain example.com
SecRuleEngine is set to Off for domain example.net
```
</details>

### Enable
Enable CorazaWAF for all current and new domains of a user (sets `SecRuleEngine On`, monitor only domains too). If the `waf` module is not enabled, only the user's `waf.disabled` file is removed and existing domains are left as they are:

```bash
opencli waf user <USERNAME> enable
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf user stefan enable
- SecRuleEngine On is now set for domain example.com
- SecRuleEngine On is now set for domain example.net
CorazaWAF is now enabled for all current and new domains of user stefan
```
</details>

### Disable
Disable CorazaWAF for all current and new domains of a user:

```bash
opencli waf user <USERNAME> disable
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf user stefan disable
- SecRuleEngine Off is now set for domain example.com
- SecRuleEngine Off is now set for domain example.net
CorazaWAF is now disabled for all current and new domains of user stefan
```
</details>

## Plugins

List the CRS rule exclusion plugins, whether each is installed and on how many domains it is turned on:

```bash
opencli waf plugins
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf plugins
PLUGIN         STATUS     DOMAINS
wordpress      installed  3
drupal         installed  0
nextcloud      installed  1
dokuwiki       installed  0
phpbb          installed  0
xenforo        installed  0
phpmyadmin     missing    0
```
</details>

### Install

Download any missing plugins, for example on servers where WAF was enabled before plugins were added:

```bash
opencli waf plugins install
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf plugins install
- Installed plugin phpmyadmin-rule-exclusions
```
</details>

## Update

Update OWASP CRS and the CRS plugins, then make Caddy load them:

```bash
opencli waf update
```

While the WAF is off, nothing is downloaded, and `opencli waf plugins install` is refused.

Rulesets disabled with a `.conf.disabled` file stay disabled after the update, even if the update brings back the original file.

The updated rules are checked first. If Caddy does not accept them it keeps running the previous ones and the command says so. Otherwise they are loaded in the background with [`opencli waf reload`](#reload), which can take a minute on a server with many domains.

<details>
  <summary>Example output</summary>

```bash
# opencli waf update
- Excluding disabled ruleset rules/RESPONSE-952-DATA-LEAKAGES-JAVA.conf
...
Updating OWASP CRS..
- Kept ruleset RESPONSE-952-DATA-LEAKAGES-JAVA.conf disabled
Update successful.
Updating CRS plugins..
- Updated plugin dokuwiki-rule-exclusions
- Updated plugin drupal-rule-exclusions
...
Caddy is loading the updated rules in the background.
```
</details>

### Update Log

View update log for OWASP CRS:

```bash
opencli waf update log
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf update log
3f2c1a9 Merge pull request #4012 from coreruleset/fix-942440-fp
8d71b0e fix(942440): reduce false positives
...
```
</details>

## OpenPanel Rule Set

The [OpenPanel Rule Set](https://openpanel.com/security/ruleset/) has our own firewall rules (virtual patches) that block attacks on known vulnerabilities in WordPress plugins until the site is updated. Each rule covers one CVE that the OWASP rules miss. Domains with the WordPress [app profile](/docs/panel/security/waf/#app-profiles) use them, other domains don't. The rules are downloaded when the first domain gets that profile, and updated daily after that. `update` downloads nothing while no domain has it or while the WAF is off, and `enable` needs the WAF to be on.

It is on by default and stored in `/etc/openpanel/caddy/virtual-patching/`. Rule IDs are between `41000000` and `41099999`.

Show the version, the number of rules and the domains that use them:

```bash
opencli waf ruleset
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf ruleset
OpenPanel Rule Set is on.
Version: 2026.12.16-134
Rules:   9 for 6 CVEs
Domains: 1 with the WordPress profile
```
</details>

Check for new rules, this also runs every day from cron:

```bash
opencli waf ruleset update
```

The download has to match its SHA-256 checksum and contain only rules with IDs from our range, and Caddy has to accept the configuration. Otherwise the previous rules stay. Caddy is reloaded only when something changed.

Stop or start using the rules on the whole server:

```bash
opencli waf ruleset disable
opencli waf ruleset enable
```

Updates don't turn it back on after `disable`. To turn off a single rule, disable its ID for the domain or the server like any other WAF rule.

## Reload

Make Caddy read the WAF rule files again:

```bash
opencli waf reload
```

Caddy keeps the compiled rules of a domain for as long as the WAF section in the domain's Caddy file stays the same, so `caddy reload`, also with `--force`, does not pick up a change inside a rule file. That covers a ruleset renamed to or from `.conf.disabled`, an edited `coraza_rules.conf`, updated CRS files and updated CRS plugins. This command reloads Caddy in a way that compiles the rules of every domain again. Sites stay online while it runs. It takes about a second per domain and exits with a non-zero code if Caddy does not accept the rules, in which case the previous rules stay active.

`opencli waf update` and the rule set switches in OpenAdmin > Security > CorazaWAF run it for you.

<details>
  <summary>Example output</summary>

```bash
# opencli waf reload
Reloading Caddy so it reads the WAF rule files again..
WAF rules reloaded.
```
</details>

## IDs

List all rule IDs from all enabled sets:

```bash
opencli waf ids
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf ids
/etc/openpanel/caddy/coreruleset/rules/REQUEST-901-INITIALIZATION.conf:901001
/etc/openpanel/caddy/coreruleset/rules/REQUEST-901-INITIALIZATION.conf:901100
...
```
</details>

## Tags

List all rule tags from all enabled sets:

```bash
opencli waf tags
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf tags
/etc/openpanel/caddy/coreruleset/rules/REQUEST-913-SCANNER-DETECTION.conf:application-multi
/etc/openpanel/caddy/coreruleset/rules/REQUEST-913-SCANNER-DETECTION.conf:attack-reputation-scanner
...
```
</details>

## Stats

Get stats from the log.

### Country
```bash
opencli waf stats country
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf stats country
    2000 US
    1501 DE
    1033 BE
     809 SG
     705 SC
     606 ID
     603 IN
     505 NL
     500 RS
     209 CH
     109 FR
     108 PY
     102 BG
      70 CA
```
</details>

### IP
```bash
opencli waf stats ip
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf stats ip
   11069 154.83.103.102
    9038 154.83.103.15
    9038 154.83.103.111
    9038 154.83.103.106
    7007 154.83.103.19
    7007 154.83.103.109
    4069 154.83.103.202
    4069 154.83.103.10
    4062 108.162.221.121
    4055 154.83.103.14
```
</details>

### Path
```bash
opencli waf stats path
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf stats path
    1308 /modules/younitedpay/logo.png
     707 /.git/config
     608 /.env
     304 /.git/HEAD
     301 /wp-content/plugins/WordPressCore/include.php
     301 /php/how-to-fix-file_get_contents-wrapper-is-disabled-error-in-php/
     204 /wp-includes/images/include.php
     203 /wp-includes/widgets/include.php
     201 /.aws/credentials
     109 /wp-content/themes/include.php
```
</details>

### Agent
```bash
opencli waf stats agent
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf stats agent
   10400  Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36
    1909  Mozlila/5.0 (Linux; Android 7.0; SM-G892A Bulid/NRD90M; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/60.0.3112.107 Moblie Safari/537.36
    1308  Go-http-client/2.0
     809  Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36 Edg/134.0.0.0
     702  Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36
     610  Mozilla/5.0 (Windows NT 10.0; WOW64) Gecko/20060309 Firefox/22.0
     600  Mozilla/5.0 (Macintosh; Intel Mac OS X 11_8_4) Gecko/20052101 Firefox/22.0
     544  Mozilla/5.0
     371  Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36 OPR/117.0.0.0
     350  Mozilla/5.0 (Windows; U; MSIE 9.0; Windows NT 10.0; Trident/5.0; WOW64)
```
</details>

### Hourly
```bash
opencli waf stats hourly
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf stats hourly
     14 2025/04/14 00
     14 2025/04/14 10
      7 2025/04/14 19
      7 2025/04/15 18
      7 2025/04/15 22
      7 2025/04/16 00
     14 2025/04/16 10
     14 2025/04/16 11
      7 2025/04/17 04
      7 2025/04/17 07
      7 2025/04/17 12
      7 2025/04/18 01
      7 2025/04/18 06
      7 2025/04/18 07
      7 2025/04/18 10
      7 2025/04/18 19
    469 2025/04/20 07
     14 2025/04/20 08
      7 2025/04/20 14
     14 2025/04/20 18
      7 2025/04/21 15
     14 2025/04/22 05
```
</details>

### Request
```bash
opencli waf stats request
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf stats request
    1803 POST /xmlrpc.php HTTP/1.1
    1408 POST /xmlrpc.php HTTP/2.0
    1038 GET /modules/younitedpay/logo.png HTTP/2.0
     608 GET /.git/config HTTP/1.1
     641 GET /.env HTTP/1.1
     553 POST /api/discussions/137 HTTP/1.1
     334 POST /api/discussions/128 HTTP/1.1
     324 GET /.git/HEAD HTTP/1.1
     301 POST /wp-comments-post.php HTTP/1.1
     214 POST //xmlrpc.php HTTP/2.0
```
</details>

## Count

Display total number of records in the WAF audit log:

```bash
opencli waf count
```

<details>
  <summary>Example output</summary>

```bash
# opencli waf count
12408
```
</details>

