# Configuration Files Reference

This page lists the configuration files used across the OpenPanel stack: the **OpenPanel** user panel, **OpenAdmin** admin panel, **opencli** command-line tool, and the default files shipped by [openpanel-configuration](https://github.com/stefanpejcic/openpanel-configuration), deployed to `/etc/openpanel/` on install.

Unless noted otherwise, all paths are on the **host filesystem**, not inside containers. Files under `/etc/openpanel/` are considered defaults/templates, most are copied into a user's home directory (`/home/<username>/...`) on account creation, where the user's own copy takes over.

:::danger
Manually editing these files can break the panel or be overwritten during updates. Prefer changing settings from **OpenAdmin > Settings** (or the relevant panel UI) whenever an option is exposed there.
:::

:::info File owner and permissions
Since 2.0.40 the OpenPanel container runs as the system user `openpanel` instead of root. The files it reads that have passwords or keys belong to `root:openpanel` with mode `0640`: `openpanel.config`, `secret.key`, `container_my.cnf`, `backup.env` and `gavran.env`. The folders `gavran/` and `openpanel/core/users/` have the same owner and group, with mode `0750`. Keep the owner, group and mode when you edit or restore them, otherwise OpenPanel can't read them or doesn't start. To fix one:

```bash
# a file
chown root:openpanel <file> && chmod 640 <file>
# one of the two folders
chown root:openpanel <folder> && chmod 750 <folder>
```

`/etc/openpanel/*/archives/`, `matomo/credentials`, `wordpress/screenshots/`, `php/extensions_table.json`, `openpanel/php/api_versions.json` and `/var/log/openpanel/user/` belong to `openpanel:openpanel`, because OpenPanel writes to them.
:::

## Panel core settings

| Path | Used by | Format | Purpose |
|---|---|---|---|
| `/etc/openpanel/openpanel/conf/openpanel.config` | OpenPanel, OpenAdmin, opencli | `key=value` | Main panel settings: license key, enabled modules, session/2FA settings, nameservers, update settings |
| `/etc/openpanel/openpanel/secret.key` | OpenPanel, OpenAdmin | raw text (hex) | Signing key for session cookies/CSRF |
| `/etc/openpanel/openpanel/grant.key`, `grant.pub` | opencli | raw text | Keys OpenPanel logins are signed and checked with. `grant.key` is readable only by root, each server has its own, don't copy them to another one |
| `/etc/openpanel/openpanel/grant.revoked/list.json` | opencli | JSON | Logins that ended early (logout, password change, suspended, renamed or deleted account), as hashes. Entries are removed after 13 hours, don't edit or delete it |
| `/etc/openpanel/openpanel/grant.enforce` | opencli | flag file | File agents refuse connections without a signed login while it exists, don't delete it |
| `/etc/openpanel/openpanel/default_locale` | OpenPanel | text | Default UI locale |
| `/etc/openpanel/openpanel/translations/` | OpenPanel, OpenAdmin | dir | Translation catalogs |
| `/etc/openpanel/openpanel/features/default.txt`, `<plan>.txt` | OpenPanel, OpenAdmin | text list | Feature flags available per plan |
| `/etc/openpanel/openpanel/quota_report.json` | OpenPanel, OpenAdmin | JSON | Cached disk/quota usage report |
| `/etc/openpanel/openpanel/conf/custom_dashboard_section.json` | OpenPanel, OpenAdmin | JSON | Admin-injected custom dashboard content |
| `/etc/openpanel/openpanel/conf/knowledge_base_articles.json` | OpenPanel, OpenAdmin, opencli | JSON | Cached "how-to" / knowledge base links |
| `/etc/openpanel/openpanel/conf/domain_restriction.txt` | OpenAdmin, opencli | text list | Domains forbidden from being added by users |
| `/etc/openpanel/openpanel/conf/blacklist_useragents.txt` | OpenAdmin, opencli | text list | Blocked user-agents (bot/scraper blocking) |
| `/etc/openpanel/openpanel/conf/public_suffix_list.dat` | opencli | text | Public suffix (TLD) list, used for DNS zone-apex handling |
| `/etc/openpanel/openpanel/custom_code/custom.css`, `custom.js`, `in_header.html`, `in_footer.html` | OpenPanel, OpenAdmin | CSS/JS/HTML | User-editable custom code injected into the panel UI (Enterprise), read on `openpanel` restart |
| `/etc/openpanel/openpanel/custom_code/robots.txt`, `security.txt` | OpenPanel | text | Overrides for the panel's default `robots.txt` / `security.txt` |
| `/etc/openpanel/openpanel/custom_code/welcome.html` | opencli | HTML | Welcome message placed in every new mailbox (Enterprise) |
| `/etc/openpanel/openpanel/custom_code/run_on_startup` | OpenPanel | script | Your own commands, run each time OpenPanel starts |
| `/root/openpanel_run_after_update` | opencli | script | Your own commands, run after every OpenPanel update |
| `/etc/openpanel/openpanel/service/pagespeed.api` | OpenPanel, OpenAdmin | text | PageSpeed Insights API key |
| `/etc/openpanel/openpanel/brand/` | OpenPanel, OpenAdmin | images | Logo and favicon uploaded in OpenAdmin |
| `/etc/openpanel/openpanel/brand-apps/` | Golub, Gavran | images, env | Name, logos and favicon from OpenAdmin for Golub and Gavran, written by OpenAdmin |
| `/etc/openpanel/openpanel/templates/`, `templates/themes.yml` | OpenPanel, OpenAdmin | dir | Installed [OpenPanel themes](/docs/articles/dev-experience/openpanel-themes) and the list of available ones |
| `/etc/openpanel/openpanel/plugins/`, `plugins/plugins.yml` | OpenPanel, OpenAdmin | dir | Installed [OpenPanel plugins](/docs/articles/dev-experience/openpanel-plugins) and the list of available ones |
| `/etc/openpanel/openpanel/hooks/` | opencli | scripts | Your own [scripts that run before or after an opencli command](/docs/articles/dev-experience/openpanel-pre-post-hooks) |
| `/etc/openpanel/openpanel/user_report_status.json` | opencli | JSON | Result of the last `opencli user-report` for all accounts |
| `/etc/openpanel/skeleton/` | opencli | dir | Template files copied into every new user's account directory |
| `/etc/openpanel/no_port` | opencli | flag file | Marker file |
| `/etc/openpanel/disable_openpanel_terminal_ui` | OpenPanel | flag file | Turns off the containers' terminal in OpenPanel while it exists |
| `/etc/openpanel/upgrade/skip_versions` | opencli | text list | Versions to skip during `opencli update` |
| `/etc/openpanel/upgrade/pending_scripts` | opencli | text list | Update scripts that still have to run, for example after an interrupted update. Don't edit it |

### Per-user account data: `/etc/openpanel/openpanel/core/users/<username>/`

| Path | Format | Purpose |
|---|---|---|
| `ip.json` | JSON | User's dedicated IP assignment |
| `logintoken.txt` | text | Token for opening the account from OpenAdmin without a password |
| `.lastlogin` | text | Last login timestamp |
| `aliases.yml` | YAML | Cached email alias list |
| `emails.yml` | YAML | Cached email account list |
| `notifications.yaml` | YAML | Per-user notification preferences |
| `activity.log`, `custom_message.html` | text/HTML | Activity log, suspension message (OpenAdmin) |

### Per-website data

| Path | Purpose |
|---|---|
| `/etc/openpanel/openpanel/websites/` | Per-website metadata directory: PageSpeed results, their `history/` and `cache_speed/` measurements |
| `/var/www/html/<domain>` | Document root inside the account's containers (base dir for File Manager), on the host `/home/<user>/docker-data/volumes/<user>_html_data/_data/<domain>` |

## OpenAdmin settings

| Path | Format | Purpose |
|---|---|---|
| `/etc/openpanel/openadmin/config/admin.ini` | INI | Main OpenAdmin settings (incl. `email_storage_location`) |
| `/etc/openpanel/openadmin/secret.key` | text | Session/auth secret key |
| `/etc/openpanel/openadmin/users.db` | SQLite | OpenAdmin user accounts database |
| `/etc/openpanel/openadmin/config/notifications.ini` | INI | Sentinel/notification thresholds |
| `/etc/openpanel/openadmin/config/backups.ini` | INI | System backup settings |
| `/etc/openpanel/openadmin/config/rbl.txt` | text list | Mail blocklists the server's IP is checked against once a day |
| `/etc/openpanel/openadmin/config/realtime_scan.ini` | INI | Real-time malware scanning settings |
| `/etc/openpanel/openadmin/cluster/cluster.json` | JSON | This server's cluster identity, never copy it to another server |
| `/etc/openpanel/openadmin/summaries/` | JSON | Daily summaries shown on the OpenAdmin dashboard |
| `/etc/openpanel/openadmin/config/services.json` | JSON | Service enable/status list |
| `/etc/openpanel/openadmin/config/features.json` | JSON | Feature toggle config |
| `/etc/openpanel/openadmin/config/log_paths.json` | JSON | Custom log file paths shown in the log viewer |
| `/etc/openpanel/openadmin/config/forbidden_usernames.txt` | text list | Blacklisted usernames for new accounts |
| `/etc/openpanel/openadmin/config/reseller_template.json` | JSON | Default template applied to new resellers |
| `/etc/openpanel/openadmin/email_templates/` | HTML | Your own versions of the emails OpenAdmin sends: `email_new_user.html`, `email_user_notifications.html`, `email_admin_notifications.html` and `email_daily_system_report.html` |
| `/etc/openpanel/openadmin/config/shortcuts.json` | JSON | UI shortcut/menu definitions |
| `/etc/openpanel/openadmin/config/quick_start.dismissed`, `/etc/openpanel/openadmin/tour.skip` | flag file | Onboarding/tour dismissal flags |
| `/etc/openpanel/openadmin/ssh_whitelist.conf` | text | Login whitelist: IPs that don't trigger SSH and OpenAdmin login notifications and are never blocked by CrowdSec |
| `/etc/openpanel/openadmin/resellers/<name>.json` | JSON | Per-reseller configuration (allowed plans, etc.) |
| `/etc/openpanel/openadmin/reseller_plans/<name>.json` | JSON | [Reseller Packages](/docs/admin/plans/reseller_packages) |
| `/etc/openpanel/openadmin/service/openadmin.service` | systemd unit | Installed as the `admin` systemd service |
| `/usr/local/admin/custom.css` | CSS | Custom OpenAdmin UI override |
| `/usr/local/admin/modules/security/csf.pl` | script | ConfigServer Firewall control script |
| `/usr/local/admin/core/search/filtered.json`, `filter.json` | JSON | Command-palette / search index |
| `/usr/local/admin/templates/emails/` | dir | Admin email report templates |

## Docker / Podman & containers

| Path | Format | Purpose |
|---|---|---|
| `/etc/openpanel/docker/compose/docker-compose.yml`, `.env` | YAML/env | Main podman/docker-compose stack (mysql, redis, openpanel, caddy, bind9, ftp, phpMyAdmin, Gavran, clamav) |
| `/etc/openpanel/docker/compose/nodejs.yml`, `python.yml` | YAML | Compose overlays for Node.js/Python app hosting (`java.yml`, `ruby.yml`, `dotnet.yml` and `n8n.yml` for Java, Ruby, .NET and n8n) |
| `/etc/openpanel/docker/compose/2.0/docker-compose.yml`, `.env`, `autostart.services` | YAML/env/text | Per-account container stack template for new accounts, servers installed before 2.0.35 keep `compose/1.0` as a symlink to it |
| `/etc/openpanel/docker/templates/applications.yml` | YAML | One-click Docker apps offered in the OpenPanel Auto Installer |
| `/etc/openpanel/docker/socket-proxy/` | conf | Proxy that limits what tools in an account's containers can do with its Podman socket |
| `/etc/openpanel/docker/container_hosts` | hosts | Hosts file of the accounts' containers, written by `opencli docker-hosts`. Your own lines go into `container_hosts.custom` |
| `/etc/openpanel/docker/modprobe.txt` | text | Kernel modules loaded at boot (symlinked to `/etc/modules-load.d/podman.conf`) |
| `/etc/openpanel/docker/selinux/pasta_local.pp` | SELinux policy | Rootless podman networking policy |
| `/etc/containers/storage.conf` | conf | Podman storage of the server, includes the image store all accounts share |
| `/etc/containers/containers.conf.d/99-openpanel-net.conf` | conf | Network settings of the accounts' containers, lets them reach the server over its public IP |
| `/etc/containers/containers.conf.d/99-openpanel-selinux.conf` | conf | Turns off SELinux labels for containers, only on servers with SELinux |
| `/etc/containers/registries.conf.d/99-openpanel.conf` | conf | Registry used for image names without one (`docker.io`) |
| `/root/.env` | env | Root-level docker-compose environment (e.g. `CADDY_IMAGE`) |
| `/root/docker-compose.yml` | YAML | Host-level compose stack for core services |
| `/home/<user>/.env` | env | Per-user container stack env vars (`WEB_SERVER`, `MYSQL_TYPE`, etc.) |
| `/home/<user>/docker-compose.yml` | YAML | Per-user container stack definition |
| `/home/<user>/.config/containers/{storage,containers}.conf` | conf | Rootless podman container config |

## Web servers & reverse proxy (Caddy, Nginx, Apache, OpenLiteSpeed, LiteSpeed, OpenResty, Varnish)

| Path | Format | Purpose |
|---|---|---|
| `/etc/openpanel/caddy/Caddyfile` (mounted as `/etc/caddy/Caddyfile` in container) | Caddyfile | Main reverse-proxy config for all websites |
| `/etc/openpanel/caddy/domains/<domain>.conf` | Caddyfile snippet | Per-domain vhost config, incl. WAF toggles |
| `/etc/openpanel/caddy/suspended_domains/<domain>.conf` | Caddyfile snippet | Original vhost of a suspended domain, put back on unsuspend |
| `/etc/openpanel/caddy/templates/*.conf`, `*.html`, `wp.rules` | templates | Domain, suspended-user/domain, WordPress vhost templates |
| `/etc/openpanel/caddy/templates/suspended/<reason>.html` | HTML | [Suspension reason](/docs/admin/domains/file_templates/#suspension-reasons) pages, first line holds the reason name |
| `/etc/openpanel/caddy/redirects.conf` | Caddyfile snippet | Global HTTP redirects (webmail, OpenAdmin port) |
| `/etc/openpanel/caddy/mail_domains/<domain>.conf` | Caddyfile snippet | Certificates for `mail.<domain>` hostnames |
| `/etc/openpanel/caddy/mail_domains/sni.list` | text list | Domains whose `mail.<domain>` uses its own certificate on the mail server, written by `opencli email-sni` |
| `/etc/openpanel/caddy/deny/<user>.ips` | text list | IP addresses blocked by a user for their websites |
| `/etc/openpanel/caddy/botcontrol.conf` | Caddyfile snippet | Bot and AI crawler rules |
| `/etc/openpanel/caddy/ratelimit.conf`, `ratelimit_trusted.conf` | Caddyfile snippet | Rate limits for websites and the IP addresses that skip them, written by `opencli domains-ratelimit` |
| `/etc/openpanel/caddy/coraza_rules.conf`, `check.conf` | Coraza rules | WAF rule set |
| `/etc/openpanel/caddy/coreruleset/rules/*.conf[.disabled]` | OWASP CRS | WAF (Coraza) core rule set |
| `/etc/openpanel/caddy/coreruleset-plugins/` | OWASP CRS | Rule exclusions for popular applications |
| `/etc/openpanel/caddy/virtual-patching/` | Coraza rules | OpenPanel Rule Set, rules for single WordPress vulnerabilities |
| `/etc/openpanel/caddy/ssl/custom/`, `ssl/certs/`, `ssl/acme-v02.api.letsencrypt.org-directory/` | dir | Custom and Let's Encrypt SSL certificate storage |
| `/etc/openpanel/nginx/nginx.conf` | conf | Default Nginx template |
| `/etc/openpanel/nginx/user-nginx.conf` | conf | Per-user Nginx include, copied to `/home/<user>/nginx.conf` |
| `/etc/openpanel/nginx/vhosts/openpanel_proxy.conf` | conf | Reverse-proxy vhost for the panel itself |
| `/etc/openpanel/nginx/vhosts/1.1/docker_*.conf`, `nginx_proxy_headers.txt` | conf | Per-website vhost templates for each webserver (nginx, apache, openresty, openlitespeed, litespeed) |
| `/etc/openpanel/nginx/certs/cert.crt`, `cert.key` | PEM | Self-signed certificate for the connection between Caddy and the users' webservers on the server itself, generated for each server on installation |
| `/etc/openpanel/nginx/default_page.html` | HTML | Placeholder page for new websites |
| `/etc/openpanel/nginx/cloudflare.inc` | conf | Cloudflare real-IP restore config |
| `/etc/openpanel/apache/httpd.conf` | conf | Apache template, copied to `/home/<user>/httpd.conf` |
| `/etc/openpanel/openlitespeed/httpd_config.conf` | conf | OpenLiteSpeed template, copied to `/home/<user>/openlitespeed.conf` |
| `/etc/openpanel/openlitespeed/start.sh` | script | Container entrypoint |
| `/etc/openpanel/litespeed/httpd.conf`, `start.sh` | conf/script | LiteSpeed template, copied to `/home/<user>/litespeed.conf`, and its container entrypoint |
| `/etc/openpanel/openresty/nginx.conf` | conf | OpenResty template, copied to `/home/<user>/openresty.conf` |
| `/etc/openpanel/varnish/default.vcl`, `default` | VCL | Varnish cache config, copied to `/home/<user>/default.vcl` |
| `/home/<user>/nginx.conf`, `openresty.conf`, `openlitespeed.conf`, `litespeed.conf`, `httpd.conf`, `default.vcl` | - | Per-user generated webserver configs |
| `/var/log/caddy/domlogs/` | dir | Per-domain access logs |
| `/var/log/caddy/domain_traffic.json` | JSON | Requests and server errors per hour of each domain for the last 49 hours, OpenAdmin updates it every 10 minutes. If you delete it, it's counted again from the access logs |
| `/var/log/caddy/stats/` | dir | GoAccess stats data |
| `/var/log/caddy/coraza_waf/all.log` | JSON-lines | Coraza WAF audit log of all domains, `transaction.server_id` is the domain (older versions wrote one `<domain>.log` per domain) |
| `/etc/openpanel/goaccess/GeoLite2-*.tar.gz` | MaxMind DB | GeoIP data for GoAccess |

## DNS (BIND9)

| Path | Format | Purpose |
|---|---|---|
| `/etc/bind/named.conf`, `named.conf.local`, `named.conf.options`, `named.conf.default-zones` | BIND conf | Core BIND9 configuration, DNS cluster settings |
| `/etc/bind/zones/<domain>.zone` | BIND zone | Per-domain DNS zone file |
| `/etc/bind/zones/backups/` | dir | Zone file backups |
| `/etc/bind/rndc.key` | key | BIND RNDC key |
| `/etc/openpanel/bind9/zone_template.txt`, `zone_template_ipv6.txt` | template | Templates used when generating new DNS zones |

## Mail (OpenMail / Dovecot / Postfix)

| Path | Format | Purpose |
|---|---|---|
| `/usr/local/mail/openmail/compose.yml` | YAML | Mail server docker-compose stack |
| `/usr/local/mail/openmail/mailserver.env`, `.env` | env | docker-mailserver environment config |
| `/usr/local/mail/openmail/golub.env` | env | Golub webmail settings |
| `/usr/local/mail/openmail/docker-data/roundcube/db/` | SQLite | Roundcube contacts, identities and settings |
| `/etc/openpanel/openpanel/dovecot_master.key`, `golub_sso.key` | raw text | Keys for opening webmail from the panel without a password, readable only by root |
| `/usr/local/mail/openmail/docker-data/dms/config/postfix-accounts.cf` | conf | Postfix mail account list |
| `/usr/local/mail/openmail/docker-data/dms/config/postfix-regex.cf` | conf | Postfix regex/alias rules |
| `/usr/local/mail/openmail/docker-data/dms/config/postfix-send-access.cf`, `postfix-receive-access.cf` | conf | Mailboxes that may not send or receive email |
| `/usr/local/mail/openmail/docker-data/dms/config/dovecot-quotas.cf` | conf | Mailbox size limits |
| `/usr/local/mail/openmail/docker-data/dms/config/opendkim/keys/` | dir | Per-domain DKIM signing keys |
| `/usr/local/mail/openmail/docker-data/dms/mail-logs/mail.log` | log | Mail server log |
| `/usr/local/mail/openmail/postfwd/postfwd.cf` | conf | Postfwd policy config (per-domain sending limits) |
| `/etc/dms-settings` | conf | docker-mailserver settings snapshot, inside the mail server container |
| `/etc/openpanel/email/snappymail` | dir | SnappyMail webmail config |

## FTP

| Path | Format | Purpose |
|---|---|---|
| `/etc/openpanel/ftp/vsftpd.conf` (mounted as `/etc/vsftpd/vsftpd.conf`) | conf | vsftpd server config |
| `/etc/openpanel/ftp/all.users` | text | Master FTP user list |
| `/etc/openpanel/ftp/users/` | dir | Per-user FTP account config |
| `/etc/openpanel/ftp/server.conf` | conf | FTP server settings (e.g. hostname) |
| `/etc/openpanel/ftp/filezilla.conf`, `cyberduck.conf` | template | FTP client-config templates served to users |
| `/etc/openpanel/ftp/start_vsftpd.sh` | script | Container entrypoint |

## PHP

| Path | Format | Purpose |
|---|---|---|
| `/etc/openpanel/php/ini/<version>.ini` | php.ini | Default php.ini per PHP version (5.6–8.6), mounted into containers |
| `/etc/openpanel/php/options.txt` | text | Default PHP option definitions shown in the panel |
| `/etc/openpanel/php/extensions_table.json` | JSON | Table of installable PHP extensions |
| `/etc/openpanel/openpanel/php/api_versions.json` | JSON | Cached list of available PHP versions |
| `/etc/openpanel/php/composer/*.phar` | binary | Composer versions installed into user containers |
| `/etc/openpanel/php/ioncube/` | dir | ionCube loaders per PHP version |
| `/etc/openpanel/php/snuffleupagus/` | rules | Snuffleupagus PHP protection rules |
| `/home/<user>/php.ini/<version>.ini` | php.ini | Per-user, per-version PHP config |
| `/home/<user>/php.ini/options.txt` | text | Per-user PHP option overrides |

## Databases (MySQL/MariaDB, PostgreSQL)

| Path | Format | Purpose |
|---|---|---|
| `/etc/my.cnf` | my.cnf (INI) | Database login of root and opencli, a link to `/etc/openpanel/mysql/host_my.cnf` |
| `/etc/openpanel/mysql/host_my.cnf` | my.cnf | Root login to the OpenPanel database, readable only by root |
| `/etc/openpanel/mysql/container_my.cnf` | my.cnf | OpenPanel's own database user, `openpanel_ui`, it can't read passwords or change logins. Change both with [`opencli db-password`](/docs/opencli/db/) |
| `/etc/openpanel/mysql/user.cnf` | conf | Default MySQL/MariaDB server config for user containers |
| `/etc/openpanel/mysql/keys.txt` | text | Allow-list of editable `my.cnf` keys for users |
| `/etc/openpanel/mysql/initialize/1.1/plans.sql` | SQL | Seeds the panel database with default hosting plans |
| `/etc/openpanel/mysql/scripts/dump.sh` | script | DB dump/backup helper mounted into containers |
| `/etc/openpanel/mysql/phpmyadmin/pma.php`, `config.inc.php` | PHP conf | phpMyAdmin container config |
| `/etc/openpanel/gavran/gavran.env` | env | Gavran database manager settings |
| `/home/<user>/custom.cnf` | my.cnf | User's MySQL resource-limit config override |
| `/home/<user>/my.cnf` | my.cnf | User's MySQL root client credentials |
| `/etc/openpanel/postgres/postgresql.conf` | conf | Default PostgreSQL config template |
| `/etc/openpanel/postgres/keys.txt` | text | Allow-list of editable PostgreSQL config keys |
| `/home/<user>/postgre_custom.conf` | conf | Per-user PostgreSQL config override |

## Cron

| Path | Format | Purpose |
|---|---|---|
| `/etc/cron.d/openpanel` | crontab | System-wide cron jobs for OpenPanel (do not edit manually) |
| `/etc/openpanel/ofelia/users.ini` | INI | Template cron config, copied to `/home/<user>/crons.ini` |
| `/home/<user>/crons.ini` | INI | Per-user scheduled job definitions, run by [`opencli docker-crons`](/docs/opencli/docker/#cron-jobs) |
| `/var/log/openpanel/user/cron/<user>.log` | text | Output of the user's cron jobs |

## Backups

| Path | Format | Purpose |
|---|---|---|
| `/etc/openpanel/backups/backup.env` | env | Default backup destination/schedule template |
| `/etc/openpanel/backups/customized.template` | Go template | Backup success/failure notification message template |
| `/home/<user>/backup.env` | env | Per-user backup destination config (S3/WebDAV/SSH/Azure) |

## Firewall & security

| Path | Format | Purpose |
|---|---|---|
| `/etc/csf/csf.conf` | conf | ConfigServer Firewall main config |
| `/etc/csf/csf.deny` | text | CSF deny list |
| `/etc/csf/csf.allow`, `csf.ignore` | text | IP addresses CSF always lets in, and ones it never blocks |
| `/usr/local/csf/bin/csfpre.sh`, `csfpost.sh` | script | Rules for the containers' network, run by CSF on every restart (copied from `/etc/openpanel/csf/`) |
| `/etc/openpanel/csf/csf.blocklists` | text | CSF blocklist sources |
| `/etc/sysconfig/imunify360/integration.conf` | conf | Imunify360 panel integration config |
| `/etc/sysconfig/imunify360/malware-filters-admin-conf/ignored.txt` | text | Files ignored by malware scanning |
| `/etc/pam.d/imunify360-deny` | PAM conf | Deny rule for blocked SSH logins |
| `/etc/openpanel/imunify/panel.key` | text | Key OpenPanel opens the ImunifyAV page with, written by `opencli imunify start` |
| `/etc/openpanel/wordpress/vulnerability/` | dir | Cached WordPress vulnerability database |
| `/etc/ssh/sshd_config` | conf | SSH daemon config (port, root login) |
| `~/.ssh/authorized_keys` | OpenSSH | Per-user SSH keys |

## WordPress & app installers

| Path | Format | Purpose |
|---|---|---|
| `/etc/openpanel/wordpress/htaccess/apache.htaccess`, `litespeed.htaccess` | .htaccess | Default `.htaccess` per webserver engine |
| `/etc/openpanel/wordpress/mu-plugin.php` | PHP | Must-use plugin injected into new WordPress installs |
| `/etc/openpanel/wordpress/sets/plugins.txt`, `themes.txt` | text list | Default plugin/theme bundles offered in the installer |
| `/etc/openpanel/wordpress/sets/profiles/` | dir | Named sets of plugins and themes to pick from when installing WordPress |
| `/etc/openpanel/wordpress/screenshots/` | dir | Cached screenshots of websites |
| `/etc/openpanel/wordpress/wp-cli.phar` (mounted as `/usr/local/bin/wp`) | binary | WP-CLI |
| `/etc/openpanel/<app>/archives/` (wordpress, joomla, matomo, mediawiki, moodle, nextcloud, opencart, prestashop) | dir | Cached installer archives per application |
| `/etc/openpanel/matomo/credentials` | text | Stored Matomo admin credentials |

## System integration

| Path | Format | Purpose |
|---|---|---|
| `/etc/passwd`, `/etc/shadow`, `/etc/group` | system | User/group accounts, read/modified by `opencli` user management |
| `/etc/subuid`, `/etc/subgid` | system | Subordinate UID/GID ranges for rootless podman |
| `/etc/fstab` | system | Checked/modified for storage/quota mounts |
| `/etc/hosts` | system | Updated with domain/IP mappings |
| `/etc/logrotate.d/openpanel`, `caddy-logs`, `syslog` | logrotate | Log rotation rules |
| `/etc/systemd/system/openpanel-broker.service`, `openpanel-fsagent@.service`, `openpanel-fsagent@.socket`, `openpanel-fsagent-system.service`, `openpanel-fsagent-system.socket` | systemd unit | [Services the OpenPanel container works through](/docs/articles/dev-experience/openpanel-system-services) instead of root access |
| `/run/openpanel/broker/`, `/run/openpanel/fs/` | sockets | Sockets of those services, created on every start |
| `/etc/tmpfiles.d/openpanel-broker.conf` | tmpfiles.d | Creates the folders of those sockets on boot |
| `/etc/sysctl.d/90-openpanel.conf` | sysctl | Kernel settings for a hosting server, change them there and run `sysctl --system` |
| `/etc/sysctl.d/91-openpanel-dirty.conf` | sysctl | Limits how much unwritten data stays in RAM, only on servers with more than 8 GB of RAM |
| `/etc/sysctl.d/92-openpanel-zswap.conf` | sysctl | Swap setting for servers with zswap |
| `/etc/tmpfiles.d/openpanel-thp.conf` | tmpfiles.d | Sets transparent huge pages to `madvise` so databases use less RAM, since 2.1.0 and only on servers that had `always` |
| `/etc/systemd/system/openpanel-zswap.service` | systemd unit | Compresses unused memory of accounts in RAM. Change it with `systemctl edit openpanel-zswap` |
| `/etc/systemd/system/openpanel-reclaim.service`, `openpanel-reclaim.timer` | systemd unit | Every 5 minutes moves a little unused memory of accounts into zswap |
| `/etc/systemd/system/openpanel-iocost.service` | systemd unit | Makes the disk priority of accounts work, runs on boot |
| `/etc/systemd/system/openpanel-quota-enforce.service` | systemd unit | Turns on disk limits of accounts on boot |
| `/etc/systemd/system/user@.service.d/delegate.conf` | systemd drop-in | Lets accounts' containers have their own CPU, memory, disk and process limits |
| `/etc/openpanel/ssh/admin_welcome.sh` | script | SSH login MOTD/welcome script |
| `/root/openpanel_restart_needed`, `openadmin_restart_needed`, `openadmin_is_disabled`, `disable_openadmin_reboot_ui`, `disable_openadmin_terminal_ui`, `disable_2087_port` | flag files | Restart/feature-disable state flags |
| `/tmp/.openpanel_license_cache.json` | JSON | Cached license validation result |

## Logs

The ones used most are also in [**OpenAdmin > Services > Log Files**](/docs/admin/services/logs/).

| Path | Purpose |
|---|---|
| `/var/log/openpanel/user/access.log`, `error.log`, `failed_login.log` | OpenPanel requests, errors and failed logins |
| `/var/log/openpanel/admin/access.log`, `error.log`, `api.log` | OpenAdmin requests, errors and API calls |
| `/var/log/openpanel/admin/login.log`, `failed_login.log` | OpenAdmin logins and failed logins |
| `/var/log/openpanel/admin/notifications.log` | OpenAdmin notifications |
| `/var/log/openpanel/admin/cron.log` | System cron jobs |
| `/var/log/openpanel/admin/opencli.log` | opencli commands |
| `/var/log/openpanel/admin/docker-backup.log` | Backups of accounts |
| `/var/log/openpanel/admin/system-backup.log`, `system-backup-runs.jsonl` | System backups and the list of their runs |
| `/var/log/openpanel/admin/imports/`, `transfers/`, `migrations/` | One log per imported backup, account transfer and server migration |
| `/var/log/openpanel/admin/realtime_scan.log` | Files found by real-time malware scanning |
| `/var/log/openpanel/admin/smtp_block.log` | Blocked attempts to send email past the mail server |
| `/var/log/openpanel/admin/email-quotas.log` | Runs of `opencli email-quotas` |
| `/var/log/openpanel/admin/cluster_update.log` | Updates of the servers in a cluster |
| `/var/log/openpanel/admin/sentinel_snapshots.jsonl` | Server load history for the OpenAdmin dashboard |
| `/var/log/openpanel/admin/crashlog/`, `reports/` | Reports on high server load and from `opencli report`, deleted after 7 days |
| `/var/log/openpanel/updates/<version>.log` | One log per OpenPanel update |

## Related documentation

* [OpenPanel system services](/docs/articles/dev-experience/openpanel-system-services)
* [`opencli config`](/docs/opencli/config/)
* [OpenAdmin system crons](../server/openadmin-system-crons.md)
* [How to free up disk space on Linux](../server/how-to-free-up-disk-space-on-linux.md)
