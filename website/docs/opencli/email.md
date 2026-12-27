---
sidebar_position: 8
---

# Emails 

The following commands are available **for OpenPanel Enterprise** users:

## MailServer

Using the `opencli email-server` command you can install and manage the mailserver:

```bash
opencli email-server
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server
Usage:

opencli email-server status                           Show status
opencli email-server config                           Show configuration
opencli email-server install                          Install the email server  
opencli email-server start                            Start the email server
opencli email-server stop                             Stop the email server
opencli email-server restart                          Restart the email server
opencli email-server queue                            Show mail queue
opencli email-server flush                            Flush mail queue
opencli email-server view   <queue id>                Show mail by queue id
opencli email-server unhold <queue id> [<queue id>]   Release mail that was put "on hold" (marked with '!')
opencli email-server unhold ALL                       Release all mails that were put "on hold" (marked with '!')
opencli email-server delete <queue id> [<queue id>]   Delete mail from queue
opencli email-server delete ALL                       Delete all mails from queue
opencli email-server fail2ban [<ban|unban> <IP>]      Interact with fail2ban
opencli email-server fail2ban log                     Show fail2ban log
opencli email-server ports                            Show published ports
opencli email-server postconf                         Show postfix configuration
opencli email-server logs [-f]                        Show logs. Use -f to 'follow' the logs
opencli email-server login                            Run container shell
opencli email-server supervisor                       Interact with supervisorctl
opencli email-server pflogsumm                        Generate summary reports
opencli email-server dkim                             Generate a DKIM key for every domain that has none
opencli email-server postfwd                          Enable/disable postfwd rate-limiting and edit limits
opencli email-server uninstall                        Uninstall the email server
opencli email-server update-check                     Check for container package updates
opencli email-server update-packages                  Update container packages
opencli email-server versions                         Show versions
```
</details>

### Install

To install mailserver:

```bash
opencli email-server install
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server install
Installing the mailserver...
Cloning into '/usr/local/mail/openmail'...
...
```
</details>

Once the mailserver is up, the install runs `opencli email-server dkim` in the background, so domains that were added before the mailserver get their DKIM keys too.


### Start

To start the mailserver:

```bash
opencli email-server start
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server start
Starting mailserver...
MailServer started successfully.
```
</details>


### Restart

To restart the mailserver:

```bash
opencli email-server restart
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server restart
Restarting the mailserver...
MailServer stopped successfully.
MailServer started successfully.
```
</details>


### Stop

To stop the mailserver:

```bash
opencli email-server stop
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server stop
Stopping the mailserver...
MailServer stopped successfully.
```
</details>


### Status

To view current mailserver status:

```bash
opencli email-server status
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server status
Container:    Up 21 minutes (healthy)

Version:      v14.0.0


Packages:     Updates available

Ports:        25/tcp -> 0.0.0.0:25
              25/tcp -> [::]:25
              143/tcp -> 0.0.0.0:143
              143/tcp -> [::]:143
              465/tcp -> 0.0.0.0:465
              465/tcp -> [::]:465
              587/tcp -> 0.0.0.0:587
              587/tcp -> [::]:587
              993/tcp -> 0.0.0.0:993
              993/tcp -> [::]:993

Postfix:      Mail queue is empty

Supervisor:   amavis                           RUNNING   pid 910, uptime 0:20:23
              changedetector                   RUNNING   pid 949, uptime 0:20:23
              cron                             RUNNING   pid 803, uptime 0:20:25
              dovecot                          RUNNING   pid 813, uptime 0:20:25
              mailserver                       RUNNING   pid 8, uptime 0:21:06
              opendkim                         RUNNING   pid 848, uptime 0:20:24
              opendmarc                        RUNNING   pid 864, uptime 0:20:24
              postfix                          RUNNING   pid 876, uptime 0:20:24
              rsyslog                          RUNNING   pid 807, uptime 0:20:25
              update-check                     RUNNING   pid 822, uptime 0:20:24
              clamav                           STOPPED   Not started
              fail2ban                         STOPPED   Not started
              fetchmail                        STOPPED   Not started
              mta-sts-daemon                   STOPPED   Not started
              postgrey                         STOPPED   Not started
              postsrsd                         STOPPED   Not started
              rspamd                           STOPPED   Not started
              rspamd-redis                     STOPPED   Not started
              saslauthd_ldap                   STOPPED   Not started
              saslauthd_mysql                  STOPPED   Not started
              saslauthd_pam                    STOPPED   Not started
              saslauthd_rimap                  STOPPED   Not started
              saslauthd_shadow                 STOPPED   Not started
```
</details>




### Config

To view active mailserver configuration:

```bash
opencli email-server config
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server config
ACCOUNT_PROVISIONER='FILE'
AMAVIS_LOGLEVEL='0'
CLAMAV_MESSAGE_SIZE_LIMIT='25M'
DEFAULT_RELAY_HOST=''
DMS_VMAIL_GID='5000'
DMS_VMAIL_UID='5000'
DOVECOT_INET_PROTOCOLS='ipv4'
DOVECOT_MAILBOX_FORMAT='maildir'
DOVECOT_TLS='no'
ENABLE_AMAVIS='1'
ENABLE_CLAMAV='0'
ENABLE_DNSBL='0'
ENABLE_FAIL2BAN='0'
ENABLE_FETCHMAIL='0'
ENABLE_GETMAIL='0'
ENABLE_IMAP='1'
ENABLE_MANAGESIEVE='0'
ENABLE_OAUTH2='0'
ENABLE_OPENDKIM='1'
ENABLE_OPENDMARC='1'
ENABLE_POLICYD_SPF='1'
ENABLE_POP3='0'
ENABLE_POSTGREY='0'
ENABLE_QUOTAS='1'
ENABLE_RSPAMD='0'
ENABLE_RSPAMD_REDIS='0'
ENABLE_SASLAUTHD='0'
ENABLE_SPAMASSASSIN='0'
```
</details>

### Queue

To view current mail queue:

```bash
opencli email-server queue
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server queue
-Queue ID-  --Size-- ----Arrival Time---- -Sender/Recipient-------
4XbLqK2mPz*    1842 Wed Sep 24 10:12:05  wordpress@example.com
                                         customer@gmail.com

-- 2 Kbytes in 1 Request.
```
</details>

### Flush Queue

To flush current mail queue:

```bash
opencli email-server flush
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server flush
Queue flushed.
```
</details>

### View

To view mail by queue id:

```bash
opencli email-server view <queue id>
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server view 4XbLqK2mPz
*** ENVELOPE RECORDS deferred/4/4XbLqK2mPz ***
message_size:            1842             421               1               0            1842               0
message_arrival_time: Wed Sep 24 10:12:05 2026
sender: wordpress@example.com
...
*** MESSAGE CONTENTS deferred/4/4XbLqK2mPz ***
...
```
</details>


### Unhold

To release a specific mail that was put "on hold" (marked with '!'):
```bash
opencli email-server unhold <queue id> [<queue id>]
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server unhold 4XbLqK2mPz
postsuper: 4XbLqK2mPz: released from hold
postsuper: Released 1 message
```
</details>

To release ALL mails that are put "on hold" (marked with '!'):
```bash
opencli email-server unhold ALL
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server unhold ALL
postsuper: Released 3 messages
```
</details>

### Delete

To delete specific mail from queue:
```bash
opencli email-server delete <queue id>
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server delete 4XbLqK2mPz
postsuper: 4XbLqK2mPz: removed
postsuper: Deleted: 1 message
```
</details>

To delete multiple mails from wueue using their queue IDs :
```bash
opencli email-server delete <queue id> [<queue id>] [<queue id>] [<queue id>]
```

To delete ALL mails from queue:
```bash
opencli email-server delete ALL
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server delete ALL
postsuper: Deleted: 12 messages
```
</details>

### Fail2Ban

To interact with fail2ban:
```bash
opencli email-server fail2ban
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server fail2ban
Banned in custom:        198.51.100.23
Banned in postfix-sasl:  203.0.113.77
```
</details>

To ban IP address using fail2ban:
```bash
opencli email-server fail2ban ban <IP>
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server fail2ban ban 198.51.100.23
Banned custom IP: 1
```
</details>

To unban IP address using fail2ban:
```bash
opencli email-server fail2ban unban <IP>
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server fail2ban unban 198.51.100.23
Unbanned IP from postfix-sasl: 1
```
</details>

To view fail2ban logs:
```bash
opencli email-server fail2ban log
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server fail2ban log
2026-09-24 09:41:02,114 fail2ban.actions [512]: NOTICE  [postfix-sasl] Ban 203.0.113.77
...
```
</details>


### Postfix

To view current postfix configuration:
```bash
opencli email-server postconf
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server postconf
2bounce_notice_recipient = postmaster
access_map_defer_code = 450
access_map_reject_code = 554
address_verify_cache_cleanup_interval = 12h
address_verify_default_transport = $default_transport
address_verify_local_transport = $local_transport
address_verify_map = btree:$data_directory/verify_cache
address_verify_negative_cache = yes
address_verify_negative_expire_time = 3d
address_verify_negative_refresh_time = 3h
address_verify_pending_request_limit = 5000
address_verify_poll_count = ${stress?{1}:{3}}
address_verify_poll_delay = 3s
address_verify_positive_expire_time = 31d
address_verify_positive_refresh_time = 7d
...
```
</details>

### Logs

Display mailserver logs:
```bash
opencli email-server logs
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server logs
[   INF   ]  Welcome to docker-mailserver v14.0.0
[   INF   ]  Checking configuration
[   INF   ]  Configuring mail server
[   INF   ]  Starting daemons
[   INF   ]  mail.example.com is up and running
...
```
</details>

Use -f to 'follow' the logs:
```bash
opencli email-server logs -f
```

### pflogsumm

Generate HTML reports from mail logs:
```bash
opencli email-server pflogsumm
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server pflogsumm
Generating reports...
Generating email statistics reports.. This can take a while.
Done, adding reports to OpenAdmin interface
Completed
```
</details>

### Rate-limiting (postfwd)

Show whether outgoing email rate-limiting (postfwd) is enabled, it is when Postfix sends its recipient checks to postfwd (`check_policy_service inet:postfwd:10040` in `docker-data/dms/config/postfix-main.cf`):
```bash
opencli email-server postfwd
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server postfwd
Rate-limiting is currently ENABLED.
```
</details>

Enable or disable rate-limiting. `enable` adds the postfwd check in front of the mailserver's current `smtpd_recipient_restrictions` and sets `smtpd_policy_service_default_action = DUNNO`, so emails are still sent (without limits) if postfwd is down. Both are written to `postfix-main.cf` next to any other overrides and applied with `postconf` and `postfix reload`, without restarting the mailserver. `disable` removes them again and stops postfwd.
```bash
opencli email-server postfwd enable
opencli email-server postfwd disable
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server postfwd enable
Rate-limiting has been ENABLED.

# opencli email-server postfwd disable
Rate-limiting has been DISABLED.
```
</details>

View or edit the rate-limiting rules (postfwd is reloaded after editing, the hourly counters are kept):
```bash
opencli email-server postfwd view
opencli email-server postfwd edit
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server postfwd view
id=limit_stefan_example_com ; sasl_username=~.+@example.com$ ; protocol_state==RCPT
                action=set(op_account=stefan)
id=limit_stefan_rate ; sasl_username=~.+@example.com$ ; protocol_state==RCPT
                action=rate(op_account/100/3600/450 4.7.1 sorry, OpenPanel account reached limit of 100 emails per hour)
...
```
</details>

Rules for users and domains are generated with [`opencli email-ratelimit`](#rate-limits).

Any `opencli email-server postfwd` command also updates the postfwd service in `compose.yml` to start with `CACHE=0` and `EXTRA=--summary=600 --noidlestats --keep_rates` and recreates the container if that changed, cached answers aren't counted and a reload would otherwise reset the hourly counters. It also removes `depends_on: postfwd` from the mailserver service. A mailserver created with that dependency blocks removing postfwd, in that case the command prints how to recreate both (`podman rm -f --depend postfwd && cd /usr/local/mail/openmail && podman-compose up -d`, email is down for about a minute).

### Supervisor

Interact with the supervisor:
```bash
opencli email-server supervisor
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server supervisor
amavis                           RUNNING   pid 910, uptime 0:38:23
changedetector                   RUNNING   pid 949, uptime 0:38:23
clamav                           STOPPED   Not started
cron                             RUNNING   pid 803, uptime 0:38:25
dovecot                          RUNNING   pid 813, uptime 0:38:25
fail2ban                         STOPPED   Not started
fetchmail                        STOPPED   Not started
mailserver                       RUNNING   pid 8, uptime 0:39:06
mta-sts-daemon                   STOPPED   Not started
opendkim                         RUNNING   pid 848, uptime 0:38:24
opendmarc                        RUNNING   pid 864, uptime 0:38:24
postfix                          RUNNING   pid 876, uptime 0:38:24
postgrey                         STOPPED   Not started
postsrsd                         STOPPED   Not started
rspamd                           STOPPED   Not started
rspamd-redis                     STOPPED   Not started
rsyslog                          RUNNING   pid 807, uptime 0:38:25
saslauthd_ldap                   STOPPED   Not started
saslauthd_mysql                  STOPPED   Not started
saslauthd_pam                    STOPPED   Not started
saslauthd_rimap                  STOPPED   Not started
saslauthd_shadow                 STOPPED   Not started
update-check                     RUNNING   pid 822, uptime 0:38:24
```
</details>

### Login

Login as root user to the mailserver container:
```bash
opencli email-server login
```
Opens an interactive `bash` shell inside the mailserver container. Type `exit` to leave it.

### Ports

Display ports currently in use by the mailserver:
```bash
opencli email-server ports
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server ports
Published ports:

25/tcp -> 0.0.0.0:25
25/tcp -> [::]:25
143/tcp -> 0.0.0.0:143
143/tcp -> [::]:143
465/tcp -> 0.0.0.0:465
465/tcp -> [::]:465
587/tcp -> 0.0.0.0:587
587/tcp -> [::]:587
993/tcp -> 0.0.0.0:993
993/tcp -> [::]:993
```
</details>


### Update Check

Check for container package updates:
```bash
opencli email-server update-check
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server update-check
...
Listing... Done
libssl3/oldstable-security 3.0.15-1~deb12u1 amd64 [upgradable from: 3.0.14-1~deb12u2]
```
</details>

### Update Packages

Update container packages:
```bash
opencli email-server update-packages
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server update-packages
...
The following packages will be upgraded:
  libssl3 openssl
2 upgraded, 0 newly installed, 0 to remove and 0 not upgraded.
Do you want to continue? [Y/n]
```
</details>



### Versions

Display versions:
```bash
opencli email-server versions
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server versions
Mailserver:    v14.0.0

amavisd-new:   1:2.13.0-3
clamav:        1.0.3+dfsg-1~deb12u1
dovecot-core:  1:2.3.19.1+dfsg1-2.1
fail2ban:      1.0.2-2
fetchmail:     6.4.37-1
getmail6:      6.18.11-2
rspamd:        3.8.4-1~93fa4f6dc~bookworm
opendkim:      2.11.0~beta2-8+deb12u1
opendmarc:     1.4.2-2+b1
postfix:       3.7.10-0+deb12u1
spamassassin:  4.0.0-6
supervisor:    4.2.5-1
```
</details>


### Uninstall

To uninstall the mailserver:

```bash
opencli email-server uninstall
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-server uninstall
Uninstalling the mailserver...
Are you sure you want to uninstall the MailServer and remove all its configuration? (y/n)
y
MailServer uninstalled successfully.
```
</details>



### Debug

Add `--debug` to any `email-server` command to display verbose information.

## Usage

`opencli email-usage` refreshes `/etc/openpanel/openpanel/core/users/<USERNAME>/emails.yml`, the cached list of a user's email accounts with their disk usage and quota that OpenPanel reads. The mailserver must be running.

Refresh a single user:

```bash
opencli email-usage <USERNAME>
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-usage stefan
Updated /etc/openpanel/openpanel/core/users/stefan/emails.yml (3 email accounts)
```
</details>

Refresh all users:

```bash
opencli email-usage --all
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-usage --all
Updated /etc/openpanel/openpanel/core/users/stefan/emails.yml (3 email accounts)
Skipped demo: user not found in the database.
Updated /etc/openpanel/openpanel/core/users/testuser/emails.yml (0 email accounts)
```
</details>

Users that aren't in the database (for example suspended accounts) are skipped and their file is left unchanged.

When an email account reaches 90% of its quota, the user gets an email listing those accounts if the [notifications module](/docs/admin/settings/modules/#notifications) is enabled and they have `notify_email_quota_limit` turned on. It's sent once per account, and again only after usage drops below 90% and reaches it again.

## Webmail

Display current webmail domain:

```bash
opencli email-webmail
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-webmail
webmail.example.com
```
</details>

Set 'webmail.example.com' as a webmail domain:

```bash
opencli email-webmail domain webmail.example.com
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-webmail domain webmail.example.com
Webmail domain updated to https://webmail.example.com
```
</details>

Add `--debug` to display verbose information.

Display the webmail client users get, `roundcube` (the default) or `golub`:

```bash
opencli email-webmail client
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-webmail client
roundcube
```
</details>

Switch the webmail client to [Golub](https://github.com/stefanpejcic/Golub):

```bash
opencli email-webmail client golub
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-webmail client golub
Roundcube (Webmail) removed successfully.
Golub (Webmail) added successfully.
Webmail client is now golub.
```
</details>

Only one client runs at a time, both are served on port 8080 behind the webmail domain. The choice is saved as `WEBMAIL_CLIENT` in `/usr/local/mail/openmail/mailserver.env`, and the mailserver restarts bring back the chosen client. Switching to Golub creates the single sign-on key `/etc/openpanel/openpanel/golub_sso.key` and `/usr/local/mail/openmail/golub.env`, so OpenPanel users log into Golub without a password like with Roundcube. Switch back with `opencli email-webmail client roundcube`.

## Mail hostnames (SNI) {#email-sni}

Give `mail.<domain>` and `webmail.<domain>` of every domain their own certificate, served by SNI in Dovecot and Postfix, so mail apps that connect to `mail.<domain>` don't get a certificate name mismatch:
```bash
opencli email-sni
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-sni
Added "import /etc/openpanel/caddy/mail_domains/*.conf" to /etc/openpanel/caddy/Caddyfile
example.com: mail.example.com, webmail.example.com
Mailserver serves its own certificate to mail.<domain> of: example.com
```
</details>

For each domain it checks on public DNS (1.1.1.1, then 8.8.8.8) whether `mail.<domain>` and `webmail.<domain>` resolve to this server, and writes the ones that do to `/etc/openpanel/caddy/mail_domains/<domain>.conf`, which the Caddyfile imports. Caddy issues and renews their certificates, `webmail.<domain>` proxies to the same webmail as the hostname's webmail domain. A domain whose `mail.` doesn't point here gets nothing, one that moved away is removed, and a failed lookup leaves the domain as it is. At most 20 new domains are added per run, each name is its own Let's Encrypt order. Names Caddy already serves, such as the hostname's webmail domain or a domain added as `mail.<domain>`, are skipped.

Once Caddy has a certificate, the domain gets a `local_name` block in `docker-data/dms/config/dovecot-sni.conf` (included from `dovecot.cf`) and a line in the `postfix-sni` map, which `tls_server_sni_maps` in `postfix-main.cf` points to. Both are applied with `doveadm reload` and `postfix reload`, only when a file or a certificate changed, and stay after a mailserver restart. Clients that don't send SNI still get the hostname certificate. This needs TLS on the mailserver: without a hostname certificate (`SSL_TYPE` empty in `mailserver.env`) only the Caddy part runs.

The domains the mailserver serves are written to `/etc/openpanel/caddy/mail_domains/sni.list`. OpenPanel and OpenAdmin show `mail.<domain>` on **Connect devices** for those domains when their MX points to this server.

It runs every 4 hours from cron, for the new domain after `opencli domains-add`, and `opencli domains-delete` runs `opencli email-sni remove <domain>`. Options:

- `--domain=example.com` checks only that domain.
- `--quiet` prints only errors.

Remove a domain's mail names from Caddy, Dovecot and Postfix:
```bash
opencli email-sni remove example.com
```

Show the domains that have mail names and whether the mailserver serves their certificate yet:
```bash
opencli email-sni list
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-sni list
example.com	served by the mailserver
shop.example.net	waiting for certificate
```
</details>

## Rate limits

`opencli email-ratelimit` generates postfwd rate-limiting rules for users and domains, based on the `max_hourly_email` limit of their plan. The limit is per account: each domain gets a rule that tags its emails with the account (`set(op_account=<USERNAME>)`) and a counting rule with the shared id `limit_<USERNAME>_rate`, so emails from all domains of the account add up to one hourly limit.

Emails count for the account whose mailbox logged in to send them, whatever the sender address is. Each recipient counts as one email. Mail that comes in from other servers is not counted.

Show current rules:
```bash
opencli email-ratelimit
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-ratelimit
=== /usr/local/mail/openmail/postfwd/postfwd.cf ===
id=limit_stefan_example_com ; sender=~.+@example.com$ ; protocol_state==RCPT
                action=set(op_account=stefan)
id=limit_stefan_rate ; sender=~.+@example.com$ ; protocol_state==RCPT
                action=rate(op_account/100/3600/450 4.7.1 sorry, OpenPanel account reached limit of 100 emails per hour)

---
5 lines total
```
</details>

Regenerate rules for all users:
```bash
opencli email-ratelimit --all-users
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-ratelimit --all-users
OK: stefan limit=100/hr domain=example.com
OK: stefan limit=100/hr domain=example.net
OK: demo limit=50/hr domain=demo.net
---
Generated 15 lines written to /usr/local/mail/openmail/postfwd/postfwd.cf
```
</details>

Regenerate rules for a single user (removes their rules, re-fetches their domains and adds them again):
```bash
opencli email-ratelimit --username=<USERNAME>
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-ratelimit --username=stefan
Updating rules for user: stefan
OK: stefan limit=100/hr domain=example.com
OK: stefan limit=100/hr domain=example.net
---
Done. 15 lines in /usr/local/mail/openmail/postfwd/postfwd.cf
```
</details>

Add or update the rule for a single domain:
```bash
opencli email-ratelimit --domain=<DOMAIN>
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-ratelimit --domain=example.com
Updating rule for domain: example.com
Updating: limit_stefan_example_com
OK: stefan limit=100/hr domain=example.com
---
```
</details>

Remove rules for a user or a domain:
```bash
opencli email-ratelimit --delete-user=<USERNAME>
opencli email-ratelimit --delete-domain=<DOMAIN>
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-ratelimit --delete-user=demo
Deleting all rules for user: demo
Removed all rules for user 'demo'.
---
Done. 10 lines in /usr/local/mail/openmail/postfwd/postfwd.cf

# opencli email-ratelimit --delete-domain=example.net
Deleting rule for domain: example.net
Removed rule: limit_stefan_example_net
---
Done. 5 lines in /usr/local/mail/openmail/postfwd/postfwd.cf
```
</details>

Add `--skip-reload` to not reload postfix after the change.

Show how much of the hourly limit accounts have used, for all users or one:
```bash
opencli email-ratelimit --usage
opencli email-ratelimit --usage=<USERNAME>
opencli email-ratelimit --usage=<USERNAME> --json
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-ratelimit --usage
demo: 0 of 50 emails this hour (demo.net)
stefan: 42 of 100 emails this hour, resets at 14:20 (example.com, example.net)

# opencli email-ratelimit --usage=stefan --json
[{"username":"stefan","limit":100,"used":42,"resets_at":1797600000,"domains":["example.com","example.net"]}]
```
</details>

The hour starts with the first email and the counter goes back to 0 when it ends, `resets_at` is that time as a Unix timestamp, or 0 when nothing was sent. Rejected emails count too, so `used` can go over the limit. Domains with a custom limit have their own counter and line. Accounts without a limit are not listed.

Email users whose account reached the hourly limit:
```bash
opencli email-ratelimit --notify
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-ratelimit --notify
stefan: 37 email(s) rejected, user notified.
demo: 4 email(s) rejected, already notified today.
```
</details>

It reads the last 30 minutes of the mailserver log for emails rejected by the hourly limit and emails each account's owner once a day, if they have [Hourly email limit reached](/docs/panel/account/notifications/#hourly-email-limit-reached) turned on. It runs every 30 minutes from cron, and does nothing when the mailserver isn't running.

## Track delivery {#email-track}

`opencli email-track` fills and reads the history behind [OpenPanel > Email > Track delivery](/docs/panel/emails/track_delivery/). It works only when the [`email_track`](/docs/admin/settings/modules/#email-track) module is enabled. Every user has their own database in `/etc/openpanel/openpanel/core/users/<USERNAME>/email_track.db`.

### Sync

Read new lines of the mail server log into the databases. Runs from cron every minute, so there is usually no need to run it:

```bash
opencli email-track sync [--quiet]
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-track sync
Saved or updated 54 emails.
```
</details>

### List emails

Show sent and received emails of one, several or all users, newest first:

```bash
opencli email-track list --user=<USERNAME>[,<USERNAME>...] | --all [--search=<TEXT>] [--direction=in|out] [--status=<STATUS>] [--from=<UNIX TIME>] [--to=<UNIX TIME>] [--limit=<N>] [--offset=<N>] [--json]
```

- `--search` finds the text in addresses, message IDs and server answers.
- `--status` is `delivered`, `queued`, `failed`, `rejected` or `blocked`.
- `--limit` is 50 by default and 500 at most.
- `--json` also has every step of the delivery and the user of each email.
- `--offset` goes at most 50,000 emails back, use the filters to find older ones.

<details>
  <summary>Example output</summary>

```bash
# opencli email-track list --user=stefan --limit=2
TIME                 DIRECTION  STATUS     FROM -> TO
2026-12-18 12:43:39  in         delivered  customer@example.net -> info@example.com
2026-12-18 12:07:05  out        rejected   shop@example.com -> customer@example.net
                     553 5.7.1 <shop@example.com>: Sender address rejected: not owned by user info@example.com
2 of 56 emails from the last 10 days.
```
</details>

### Status

Show how many emails and how much disk every user has:

```bash
opencli email-track status [--json]
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-track status
Module: enabled
History: 10 days
Last sync: 2026-12-18 12:44:01

USER                    EMAILS        SIZE  OLDEST
stefan                      56      0.1 MB  2026-12-09
```
</details>

### Delete history

Delete the history of one user or of all users. New emails are still saved:

```bash
opencli email-track clear --user=<USERNAME>
opencli email-track clear --all
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-track clear --user=stefan
Email history of user stefan deleted.
```
</details>

### Rebuild

Delete the history of all users and read it again from the current and the last rotated mail log. Emails that are only in older logs are lost:

```bash
opencli email-track rebuild
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-track rebuild
Email history of 1 users deleted.
Saved 56 emails from the mail server logs.
```
</details>

## Fix mail permissions

A mailbox has to belong to the user its domain is on, otherwise email to it can be delayed and then returned to the sender. Set the correct owner for all domains:
```bash
opencli email-quotas
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-quotas
2026-12-27 10:30:00 : Total mail domains in /var/mail/: [2]
2026-12-27 10:30:00 : [*] DOMAIN: example.com [1/2]
2026-12-27 10:30:00 : USERNAME: stefan - CONTEXT: stefan (UID: 1003)
...
2026-12-27 10:30:01 : Setting the UID of 1 accounts in /usr/local/mail/openmail/docker-data/dms/config/postfix-accounts.cf
2026-12-27 10:30:06 : /var/mail/example.com: owner of 12 files changed to 1003:1003
...
2026-12-27 10:30:06 : Finished processing a total of 2 domains.
```
</details>

Or only for some addresses or domains:
```bash
opencli email-quotas info@example.com example.net
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-quotas info@example.com example.net
2026-12-27 10:31:00 : Total mail domains in /var/mail/: [2]
...
2026-12-27 10:31:01 : Finished processing a total of 2 domains.
```
</details>

It corrects the UID in `postfix-accounts.cf` first, waits until the mail server uses it, and then changes only files that have a wrong owner. When something could not be changed it prints the error and exits with code 1. Runs are logged to `/var/log/openpanel/admin/email-quotas.log`.

A domain's mail folder that was moved with a symlink is followed when emails are stored in one place for the whole server, but not in users' home folders. Domains that aren't on the server anymore are skipped.

To only see which mailboxes have a wrong owner, without changing anything, add `--check`:
```bash
opencli email-quotas --check
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-quotas --check
info@example.com: the mail server delivers as UID 5000, should be 1003
sales@example.com: example.com/sales/cur/1.mail belongs to UID 0, should be 1003
Checked 12 mailboxes, 2 with a wrong owner.
```
</details>

The exit code is 1 when there are any. With `--check --json`:
```bash
opencli email-quotas --check --json
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-quotas --check --json
{"checked":12,"wrong":[{"email":"info@example.com","reason":"the mail server delivers as UID 5000, should be 1003"}],"errors":[]}
```
</details>

## Default addresses

Write the default (catch-all) addresses set in the panel to the mailserver:
```bash
opencli email-default_sync
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-default_sync
```
</details>

The panel keeps each domain's default address in `postfix-regex.cf`. This writes a rule for each one to `postfix-regexp.cf`, the file docker-mailserver reads, between `# BEGIN opencli email-default_sync` and `# END opencli email-default_sync`, and keeps the file's other lines. A rule takes mail only for addresses of the domain that are not a mailbox or alias, with or without a `+tag`. A domain gets a rule only while it has a mailbox or alias on this server: the mailserver accepts mail only for those domains, and Postfix applies the rules to every recipient, so a rule for any other domain would only redirect the mail this server's users send to it. A default address that points to an address on a domain of this server gets a rule only while that address is a mailbox or alias. It prints nothing when it succeeds. It runs on its own when a default address is set or removed, when email accounts or aliases are added or deleted, when a user is restored or transferred, and when a domain or user with a default address is deleted. Adding a domain removes any default address an older delete left behind for it, so it never reaches the domain's previous owner.

Default addresses set before this command existed start working at the next email account or alias change on the server, or right away after one `opencli email-default_sync`.

Most mail to made-up addresses is spam with a forged sender. Two kinds of default address accept that mail and bounce it later, and the bounces go from this server's IP to whoever the sender claims to be:

- An address outside this server, or an alias that forwards outside. The receiver may refuse the forwarded spam. With SRS, which `opencli domain set` turns on when the panel uses a hostname, it passes SPF, but the forged sender has no DKIM signature, so DMARC still fails. Without SRS, SPF fails too.
- A full mailbox. The quota check at RCPT sees only the made-up address, which has no mailbox, so the mail is refused only after it has been accepted.

## Outgoing port 25 block

Malware on a hacked website usually sends spam by connecting straight to other mail servers on port 25, which skips the mail server, its hourly limits and its logs. This command turns on CSF's `SMTP_BLOCK` for port 25 only, so those connections are refused for every account. Websites can still send through the OpenPanel mail server, and through outside services on ports 465 and 587. The mail server itself, root and the `mail` group are not blocked. It works without the mail server installed and is also on OpenAdmin > Security > [SMTP restrictions](/docs/admin/security/smtp-restrictions/). It is on by default on servers installed with 2.0.39 or later, servers installed earlier keep their setting.

Show whether the block is on:
```bash
opencli email-smtp-block
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-smtp-block
Outgoing port 25 block: on
Blocked ports:          25
Allowed accounts:       none
Allowed groups:         mail, mailman
```
</details>

The same as JSON:
```bash
opencli email-smtp-block status --json
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-smtp-block status --json
{"enabled":true,"ports":"25","allow_users":[],"allow_groups":["mail","mailman"]}
```
</details>

Turn it on or off:
```bash
opencli email-smtp-block on
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-smtp-block on
Outgoing port 25 is now blocked for every account. Websites can still send through the OpenPanel mail server, and on ports 465 and 587.
```
</details>

```bash
opencli email-smtp-block off
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-smtp-block off
Outgoing port 25 is no longer blocked.
```
</details>

Let one account connect to port 25 while the block is on, for a site that sends through an outside service on port 25, and take it off the list again:
```bash
opencli email-smtp-block allow stefan
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-smtp-block allow stefan
'stefan' can connect to port 25 while the block is on.
```
</details>

```bash
opencli email-smtp-block remove stefan
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-smtp-block remove stefan
'stefan' is blocked like the other accounts again.
```
</details>

The settings are `SMTP_BLOCK`, `SMTP_PORTS` and `SMTP_ALLOWUSER` in `/etc/csf/csf.conf`, and every change restarts CSF with `csf -r`. Blocked attempts are logged by the kernel as `*TCP_OUT Blocked*` with the account's `UID`.

## Manage

Run a command inside the mailserver container:
```bash
opencli email-manage <COMMAND> [<ARGS>...]
```

Example:
```bash
opencli email-manage postqueue -p
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-manage postqueue -p
Mail queue is empty
```
</details>

## Emails

`opencli email-setup` command is used to create and manage email accounts. It runs the [docker-mailserver `setup`](https://docker-mailserver.github.io/docker-mailserver/latest/config/setup.sh/) command inside the mailserver container.

Commands that add, change or delete email accounts, aliases, quotas, restrictions, relay settings or Dovecot master accounts print no output when they succeed and exit with a non-zero code when they fail. If the mailserver is not running, or podman reports it as running but commands can't be executed inside it, the change is written directly to the mailserver configuration files and this warning is shown:

<details>
  <summary>Example output</summary>

```bash
# opencli email-setup email add info@example.com 'StrongPass1'
Warning: 'openadmin_mailserver' is not running - writing directly to mailserver config files instead.
```
</details>

After adding an account this way, the mailserver is recreated in the background if it is still not responding 15 seconds later. docker-mailserver doesn't stay up without an email account, so this is the normal path for the first account on a new server.

To view a list of all available sub-commands:

```bash
opencli email-setup help
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-setup help
SETUP(1)

NAME
    setup - 'docker-mailserver' Administration & Configuration CLI

SYNOPSIS
    setup [ OPTIONS... ] COMMAND [ help | ARGUMENTS... ]

    COMMAND := { email | alias | quota | dovecot-master | config | relay | fail2ban | debug } SUBCOMMAND
...
```
</details>

### List emails

To view a list of all email addresses on server:

```bash
opencli email-setup email list
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-setup email list
* stefan@example.com ( 5.4M / 1G ) [0%]
* info@example.com ( 12K / ~ ) [0%]
```
</details>

### Create email

To create new email account:

```bash
opencli email-setup email add <EMAIL ADDRESS> [<PASSWORD>]
```

Add `--send-welcome` to also put a setup guide straight into the new mailbox. It's made from the [welcome email template](/docs/admin/settings/custom_code/#welcome-email) `/etc/openpanel/openpanel/custom_code/welcome.html` and saved with `doveadm` in the background, so nothing is sent over SMTP. If the template doesn't exist, no message is added.

```bash
opencli email-setup email add <EMAIL ADDRESS> [<PASSWORD>] --send-welcome
```

### Change password

To change password for email account:

```bash
opencli email-setup email update <EMAIL ADDRESS> [<PASSWORD>]
```

### Delete email

To delete an email account:

```bash
opencli email-setup email del [ OPTIONS... ] <EMAIL ADDRESS> [ <EMAIL ADDRESS>... ]
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-setup email del info@example.com
Do you want to delete the mailbox as well (removing all mails)? [Y/n] y
```
</details>


### Restrict email

To suspend sending or receving of emails for an email account:

```bash
opencli email-setup email restrict <add|del|list> <send|receive> [<EMAIL ADDRESS>]
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-setup email restrict list send
info@example.com		REJECT
```
</details>



## Aliases

The `opencli email-setup alias` command is used to manage email aliases:



### List Aliases

To list all email aliases:
```bash
opencli email-setup alias list
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-setup alias list
* sales@example.com stefan@example.com
* contact@example.com info@example.com
```
</details>

### Add Alias

To create a new email alias:
```bash
opencli email-setup alias add <EMAIL ADDRESS> <RECIPIENT>
```


### Delete Alias

To delete existing email alias:
```bash
opencli email-setup alias del <EMAIL ADDRESS> <RECIPIENT>
```

## Quotas

The `opencli email-setup quota` command is used to manage email quotas:

### Set Quota

To set quota for email account:

```bash
opencli email-setup quota set <EMAIL ADDRESS> [<QUOTA>]
```

### Remove Quota

To remove quota for email account:

```bash
opencli email-setup quota del <EMAIL ADDRESS>
```



## Dovecot Master

[Dovecot Master](https://doc.dovecot.org/2.3/configuration_manual/authentication/master_users/) accounts are used to auto-login from OpenPanel interface to any email address.

`opencli email-setup dovecot-master` 


### List Dovecot Master 

To list all dovecot-master accounts:

```bash
opencli email-setup dovecot-master list
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-setup dovecot-master list
* admin
```
</details>


### Add Dovecot Master 

To create a new dovecot-master account:

```bash
opencli email-setup dovecot-master add <USERNAME> [<PASSWORD>]
```

### Update Dovecot Master 

To chaneg password for existing dovecot-master account:

```bash
opencli email-setup dovecot-master update <USERNAME> [<PASSWORD>]
```

### Add Dovecot Master 

To delete an dovecot-master account:

```bash
opencli email-setup dovecot-master del [ OPTIONS... ] <USERNAME> [ <USERNAME>... ]
```





## DKIM

To manage DKIM use `opencli email-setup config` command:

### Setup DKIM

To setup DKIM:

```bash
opencli email-setup config dkim [ ARGUMENTS... ]
```

With `domain <domain>`, the key is made for that domain only. When this server hosts the domain's DNS zone and the zone has no `mail._domainkey` record yet, the record is added to the zone, the zone serial is raised so secondary DNS servers pick it up, and the zone is reloaded:

```bash
opencli email-setup config dkim domain example.com
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-setup config dkim domain example.com
Creating DKIM private key '/tmp/docker-mailserver/opendkim/keys/example.com/mail.private'
Creating DKIM KeyTable
Creating DKIM SigningTable
Creating DKIM TrustedHosts
DKIM record mail._domainkey was added to the DNS zone of example.com
```
</details>

<details>
  <summary>Example output</summary>

```bash
# opencli email-setup config dkim
Creating DKIM private key '/tmp/docker-mailserver/opendkim/keys/example.com/mail.private'
Creating DKIM KeyTable
Creating DKIM SigningTable
Creating DKIM TrustedHosts
```
</details>

### Generate missing DKIM keys

To generate a DKIM key for every domain that has none:

```bash
opencli email-server dkim
```

Domains that already have a key are left alone. For a domain whose DNS zone is on this server, the `mail._domainkey` record is added to the zone the same way as above. The new keys are loaded with one restart of opendkim at the end. The mailserver has to be running.

`opencli email-server install` runs this in the background, and so does the update to 2.0.34.

<details>
  <summary>Example output</summary>

```bash
# opencli email-server dkim
DKIM key generated for example.com
DKIM record mail._domainkey was added to the DNS zone of example.com
DKIM key generated for example.net
Done: 2 generated, 0 failed.
```
</details>

When there is nothing to do:

<details>
  <summary>Example output</summary>

```bash
# opencli email-server dkim
Every domain already has a DKIM key.
```
</details>

## Email Relay

To setup [email relay](https://en.wikipedia.org/wiki/Open_mail_relay) use `opencli email-setup relay` command:


### Add Auth

To add auth to email relay:

```bash
opencli email-setup relay add-auth <DOMAIN> <USERNAME> [<PASSWORD>]
```

### Add Domain

To add auth domain to email relay:

```bash
opencli email-setup relay add-domain <DOMAIN> <HOST> [<PORT>]
```

### Exclude Auth

To exclude auth from email relay:

```bash
opencli email-setup relay exclude-domain <DOMAIN>
```




## Fail2Ban

[Fail2Ban](https://github.com/fail2ban/fail2ban) is used for restricting and blocking access to email accounts.

To display available options:
```bash
opencli email-setup fail2ban
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-setup fail2ban
Banned in custom:        198.51.100.23
Banned in postfix-sasl:  203.0.113.77
```
</details>

### Ban IP

To ban IP address from accessing mail server:
```bash
opencli email-setup fail2ban ban <IP>
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-setup fail2ban ban 198.51.100.23
Banned custom IP: 1
```
</details>

### UnBan IP

To unban IP address and allow it to access mail server:
```bash
opencli email-setup fail2ban unban <IP>
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-setup fail2ban unban 198.51.100.23
Unbanned IP from postfix-sasl: 1
```
</details>

### View Log

To view the fail2ban log:
```bash
opencli email-setup fail2ban log
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-setup fail2ban log
2026-09-24 09:41:02,114 fail2ban.actions [512]: NOTICE  [postfix-sasl] Ban 203.0.113.77
...
```
</details>


### View Status

To view the fail2ban status:
```bash
opencli email-setup fail2ban status
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-setup fail2ban status
Status
|- Number of jail:	3
`- Jail list:	custom, dovecot, postfix-sasl
```
</details>

## Debug

For debugging emails the following commands are available:

### Fetchmail

[Fetchmail](https://www.fetchmail.info/fetchmail-man.html) is a powerful tool that can be used to debug email:

```bash
opencli email-setup debug fetchmail
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-setup debug fetchmail
fetchmail: No mail for stefan at pop.example.com
```
</details>

### Login

To troubleshoot emaail address login:

```bash
opencli email-setup debug login <COMMANDS>
```
Runs the given commands inside the mailserver container, or opens an interactive shell when no command is given.

### Mail Logs

To view the mailserver logs:
```bash
opencli email-setup debug show-mail-logs
```

<details>
  <summary>Example output</summary>

```bash
# opencli email-setup debug show-mail-logs
Sep 24 10:12:05 mail postfix/smtpd[1834]: connect from unknown[203.0.113.5]
Sep 24 10:12:06 mail postfix/qmgr[876]: 4XbLqK2mPz: from=<wordpress@example.com>, size=1842, nrcpt=1 (queue active)
Sep 24 10:12:07 mail postfix/smtp[1840]: 4XbLqK2mPz: to=<customer@gmail.com>, relay=gmail-smtp-in.l.google.com[142.250.27.26]:25, delay=1.4, status=sent (250 2.0.0 OK)
...
```
</details>

