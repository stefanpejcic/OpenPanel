---
sidebar_position: 1
---

# OpenCLI
OpenPanel uses OpenCLI, a command line interface designed for administrators to manage server from the terminal.

OpenCLI keeps history of used commands and allows you to view last and top 5 used commands:
```bash
# opencli

Usage: opencli <COMMAND> [additional_arguments]

Suggested commands:
  opencli faq                       Display frequently asked questions and answers.
  opencli --help                    List all available OpenCLI commands and their usage.

Recently used commands:
  opencli docker-collect_stats
  opencli faq
  opencli update
  opencli update --check
  opencli user-add

Most commonly used commands:
  opencli admin
  opencli docker-collect_stats
  opencli faq
  opencli update
  opencli update --check
```

OpenCLI has tab-completion for the bash shell built into the binary: `opencli update` writes it to `/usr/local/opencli/lib/completion.bash` and links it from `/etc/bash_completion.d/opencli`. Typing `opencli` and pressing `TAB` suggests all available commands, and pressing `TAB` again after a command suggests its actual arguments, usernames, domain names, plan names, PHP versions, admin logins, FTP accounts, config/notification setting names, and more, all pulled live from the panel database and filesystem so suggestions always match what's actually on the server. It's installed and kept up to date automatically by `opencli update`, which also installs the `bash-completion` package if it's missing. Open a new shell session after updating for it to take effect.

## Help

`opencli help` command generates a list of available OpenCLI commands on the current server:

```
opencli --help
```

As new commands are added gradually, they might not yet be available in your OpenPanel version. To check if a command is available on a server, run `opencli <command> --help`.

<details>
  <summary>Example output</summary>

```bash
opencli admin
Description: Manage OpenAdmin service and Administrators.
Usage: opencli admin <command> [options]
------------------------
opencli api
Description: Check status, enable or disable OpenAdmin API access, and list available API endpoints.
Usage: opencli api <status|on|off|list>
------------------------
opencli backup
Description: Backs up (and restores) OpenPanel/OpenAdmin SYSTEM AND USER
Usage: opencli backup [--restore <ARCHIVE>] [--quiet]
Docs: https://openpanel.com/docs/opencli/backup/
------------------------
opencli config
Description: Get or update a value in the OpenPanel configuration file.
Usage: opencli config <get|update> <setting_name> [new_value]
------------------------
opencli crowdsec
Description: Install and manage CrowdSec (IP reputation and blocking).
Usage: opencli crowdsec [status|install|uninstall|start|stop|sharing|refresh] [--json]
Docs: https://openpanel.com/docs/opencli/crowdsec/
------------------------
opencli db-password
Description: Change the password of the OpenPanel database (root and panel users in openpanel_mysql).
Usage: opencli db-password [--password=<NEW_PASSWORD>] [--no-restart]
------------------------
opencli docker
Description: Open an interactive shell inside a system or user container, picking the user and container via fzf if not given.
Usage: opencli docker [<user> [<container>]]
Docs: https://openpanel.com/docs/opencli/docker/
------------------------
opencli docker-autostart
Description: Prefetch (pull) container images for services listed as autostart, skipping if free disk space is low.
Usage: opencli docker-autostart [-f|--force]
------------------------
opencli docker-backup
Description: Backs up every account whose backups the hosting provider manages, or one with --account.
Usage: opencli docker-backup [--parallel=N | --account=USERNAME]   (skip a user: touch /home/<context>/backup.off)
------------------------
opencli docker-collect_stats
Description: Collect resource usage information for user(s).
Usage: opencli docker-collect_stats <username|--all>
------------------------
opencli docker-crons
Description: Runs the cron jobs of all accounts that are due this minute, started every minute from /etc/cron.d/openpanel.
Usage: opencli docker-crons   |   opencli docker-crons migrate <username|--all>
Docs: https://openpanel.com/docs/opencli/docker/
------------------------
opencli docker-hosts
Description: Write the hosts file that users' new containers start with, so the panel and mail hostnames point at the server.
Usage: opencli docker-hosts [--show | --apply [USERNAME] [--restart]]
------------------------
opencli docker-logs
Description: Display log sizes for user and system containers
Usage: opencli docker-logs [--all|--system|--users|<USERNAME>]
------------------------
opencli docker-update
Description: Check for image updates across root's stack and every
Usage: opencli docker-update [IMAGE] [-y|--yes] [--dry-run] [--no-php-move] [--parallel=N]
------------------------
opencli domain
Description: View and set domain/ip for accessing panels.
Usage: opencli domain [set <domain_name> | ip] [--debug] [--no-restart]
------------------------
opencli domains-add
Description: Add a domain name for user.
Usage: opencli domains-add <DOMAIN_NAME|.onion> <USERNAME> [--docroot DOCUMENT_ROOT] [--php_version N.N] [--skip_caddy] [--skip_vhost] [--skip_containers] [--skip_dns] [--skip-sentinel] [--keep-permissions] [--with-www] [--debug] [--hs_ed25519_public_key KEY --hs_ed25519_secret_key KEY]
------------------------
opencli domains-all
Description: Lists all domain names currently hosted on the server.
Usage: opencli domains-all [--docroot] [--php_version] [--json]
------------------------
opencli domains-cloudflare
Description: Enable/disable/check Cloudflare-only access to domains.
Usage: opencli domains-cloudflare <enable|disable|status> <DOMAIN_NAME [DOMAIN_NAME...]|--all> [-y]
------------------------
opencli domains-delete
Description: Delete a domain name.
Usage: opencli domains-delete <DOMAIN_NAME> [--debug]
------------------------
opencli domains-dns
Description: Manage DNS zones and the DNS server via subcommands (create, delete, reload, list, check, start/stop/restart, etc).
Usage: opencli domains-dns <reconfig|check|reload|show|list|create|delete|default|count|config|start|restart|hard-restart|stop> [DOMAIN] [-y]
------------------------
opencli domains-dnssec
Description: Enable DNSSEC for a domain, re-sign the zone after changes, or check its DNSSEC status.
Usage: opencli domains-dnssec <DOMAIN> [--update | --check]
------------------------
opencli domains-docroot
Description: View and change docroot for a domain.
Usage: opencli domains-docroot <DOMAIN_NAME> [update <DOCROOT>] [--debug]
------------------------
opencli domains-edit
Description: Open a domain's docroot directory, or its webserver vhost config file in nano with --ws.
Usage: opencli domains-edit <DOMAIN_NAME> [--ws]
------------------------
opencli domains-hsts
Description: Manage HSTS for a domain
Usage: opencli domains-hsts <domain> [enable|disable]
------------------------
opencli domains-ratelimit
Description: Set the per-ip and per-domain request rate limits in Caddy, server default or per domain.
Usage: opencli domains-ratelimit [status|stats|default|trusted|<targets>] [--json]
------------------------
opencli domains-ssl
Description: Check SSL for domain, add custom certificate, view files.
Usage: opencli domains-ssl <DOMAIN_NAME> [status|info|logs|auto|selfsigned|custom] [path/to/fullchain.pem path/to/key.pem] | opencli domains-ssl --notify
------------------------
opencli domains-stats
Description: Parse caddy access logs for users domains and generate static html
Usage: opencli domains-stats [USERNAME] [--debug]
------------------------
opencli domains-suspend
Description: Suspend a domain name
Usage: opencli domains-suspend <DOMAIN-NAME> [--comment="<COMMENT>"] [--by=admin|user] [--template=<NAME>] [--only=web,mail,ftp]
------------------------
opencli domains-test
Description: Test a website speed through every layer (DNS, Caddy/WAF, Varnish, webserver, PHP, database), check limits and settings, and show the biggest issue with a fix.
Usage: opencli domains-test <DOMAIN_NAME>[/SUBFOLDER] [RUNS] [--load <N|auto>]
------------------------
opencli domains-transfer
Description: Moves a domain with everything on it to another user, or lists what would move and what stops it.
Usage: opencli domains-transfer <DOMAIN> <USERNAME> [--check [--json]] [-y] [--new-plan=<PLAN>] | <DOMAIN> --undo | <DOMAIN> --finish | <DOMAIN> --delete-source [-y]
-------------------------
opencli domains-unsuspend
Description: Unsuspend a domain name
Usage: opencli domains-unsuspend <DOMAIN-NAME> [--by=admin|user]
------------------------
opencli domains-update_ns
Description: Change nameservers for a single or all dns zones.
Usage: opencli domains-update_ns <DOMAIN_NAME | --all | --reseller=<NAME>> [-y]
------------------------
opencli domains-user
Description: Lists all domain names currently owned by a specific user.
Usage: opencli domains-user <USERNAME> [--docroot|--php_version]
------------------------
opencli domains-varnish
Description: Check Varnish status for domain, enable/disable Varnish caching.
Usage: opencli domains-varnish <DOMAIN-NAME> [on|off] [--short]
------------------------
opencli domains-whoowns
Description: Check which username owns a certain domain name.
Usage: opencli domains-whoowns <DOMAIN-NAME> [--context] [--docroot]
------------------------
opencli email-default_sync
Description: Writes the default (catch-all) email addresses to docker-mailserver's postfix-regexp.cf.
Usage: opencli email-default_sync
Docs: https://openpanel.com/docs/opencli/email/
------------------------
opencli email-manage
Description: Pass commands through to docker-mailserver's setup CLI inside the mailserver container.
Usage: opencli email-manage <COMMAND> [<ARGS>...]
------------------------
opencli email-quotas
Description: Fixes the owner of mailboxes, for all domains or only the given ones.
Usage: opencli email-quotas [<EMAIL|DOMAIN>...] [--check [--json]]
------------------------
opencli email-ratelimit
Description: Configure rate-limiting using postfwd for domains and users. 
Usage: opencli email-ratelimit [--username=<user>] [--domain=<domain>] [--all-users] [--delete-user=<user>] [--delete-domain=<domain>] [--usage[=<user>]] [--json] [--skip-reload] [--notify]
------------------------
opencli email-server
Description: Manage mailserver
Usage: opencli email-server <status|config|install|uninstall|start|stop|restart|queue|flush|view|unhold|delete|fail2ban|ports|postconf|logs|login|supervisor|postfwd|pflogsumm|dkim|update-check|update-packages|versions> [args] [--debug]
Docs: https://openpanel.com/docs/opencli/email/
------------------------
opencli email-setup
Description: Setup email addresses, forwarders, filters..
Usage: opencli email-setup <COMMAND> <ATTRIBUTES>
Docs: https://openpanel.com/docs/opencli/email/
------------------------
opencli email-smtp-block
Description: Block websites from sending mail straight to other mail servers on port 25
Usage: opencli email-smtp-block [status|on|off|allow <user>|remove <user>] [--json]
------------------------
opencli email-track
Description: Sent and received emails of every account, read from the mail server log into one database per user.
Usage: opencli email-track sync [--quiet] | list --user=<user>[,<user>...]|--all [--search=<text>] [--direction=in|out] [--status=<status>] [--from=<unix time>] [--to=<unix time>] [--limit=<n>] [--offset=<n>] [--json] | status [--json] | clear --user=<user>|--all | rebuild
------------------------
opencli email-sni
Description: Gives mail.<domain> and webmail.<domain> their own certificate, served by SNI in Dovecot and Postfix.
Usage: opencli email-sni [sync] [--domain=DOMAIN] [--quiet] | opencli email-sni remove DOMAIN | opencli email-sni list
Docs: https://openpanel.com/docs/admin/emails/settings/#mail-hostnames-per-domain
------------------------
opencli email-usage
Description: Refresh the cached email accounts and quota usage file for users.
Usage: opencli email-usage <USERNAME|--all>
------------------------
opencli email-webmail
Description: Display or update the domain used for accessing webmail, or switch the webmail client.
Usage: opencli email-webmail [--debug] [domain <domain>] [client [roundcube|golub]]
Docs: https://openpanel.com/docs/opencli/email/
------------------------
opencli faq
Description: Display answers to most frequently asked questions.
Usage: opencli faq
------------------------
opencli files-calculate_resellers_storage
Description: Calculates total disk usage for all resellers.
Usage: opencli files-calculate_resellers_storage
------------------------
opencli files-fix_permissions
Description: Fix permissions for users /home directory files inside the container.
Usage: opencli files-fix_permissions <USERNAME|--all> [PATH] [--debug]
------------------------
opencli files-malware_scan
Description: Scan a user's (or every user's) html_data files for malware
Usage: opencli files-malware_scan <USERNAME> OR opencli files-malware_scan --all
------------------------
opencli files-purge_trash
Description: Auto-purge .Trash folders for users.
Usage: opencli files-purge_trash [--user USERNAME] [--force] [--dry-run]
------------------------
opencli ftp-add
Description: Create FTP sub-user for openpanel user.
Usage: opencli ftp-add <NEW_USERNAME> <NEW_PASSWORD> <FOLDER> <OPENPANEL_USERNAME> [--quota=<MB>] [--debug]
Docs: https://openpanel.com/docs/opencli/ftp/
------------------------
opencli ftp-connections
Description: Display all active FTP connections, or only those for domains owned by an OpenPanel user.
Usage: opencli ftp-connections [OPENPANEL_USERNAME]
Docs: https://openpanel.com/docs/opencli/ftp/
------------------------
opencli ftp-delete
Description: Delete FTP sub-user for openpanel user.
Usage: opencli ftp-delete <username> <openpanel_username> [--debug]
Docs: https://openpanel.com/docs/opencli/ftp/
------------------------
opencli ftp-list
Description: List FTP sub-users for openpanel user.
Usage: opencli ftp-list [OPENPANEL_USERNAME] [--json]
Docs: https://openpanel.com/docs/opencli/ftp/
------------------------
opencli ftp-logs
Description: View the FTP server log
Usage: opencli ftp-logs
Docs: https://openpanel.com/docs/opencli/ftp/
------------------------
opencli ftp-password
Description: Change password for FTP sub-user of openpanel user.
Usage: opencli ftp-password <username> <new_password> <openpanel_username> [--debug]
Docs: https://openpanel.com/docs/opencli/ftp/
------------------------
opencli ftp-path
Description: Change FTP path for a user.
Usage: opencli ftp-path <username> <path> <openpanel_username> [--debug]
Docs: https://openpanel.com/docs/opencli/ftp/
------------------------
opencli ftp-quota
Description: Show or set the disk quota for an FTP sub-user.
Usage: opencli ftp-quota <username> [<quota>] <openpanel_username> [--debug]
Docs: https://openpanel.com/docs/opencli/ftp/
------------------------
opencli clamav
Description: Shows the state of the ClamAV malware scanner and starts it, it stops by itself when nothing is scanned.
Usage: opencli clamav <status [--json]|start|idle-stop>
Docs: https://openpanel.com/docs/opencli/clamav/
------------------------
opencli imunify
Description: Install and manage ImunifyAV service.
Usage: opencli imunify [status|start|stop|install|update|uninstall|hook]
Docs: https://openpanel.com/docs/opencli/imunify/
------------------------
opencli license
Description: Manage OpenPanel Enterprise license.
Usage: opencli license [key|verify|info|delete|<LICENSE_KEY>] [--json] [--no-restart]
------------------------
opencli malware-realtime
Description: Scan website files for malware the moment they are uploaded or changed.
Usage: opencli malware-realtime <status [--json]|enable [--scanner=<name>] [--action=<name>]|disable|scanner <auto|imunify|clamav|maldet>|action <quarantine|notify>|exclude <list|add <folder>|remove <folder>>|notify-user <yes|no>>
------------------------
opencli php-default
Description: View or change the default PHP version used for new domains added by user.
Usage: opencli php-default <USERNAME> [--update <PHP_VERSION>]
------------------------
opencli php-domain
Description: View or change the PHP version used for a single domain name.
Usage: opencli php-domain <DOMAIN_NAME> [--update <PHP_VERSION>]
------------------------
opencli php-listen
Description: View or change how a user's websites reach php-fpm: TCP port 9000 or a unix socket.
Usage: opencli php-listen <USERNAME> [port|socket]
------------------------
opencli plan-apply
Description: Change plan for a user and apply new plan limits.
Usage: opencli plan-apply <PLAN_ID> <USERNAME>... [--all] [--cpu] [--ram] [--dsk] [--net] [--email] [--debug]
------------------------
opencli plan-create
Description: Create a new hosting plan (Package) and set its limits.
Usage: opencli plan-create name="<TEXT>" description="<TEXT>" emails=<COUNT> ftp=<COUNT> domains=<COUNT> websites=<COUNT> disk=<COUNT> inodes=<COUNT> databases=<COUNT> cpu=<COUNT> ram=<COUNT> bandwidth=<COUNT> feature_set=<NAME> max_email_quota=<COUNT> max_hourly_email=<COUNT> [reseller=<USERNAME>]
------------------------
opencli plan-delete
Description: Delete hosting plan
Usage: opencli plan-delete <PLAN_NAME> [--json]
Docs: https://openpanel.com/docs/opencli/plan/
------------------------
opencli plan-edit
Description: Edit an existing hosting plan (Package) and modify its parameters.
Usage: opencli plan-edit id=<ID> name="<TEXT>" description="<TEXT>" emails=<COUNT> ftp=<COUNT> domains=<COUNT> websites=<COUNT> disk=<COUNT> inodes=<COUNT> databases=<COUNT> cpu=<COUNT> ram=<COUNT> bandwidth=<COUNT> feature_set=<NAME> max_email_quota=<COUNT> max_hourly_email=<COUNT> [--no-apply] [--debug]
------------------------
opencli plan-list
Description: Display all plans: id, name, description, limits..
Usage: opencli plan-list [--json]
Docs: https://openpanel.com/docs/opencli/plan/
------------------------
opencli plan-usage
Description: Display all users that are currently using the plan.
Usage: opencli plan-usage <PLAN_NAME> [--json]
Docs: https://openpanel.com/docs/opencli/plan/
------------------------
opencli podman
Description: Run podman or podman-compose against a user's rootless podman, replaces podman_user and podman_compose_user from lib/podman.sh.
Usage: opencli podman <USERNAME> [compose] <ARGS...> | opencli podman <USERNAME> --socket
------------------------
opencli port
Description: View and change port for accessing openpanel.
Usage: opencli port [set <port> | default] [--no-restart]
------------------------
opencli proxy
Description: View and change proxy path '/openpanel' for accessing openpanel.
Usage: opencli proxy [set <path>|default] [--no-restart]
------------------------
opencli report
Description: Generate a system report and send it to OpenPanel support team.
Usage: opencli report [--non-interactive] [--user <USERNAME>]
------------------------
opencli security
Description: Status of every security layer on the server
Usage: opencli security status [--json]
------------------------
opencli sentinel
Description: Check system services, traffic and resource usage, and log/send custom notifications on request.
Usage: opencli sentinel [--startup] [--report] [--action=<name> --title=<title> --message=<msg> [--severity=<level>] [--details=<json> [--merge-key=<key>]] [--no-send]]
------------------------
opencli server-logrotate
Description: Configures logrotate for caddy, openpanel, syslog and limits the journald size.
Usage: opencli server-logrotate [--run]
------------------------
opencli server-migrate
Description: Migrates all data from this server to another.
Usage: opencli server-migrate -h <DESTINATION_IP> --user root --password <DESTINATION_PASSWORD> [--force] [--no-throttle] [--exclude-* options]
------------------------
opencli update
Description: Check if update is available, install updates.
Usage: opencli update [--check | --force [--no-restart] | --admin | --panel | --cli | --translations | --system | --modules | --compose | --env | --php | --wp | --ols | --litespeed | --apache | --clamav | --phpmyadmin | --postgres | --skeleton | --ssh | --varnish | --cron | --caddy]
------------------------
opencli usage-report
Description: Send last week's anonymous usage totals to the OpenPanel project.
Usage: opencli usage-report [--dry-run|--wait]
------------------------
opencli user-2fa
Description: Check or disable 2FA for a user.
Usage: opencli user-2fa <username> [disable]
------------------------
opencli user-add
Description: Create a new user with the provided plan_name.
Usage: opencli user-add <USERNAME> <PASSWORD|generate> <EMAIL> "<PLAN_NAME>" [--send-email] [--debug] [--webserver="<nginx|apache|openresty|openlitespeed|litespeed|varnish+nginx|varnish+apache|varnish+openresty|varnish+openlitespeed>"] [--sql=<mysql|mariadb>] [--reseller=<RESELLER_USERNAME>] [--private-note="this user.."] [--no-sentinel]
Docs: https://openpanel.com/docs/opencli/user/
------------------------
opencli user-backup
Description: Creates a full account .tar.gz backup of a single OpenPanel user account.
Usage: opencli user-backup --account <USER> [--output <DIR>] [--quiet] [--no-throttle]
Docs: https://openpanel.com/docs/opencli/user/
------------------------
opencli user-block_ip
Description: View, add, or remove blocked IP addresses for a user's domains.
Usage: opencli user-block_ip <username> [--list='ip_here another_ip' | --delete-all]
------------------------
opencli user-change_plan
Description: Change plan for a user and apply new plan limits.
Usage: opencli user-change_plan <USERNAME> <NEW_PLAN_NAME> [--debug]
------------------------
opencli user-check
Description: Performs comprehensive security checks on user files, rootless Podman instance and containers.
Usage: opencli user-check <USERNAME>
------------------------
opencli user-daily_summary
Description: Save yesterday's summary for every user and email it to those with the Summary feature who turned it on.
Usage: opencli user-daily_summary <USERNAME> [--date YYYY-MM-DD] [--dry-run] OR opencli user-daily_summary --all [--date YYYY-MM-DD] [--dry-run]
------------------------
opencli user-delete
Description: Delete user account and permanently remove all their data.
Usage: opencli user-delete <username> [-y]
------------------------
opencli user-email
Description: Change email for user
Usage: opencli user-email <USERNAME> <NEW_EMAIL>
Docs: https://openpanel.com/docs/opencli/user/
------------------------
opencli user-error_report
Description: Email users the errors found in their websites' logs in the last 24 hours.
Usage: opencli user-error_report <USERNAME> [--dry-run] OR opencli user-error_report --all [--dry-run]
------------------------
opencli user-ip
Description: Assign or remove dedicated IP to a user.
Usage: opencli user-ip <USERNAME> <IP | DELETE> [-y] [--debug]
------------------------
opencli user-list
Description: Display all users: id, username, email, plan, registered date,
Usage: opencli user-list [--json] [--total] [--quota]
Docs: https://openpanel.com/docs/opencli/user/
------------------------
opencli user-litespeed
Description: Show or set the LiteSpeed Enterprise license of a user.
Usage: opencli user-litespeed <USERNAME> [status|serial <SERIAL>|trial] [--json]
------------------------
opencli user-login
Description: Generate an auto-login link for OpenPanel user.
Usage: opencli user-login <username> [--open|--delete]
------------------------
opencli user-loginlog
Description: View user's .lastlogin file with last 20 successfull logins.
Usage: opencli user-loginlog <USERNAME> [--table|--text|--json]
------------------------
opencli user-mcp
Description: Create, list or revoke AI Assistant (MCP) tokens for an OpenPanel user and print client setup.
Usage: opencli user-mcp <username> [--name=NAME] [--readonly|--no-deletes] [--features=a,b] [--expires=DAYS] [--client=NAME] [--json]
------------------------
opencli user-password
Description: Reset password for a user.
Usage: opencli user-password <USERNAME> <NEW_PASSWORD | random>
Docs: https://openpanel.com/docs/opencli/user/
------------------------
opencli user-quota
Description: Report or set disk and inodes for users.
Usage: opencli user-quota [--update <username|--all>] [--enable-project]
------------------------
opencli user-rename
Description: Rename username.
Usage: opencli user-rename <old_username> <new_username>
------------------------
opencli user-report
Description: Prints a health report for a user: what is working and what needs attention.
Usage: opencli user-report <USERNAME|--all> [--section <name,...>] [--json]
------------------------
opencli user-restore
Description: Restores a single OpenPanel user account from a full account .tar.gz backup.
Usage: opencli user-restore --file <ARCHIVE> [--force] [--new-username=NAME] [--reseller=NAME] [--quiet] [--temp-dir=<PATH> ]
Docs: https://openpanel.com/docs/opencli/user/
------------------------
opencli user-suspend
Description: Suspend user: stop all containers and suspend domains.
Usage: opencli user-suspend <USERNAME> [-y] [--keep-vhosts] [--debug]
------------------------
opencli user-transfer
Description: Transfers a single user account from this server to another.
Usage: opencli user-transfer --account <OPENPANEL_USER> --host <DESTINATION_IP> --username <DESTINATION_SSH_USERNAME> --password <DESTINATION_SSH_PASSWORD> [--port <SSH_PORT>] [--force] [--live-transfer] [--no-throttle] [--mail-only] [--undo] [-y]
------------------------
opencli user-unsuspend
Description: Unsuspend user: start all containers and unsuspend domains
Usage: opencli user-unsuspend <USERNAME> [--debug]
------------------------
opencli user-varnish
Description: Enable/disable Varnish Caching for user and display current status.
Usage: opencli user-varnish <USERNAME> [enable|disable|status]
------------------------
opencli version
Description: Displays the current (installed) version of OpenPanel container image.
Usage: opencli version
------------------------
opencli waf
Description: Manage CorazaWAF
Usage: opencli waf <status|enable|disable|domain|user|plugins|tags|ids|update|reload|stats|count> [options]
------------------------
opencli websites-all
Description: Lists all websites currently hosted on the server.
Usage: opencli websites-all [TYPE]
------------------------
opencli websites-pagespeed
Description: Check Google PageSpeed data for website(s)
Usage: opencli websites-pagespeed <DOMAIN | -all>
------------------------
opencli websites-scan
Description: Scan user files for WP sites and add them to SiteManager interface.
Usage: opencli websites-scan <USERNAME|-all>
------------------------
opencli websites-secure
Description: WP Manager security rules for domain.
Usage: opencli websites-secure <DOMAIN> [--rules='RULE1 RULE2' | --disable-all | --list-active-rules]
------------------------
opencli websites-update
Description: Update WordPress core of a website to the newest version.
Usage: opencli websites-update <SITE>
------------------------
opencli websites-user
Description: Lists all websites and domains owned by a specific user.
Usage: opencli websites-user <USERNAME> [--type=] [--domains=] [--json]
------------------------
opencli websites-vulnerability
Description: Scan WP site for vulnerabilities.
Usage: opencli websites-vulnerability <DOMAIN | --all>
------------------------
opencli error
Description: Displays information for specific error ID received in OpenPanel UI.
Usage: opencli error <ID_HERE>
------------------------
opencli locale
Description: Install locales (Languages) for OpenPanel UI.
Usage: opencli locale <CODE>
------------------------
```
</details>

## Multi-Server

On a [Multi-Server](/docs/admin/multi-server/) master that has other servers, OpenCLI works with all of them from the master's terminal. On a single server or on a slave, every command works exactly as before.

| Commands | On the master |
|---|---|
| `user-list`, `domains-all`, `websites-all`, `plan-list`, `ftp-list`, `email-manage setup email list` | Show every server, under a header with the server name. With `--json` the output of all servers is joined into one and every item gets a `server` field. |
| `user-suspend`, `user-unsuspend`, `user-password`, `user-change_plan`, `user-quota --update`, `user-2fa`, `user-email`, `user-login`, `user-delete`, `php-default`, `domains-user`, `websites-user`, `ftp-list <USERNAME>` | Run on the server that has the account. |
| `domains-suspend`, `domains-unsuspend`, `domains-delete`, `domains-ssl`, `domains-dns`, `domains-docroot`, `domains-update_ns`, `domains-whoowns` | Run on the server that has the domain. |
| `config`, `waf`, `plan-create`, `plan-edit`, `plan-delete`, `domains-update_ns --all`, `license`, `update`, `sentinel`, `version`, `imunify`, `api`, `email-server` | Take `--all-servers` to run on the master and then on every other server. |

Paused servers are left out. When an account or domain exists on the master, the command runs on the master.

Three flags work with these commands:

- `--local` runs the command only on the current server, like on a single server.
- `--server=<NAME>` runs the command on one server. The name can be the full hostname, the short name or the server id. `user-add` and `domains-add` use it to create the account or domain on another server.
- `--all-servers` runs the command on the master and every other server, one after another.

### List from all servers

```bash
opencli user-list
```

<details>
  <summary>Example output</summary>

```bash
── server1.example.com ──
USERNAME   EMAIL              STATUS  ONLINE  2FA  IP ADDRESS            PLAN           DOMAINS
john       john@example.com   Active  No      Off  203.0.113.10 (shared)  Standard plan  1
── server2.example.com ──
No users.
── server3.example.com ──
USERNAME   EMAIL              STATUS  ONLINE  2FA  IP ADDRESS            PLAN           DOMAINS
jane       jane@example.com   Active  No      Off  203.0.113.12 (shared)  Developer Plus 2
```
</details>

```bash
opencli user-list --json
```

<details>
  <summary>Example output</summary>

```json
{
  "data": [
    {
      "server": "server1.example.com",
      "id": 1003,
      "username": "john",
      ...
    },
    {
      "server": "server3.example.com",
      "id": 1001,
      "username": "jane",
      ...
    }
  ],
  ...
}
```
</details>

Numbers are added up:

```bash
opencli user-list --total --json
```

<details>
  <summary>Example output</summary>

```bash
2
```
</details>

Only the current server:

```bash
opencli user-list --local
```

<details>
  <summary>Example output</summary>

```bash
USERNAME   EMAIL              STATUS  ONLINE  2FA  IP ADDRESS            PLAN           DOMAINS
john       john@example.com   Active  No      Off  203.0.113.10 (shared)  Standard plan  1
```
</details>

### Run on the server that has the account

```bash
opencli user-suspend jane -y
```

<details>
  <summary>Example output</summary>

```bash
Running on server3.example.com, where jane is.
User 'jane' suspended successfully.
```
</details>

```bash
opencli domains-whoowns jane.example.net
```

<details>
  <summary>Example output</summary>

```bash
Running on server3.example.com, where jane.example.net is.
Owner of 'jane.example.net': jane
```
</details>

### Run on one server

```bash
opencli user-add bob generate bob@example.com "Standard plan" --server=server2
```

<details>
  <summary>Example output</summary>

```bash
── server2.example.com ──
[✔] Successfully added user bob with password: Xk2pQ8vLm4Rt7sWz
```
</details>

```bash
opencli domains-add bob.example.org bob --server=server2
```

<details>
  <summary>Example output</summary>

```bash
── server2.example.com ──
Domain bob.example.org added successfully
```
</details>

### Run on all servers

```bash
opencli version --all-servers
```

<details>
  <summary>Example output</summary>

```bash
── server1.example.com ──
2.0.20
── server2.example.com ──
2.0.20
── server3.example.com ──
2.0.20
```
</details>

```bash
opencli config update autoupdate off --all-servers
```

<details>
  <summary>Example output</summary>

```bash
── server1.example.com ──
Updated autoupdate to off
── server2.example.com ──
Updated autoupdate to off
── server3.example.com ──
Updated autoupdate to off
```
</details>

Plan ids differ between servers, so `plan-edit --all-servers` edits the plan with the same name on every server:

```bash
opencli plan-edit id=17 name="Standard plan" description="Small plan" emails=2 ftp=1 domains=1 websites=1 disk=1 inodes=100000 databases=1 cpu=1 ram=1 bandwidth=10 feature_set=basic max_email_quota=1G max_hourly_email=10 --all-servers
```

<details>
  <summary>Example output</summary>

```bash
── server1.example.com ──
Successfully updated plan id 17
── server2.example.com ──
Successfully updated plan id 9
── server3.example.com ──
Successfully updated plan id 9
```
</details>

`api`, `license` and `update` restart OpenAdmin on the other servers. The command keeps running there, but the master can't show its output:

```bash
opencli api on --all-servers
```

<details>
  <summary>Example output</summary>

```bash
── server1.example.com ──
Updated api to on
── server2.example.com ──
Error: OpenAdmin restarted while the command ran, it keeps running there, check the result with --server=server2.example.com
── server3.example.com ──
Error: OpenAdmin restarted while the command ran, it keeps running there, check the result with --server=server3.example.com
```
</details>

```bash
opencli api status --all-servers
```

<details>
  <summary>Example output</summary>

```bash
── server1.example.com ──
on
── server2.example.com ──
on
── server3.example.com ──
on
```
</details>

## Colors

In a terminal, commands use colors: green for what works, orange for what needs attention soon and red for problems, for example suspended users and used up limits in `opencli user-list`. Scripts, pipes and cron always get plain text. To turn colors off in a terminal too:

```bash
NO_COLOR=1 opencli user-list
```
