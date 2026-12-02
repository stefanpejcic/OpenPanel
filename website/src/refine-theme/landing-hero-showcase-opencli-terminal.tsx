import React from "react";
import clsx from "clsx";

type Props = {
    className?: string;
};

const OPENCLI_COMMANDS: { cmd: string; desc: string; usage: string }[] = [
    { cmd: `opencli admin`, desc: `Manage OpenAdmin service and Administrators.`, usage: `opencli admin <command> [options]` },
    { cmd: `opencli api`, desc: `Check status, enable or disable OpenAdmin API access, and list available API endpoints.`, usage: `opencli api <status|on|off|list>` },
    { cmd: `opencli backup`, desc: `Back up and restore OpenPanel/OpenAdmin system and user configuration.`, usage: `opencli backup [--restore <ARCHIVE>] [--quiet]` },
    { cmd: `opencli config`, desc: `Get or update a value in the OpenPanel configuration file.`, usage: `opencli config <get|update> <setting_name> [new_value]` },
    { cmd: `opencli docker`, desc: `Open an interactive shell inside a system or user container, picking the user and container via fzf if not given.`, usage: `opencli docker [<user> [<container>]]` },
    { cmd: `opencli docker-autostart`, desc: `Prefetch (pull) container images for services listed as autostart, skipping if free disk space is low.`, usage: `opencli docker-autostart [-f|--force]` },
    { cmd: `opencli docker-backup`, desc: `Backs up every account whose backups the hosting provider manages, or one with --account.`, usage: `opencli docker-backup [--parallel=N | --account=USERNAME]   (skip a user: touch /home/<context>/backup.off)` },
    { cmd: `opencli docker-collect_stats`, desc: `Collect resource usage information for user(s).`, usage: `opencli docker-collect_stats <username|--all>` },
    { cmd: `opencli docker-logs`, desc: `Display log sizes for user and system containers.`, usage: `opencli docker-logs [--all|--system|--users|<USERNAME>]` },
    { cmd: `opencli docker-update`, desc: `Check for image updates across root's stack and every non-suspended user's stack, print what's available.`, usage: `opencli docker-update [IMAGE] [-y|--yes] [--dry-run]` },
    { cmd: `opencli domain`, desc: `View and set domain/ip for accessing panels.`, usage: `opencli domain [set <domain_name> | ip] [--debug] [--no-restart]` },
    { cmd: `opencli domains-add`, desc: `Add a domain name for user.`, usage: `opencli domains-add <DOMAIN_NAME> <USERNAME> [--docroot DOCUMENT_ROOT] [--php_version N.N] [--skip_caddy] [--skip_vhost] [--skip_containers] [--skip_dns] [--skip-sentinel] [--debug] [--hs_ed25519_public_key KEY --hs_ed25519_secret_key KEY]` },
    { cmd: `opencli domains-all`, desc: `Lists all domain names currently hosted on the server.`, usage: `opencli domains-all [--docroot] [--php_version] [--json]` },
    { cmd: `opencli domains-cloudflare`, desc: `Enable/disable/check Cloudflare-only access to domains.`, usage: `opencli domains-cloudflare <enable|disable|status> <DOMAIN_NAME [DOMAIN_NAME...]|--all> [-y]` },
    { cmd: `opencli domains-delete`, desc: `Delete a domain name.`, usage: `opencli domains-delete <DOMAIN_NAME> [--debug]` },
    { cmd: `opencli domains-dns`, desc: `Manage DNS zones and the DNS server via subcommands (create, delete, reload, list, check, start/stop/restart, etc).`, usage: `opencli domains-dns <reconfig|check|reload|show|list|create|delete|default|count|config|start|restart|hard-restart|stop> [DOMAIN] [-y]` },
    { cmd: `opencli domains-dnssec`, desc: `Enable DNSSEC for a domain, re-sign the zone after changes, or check its DNSSEC status.`, usage: `opencli domains-dnssec <DOMAIN> [--update | --check]` },
    { cmd: `opencli domains-docroot`, desc: `View and change docroot for a domain.`, usage: `opencli domains-docroot <DOMAIN_NAME> [update <DOCROOT>] [--debug]` },
    { cmd: `opencli domains-edit`, desc: `Open a domain's docroot directory, or its webserver vhost config file in nano with --ws.`, usage: `opencli domains-edit <DOMAIN_NAME> [--ws]` },
    { cmd: `opencli domains-hsts`, desc: `Manage HSTS for a domain.`, usage: `opencli domains-hsts <domain> [enable|disable]` },
    { cmd: `opencli domains-ratelimit`, desc: `Set the per-ip and per-domain request rate limits in Caddy, server default or per domain.`, usage: `opencli domains-ratelimit [status] [--json]` },
    { cmd: `opencli domains-ssl`, desc: `Check SSL for domain, add custom certificate, view files.`, usage: `opencli domains-ssl <DOMAIN_NAME> [status|info|logs|auto|selfsigned|custom] [path/to/fullchain.pem path/to/key.pem] | opencli domains-ssl --notify` },
    { cmd: `opencli domains-stats`, desc: `Parse caddy access logs for users domains and generate static html.`, usage: `opencli domains-stats [USERNAME] [--debug]` },
    { cmd: `opencli domains-suspend`, desc: `Suspend a domain name.`, usage: `opencli domains-suspend <DOMAIN-NAME> [--comment="<COMMENT>"] [--by=admin|user] [--template=<NAME>]` },
    { cmd: `opencli domains-test`, desc: `Test a website speed through every layer (DNS, Caddy/WAF, Varnish, webserver, PHP, database), check limits and settings.`, usage: `opencli domains-test <DOMAIN_NAME>[/SUBFOLDER] [RUNS] [--load <N|auto>]` },
    { cmd: `opencli domains-unsuspend`, desc: `Unsuspend a domain name.`, usage: `opencli domains-unsuspend <DOMAIN-NAME> [--by=admin|user]` },
    { cmd: `opencli domains-update_ns`, desc: `Change nameservers for a single or all dns zones.`, usage: `opencli domains-update_ns <DOMAIN_NAME | --all> [-y]` },
    { cmd: `opencli domains-user`, desc: `Lists all domain names currently owned by a specific user.`, usage: `opencli domains-user <USERNAME> [--docroot|--php_version]` },
    { cmd: `opencli domains-varnish`, desc: `Check Varnish status for domain, enable/disable Varnish caching.`, usage: `opencli domains-varnish <DOMAIN-NAME> [on|off] [--short]` },
    { cmd: `opencli domains-whoowns`, desc: `Check which username owns a certain domain name.`, usage: `opencli domains-whoowns <DOMAIN-NAME> [--context] [--docroot]` },
    { cmd: `opencli email-manage`, desc: `Pass commands through to docker-mailserver's setup CLI inside the mailserver container.`, usage: `opencli email-manage <COMMAND> [<ARGS>...]` },
    { cmd: `opencli email-quotas`, desc: `Fixes email permission issues for all domains.`, usage: `opencli email-quotas` },
    { cmd: `opencli email-ratelimit`, desc: `Configure rate-limiting using postfwd for domains and users.`, usage: `opencli email-ratelimit [--username=<user>] [--domain=<domain>] [--all-users] [--delete-user=<user>] [--delete-domain=<domain>] [--skip-reload] [--notify]` },
    { cmd: `opencli email-server`, desc: `Manage mailserver.`, usage: `opencli email-server <status|config|install|uninstall|start|stop|restart|queue|flush|view|unhold|delete|fail2ban|ports|postconf|logs|login|supervisor|postfwd|pflogsumm|update-check|update-packages|versions> [args] [--debug]` },
    { cmd: `opencli email-setup`, desc: `Setup email addresses, forwarders, filters..`, usage: `opencli email-setup <COMMAND> <ATTRIBUTES>` },
    { cmd: `opencli email-usage`, desc: `Refresh the cached email accounts and quota usage file for users.`, usage: `opencli email-usage <USERNAME|--all>` },
    { cmd: `opencli email-webmail`, desc: `Display or update the domain used for accessing webmail.`, usage: `opencli email-webmail [--debug] [domain <domain>]` },
    { cmd: `opencli faq`, desc: `Display answers to most frequently asked questions.`, usage: `opencli faq` },
    { cmd: `opencli files-calculate_resellers_storage`, desc: `Calculates total disk usage for all resellers.`, usage: `opencli files-calculate_resellers_storage` },
    { cmd: `opencli files-fix_permissions`, desc: `Fix permissions for users /home directory files inside the container.`, usage: `opencli files-fix_permissions <USERNAME|--all> [PATH] [--debug]` },
    { cmd: `opencli files-malware_scan`, desc: `Scan a user's (or every user's) html_data files for malware with ClamAV.`, usage: `opencli files-malware_scan <USERNAME> OR opencli files-malware_scan --all` },
    { cmd: `opencli files-purge_trash`, desc: `Auto-purge .Trash folders for users.`, usage: `opencli files-purge_trash [--user USERNAME] [--force] [--dry-run]` },
    { cmd: `opencli ftp-add`, desc: `Create FTP sub-user for openpanel user.`, usage: `opencli ftp-add <NEW_USERNAME> <NEW_PASSWORD> <FOLDER> <OPENPANEL_USERNAME> [--quota=<MB>] [--debug]` },
    { cmd: `opencli ftp-connections`, desc: `Display all active FTP connections, or only those for domains owned by an OpenPanel user.`, usage: `opencli ftp-connections [OPENPANEL_USERNAME]` },
    { cmd: `opencli ftp-delete`, desc: `Delete FTP sub-user for openpanel user.`, usage: `opencli ftp-delete <username> <openpanel_username> [--debug]` },
    { cmd: `opencli ftp-list`, desc: `List FTP sub-users for openpanel user.`, usage: `opencli ftp-list [OPENPANEL_USERNAME] [--json]` },
    { cmd: `opencli ftp-logs`, desc: `View the FTP server log.`, usage: `opencli ftp-logs` },
    { cmd: `opencli ftp-password`, desc: `Change password for FTP sub-user of openpanel user.`, usage: `opencli ftp-password <username> <new_password> <openpanel_username> [--debug]` },
    { cmd: `opencli ftp-path`, desc: `Change FTP path for a user.`, usage: `opencli ftp-path <username> <path> <openpanel_username> [--debug]` },
    { cmd: `opencli ftp-quota`, desc: `Show or set the disk quota for an FTP sub-user.`, usage: `opencli ftp-quota <username> [<quota>] <openpanel_username> [--debug]` },
    { cmd: `opencli imunify`, desc: `Install and manage ImunifyAV service.`, usage: `opencli imunify [status|start|stop|install|update|uninstall]` },
    { cmd: `opencli license`, desc: `Manage OpenPanel Enterprise license.`, usage: `opencli license [key|verify|info|delete|<LICENSE_KEY>] [--json] [--no-restart]` },
    { cmd: `opencli php-default`, desc: `View or change the default PHP version used for new domains added by user.`, usage: `opencli php-default <USERNAME> [--update <PHP_VERSION>]` },
    { cmd: `opencli php-domain`, desc: `View or change the PHP version used for a single domain name.`, usage: `opencli php-domain <DOMAIN_NAME> [--update <PHP_VERSION>]` },
    { cmd: `opencli phpmyadmin`, desc: `View and set domain/ip for phpmyadmin access.`, usage: `opencli phpmyadmin [set <domain_name> | ip]` },
    { cmd: `opencli plan-apply`, desc: `Change plan for a user and apply new plan limits.`, usage: `opencli plan-apply <PLAN_ID> <USERNAME>... [--all] [--cpu] [--ram] [--dsk] [--net] [--email] [--debug]` },
    { cmd: `opencli plan-create`, desc: `Create a new hosting plan (Package) and set its limits.`, usage: `opencli plan-create name="<TEXT>" description="<TEXT>" emails=<COUNT> ftp=<COUNT> domains=<COUNT> websites=<COUNT> disk=<COUNT> inodes=<COUNT> databases=<COUNT> cpu=<COUNT> ram=<COUNT> bandwidth=<COUNT> feature_set=<NAME> max_email_quota=<COUNT> max_hourly_email=<COUNT> [reseller=<USERNAME>]` },
    { cmd: `opencli plan-delete`, desc: `Delete hosting plan.`, usage: `opencli plan-delete <PLAN_NAME> [--json]` },
    { cmd: `opencli plan-edit`, desc: `Edit an existing hosting plan (Package) and modify its parameters.`, usage: `opencli plan-edit id=<ID> name="<TEXT>" description="<TEXT>" emails=<COUNT> ftp=<COUNT> domains=<COUNT> websites=<COUNT> disk=<COUNT> inodes=<COUNT> databases=<COUNT> cpu=<COUNT> ram=<COUNT> bandwidth=<COUNT> feature_set=<NAME> max_email_quota=<COUNT> max_hourly_email=<COUNT> [--debug]` },
    { cmd: `opencli plan-list`, desc: `Display all plans: id, name, description, limits..`, usage: `opencli plan-list [--json]` },
    { cmd: `opencli plan-usage`, desc: `Display all users that are currently using the plan.`, usage: `opencli plan-usage <PLAN_NAME> [--json]` },
    { cmd: `opencli port`, desc: `View and change port for accessing openpanel.`, usage: `opencli port [set <port> | default] [--no-restart]` },
    { cmd: `opencli proxy`, desc: `View and change proxy path '/openpanel' for accessing openpanel.`, usage: `opencli proxy [set <path>|default] [--no-restart]` },
    { cmd: `opencli report`, desc: `Generate a system report and send it to OpenPanel support team.`, usage: `opencli report [--non-interactive] [--user <USERNAME>]` },
    { cmd: `opencli sentinel`, desc: `Check system services, traffic and resource usage, and log/send custom notifications on request.`, usage: `opencli sentinel [--startup] [--report] [--action=<name> --title=<title> --message=<msg> [--severity=<level>] [--details=<json> [--merge-key=<key>]] [--no-send]]` },
    { cmd: `opencli server-logrotate`, desc: `Configures logrotate for caddy, openpanel, syslog and limits the journald size.`, usage: `opencli server-logrotate` },
    { cmd: `opencli server-migrate`, desc: `Migrates all data from this server to another.`, usage: `opencli server-migrate -h <DESTINATION_IP> --user root --password <DESTINATION_PASSWORD> [--force] [--exclude-* options]` },
    { cmd: `opencli update`, desc: `Check if update is available, install updates.`, usage: `opencli update [--check | --force [--no-restart] | --admin | --panel | --cli | --translations | --system | --modules | --compose | --env | --php | --wp | --ols | --litespeed | --apache | --clamav | --phpmyadmin | --postgres | --skeleton | --ssh | --varnish | --cron]` },
    { cmd: `opencli user-2fa`, desc: `Check or disable 2FA for a user.`, usage: `opencli user-2fa <username> [disable]` },
    { cmd: `opencli user-add`, desc: `Create a new user with the provided plan_name.`, usage: `opencli user-add <USERNAME> <PASSWORD|generate> <EMAIL> "<PLAN_NAME>" [--send-email] [--debug] [--webserver="<nginx|apache|openresty|openlitespeed|litespeed|varnish+nginx|varnish+apache|varnish+openresty|varnish+openlitespeed>"] [--sql=<mysql|mariadb>] [--reseller=<RESELLER_USERNAME>] [--private-note="this user.."] [--no-sentinel]` },
    { cmd: `opencli user-backup`, desc: `Creates a full account .tar.gz backup of a single OpenPanel user account.`, usage: `opencli user-backup --account <USER> [--output <DIR>] [--quiet] [--no-throttle]` },
    { cmd: `opencli user-block_ip`, desc: `View, add, or remove blocked IP addresses for a user's domains.`, usage: `opencli user-block_ip <username> [--list='ip_here another_ip' | --delete-all]` },
    { cmd: `opencli user-change_plan`, desc: `Change plan for a user and apply new plan limits.`, usage: `opencli user-change_plan <USERNAME> <NEW_PLAN_NAME> [--debug]` },
    { cmd: `opencli user-check`, desc: `Performs comprehensive security checks on user files, rootless Podman instance and containers.`, usage: `opencli user-check <USERNAME>` },
    { cmd: `opencli user-daily_summary`, desc: `Save yesterday's summary for users with the Summary module and email it to those who turned it on.`, usage: `opencli user-daily_summary <USERNAME> [--date YYYY-MM-DD] [--dry-run] OR opencli user-daily_summary --all [--date YYYY-MM-DD] [--dry-run]` },
    { cmd: `opencli user-delete`, desc: `Delete user account and permanently remove all their data.`, usage: `opencli user-delete <username> [-y]` },
    { cmd: `opencli user-email`, desc: `Change email for user.`, usage: `opencli user-email <USERNAME> <NEW_EMAIL>` },
    { cmd: `opencli user-error_report`, desc: `Email users the errors found in their websites' logs in the last 24 hours.`, usage: `opencli user-error_report <USERNAME> [--dry-run] OR opencli user-error_report --all [--dry-run]` },
    { cmd: `opencli user-ip`, desc: `Assign or remove dedicated IP to a user.`, usage: `opencli user-ip <USERNAME> <IP | DELETE> [-y] [--debug]` },
    { cmd: `opencli user-list`, desc: `Display all users: id, username, email, plan, registered date, online status, 2FA, IP, domain count, resource usage, notes.`, usage: `opencli user-list [--json] [--total] [--quota]` },
    { cmd: `opencli user-login`, desc: `Generate an auto-login link for OpenPanel user.`, usage: `opencli user-login <username> [--open|--delete]` },
    { cmd: `opencli user-loginlog`, desc: `View user's .lastlogin file with last 20 successfull logins.`, usage: `opencli user-loginlog <USERNAME> [--table|--text|--json]` },
    { cmd: `opencli user-password`, desc: `Reset password for a user.`, usage: `opencli user-password <USERNAME> <NEW_PASSWORD | random>` },
    { cmd: `opencli user-quota`, desc: `Report or set disk and inodes for users.`, usage: `opencli user-quota [--update <username|--all>]` },
    { cmd: `opencli user-rename`, desc: `Rename username.`, usage: `opencli user-rename <old_username> <new_username>` },
    { cmd: `opencli user-report`, desc: `Prints a health report for a user: what is working and what needs attention.`, usage: `opencli user-report <USERNAME|--all> [--section <name,...>] [--json]` },
    { cmd: `opencli user-restore`, desc: `Restores a single OpenPanel user account from a full account .tar.gz backup.`, usage: `opencli user-restore --file <ARCHIVE> [--force] [--new-username=NAME] [--reseller=NAME] [--quiet] [--temp-dir=<PATH> ]` },
    { cmd: `opencli user-suspend`, desc: `Suspend user: stop all containers and suspend domains.`, usage: `opencli user-suspend <USERNAME> [-y] [--debug]` },
    { cmd: `opencli user-transfer`, desc: `Transfers a single user account from this server to another.`, usage: `opencli user-transfer --account <OPENPANEL_USER> --host <DESTINATION_IP> --username <DESTINATION_SSH_USERNAME> --password <DESTINATION_SSH_PASSWORD> [--port <SSH_PORT>] [--force] [--live-transfer]` },
    { cmd: `opencli user-unsuspend`, desc: `Unsuspend user: start all containers and unsuspend domains.`, usage: `opencli user-unsuspend <USERNAME> [--debug]` },
    { cmd: `opencli user-varnish`, desc: `Enable/disable Varnish Caching for user and display current status.`, usage: `opencli user-varnish <USERNAME> [enable|disable|status]` },
    { cmd: `opencli version`, desc: `Displays the current (installed) version of OpenPanel container image.`, usage: `opencli version` },
    { cmd: `opencli waf`, desc: `Manage CorazaWAF.`, usage: `opencli waf <status|enable|disable|domain|user|plugins|tags|ids|update|stats|count> [options]` },
    { cmd: `opencli websites-all`, desc: `Lists all websites currently hosted on the server.`, usage: `opencli websites-all [TYPE]` },
    { cmd: `opencli websites-pagespeed`, desc: `Check Google PageSpeed data for website(s).`, usage: `opencli websites-pagespeed <DOMAIN | -all>` },
    { cmd: `opencli websites-scan`, desc: `Scan user files for WP sites and add them to SiteManager interface.`, usage: `opencli websites-scan <USERNAME|-all>` },
    { cmd: `opencli websites-secure`, desc: `WP Manager security rules for domain.`, usage: `opencli websites-secure <DOMAIN> [--rules='RULE1 RULE2' | --disable-all | --list-active-rules]` },
    { cmd: `opencli websites-user`, desc: `Lists all websites and domains owned by a specific user.`, usage: `opencli websites-user <USERNAME> [--type=] [--domains=] [--json]` },
    { cmd: `opencli websites-vulnerability`, desc: `Scan WP site for vulnerabilities.`, usage: `opencli websites-vulnerability <DOMAIN | --all>` },
];

const CommandBlock = ({
    cmd,
    desc,
    usage,
}: {
    cmd: string;
    desc: string;
    usage: string;
}) => (
    <div className={clsx("px-6", "py-3")}>
        <div className={clsx("flex", "items-baseline", "gap-2")}>
            <span className={clsx("text-refine-cyan-alt")}>$</span>
            <span className={clsx("text-gray-0", "font-semibold")}>{cmd}</span>
        </div>
        <div className={clsx("pl-4", "text-gray-500")}>
            <span>Description: </span>
            <span className={clsx("text-gray-400")}>{desc}</span>
        </div>
        <div className={clsx("pl-4", "text-gray-500")}>
            <span>Usage: </span>
            <span className={clsx("text-gray-400")}>{usage}</span>
        </div>
    </div>
);

const CommandList = () => (
    <div>
        {OPENCLI_COMMANDS.map((command) => (
            <CommandBlock key={command.cmd} {...command} />
        ))}
    </div>
);

export const LandingHeroShowcaseOpenCliTerminal = ({ className }: Props) => {
    return (
        <div
            className={clsx(
                className,
                "h-full",
                "flex",
                "flex-col",
                "bg-gray-900",
                "overflow-hidden",
            )}
        >
            <div
                className={clsx(
                    "shrink-0",
                    "h-10",
                    "flex",
                    "items-center",
                    "gap-1.5",
                    "px-4",
                    "bg-[#1B1B29]",
                )}
            >
                <span
                    className={clsx("w-2.5 h-2.5 rounded-full")}
                    style={{ background: "#FF5F57" }}
                />
                <span
                    className={clsx("w-2.5 h-2.5 rounded-full")}
                    style={{ background: "#FEBC2E" }}
                />
                <span
                    className={clsx("w-2.5 h-2.5 rounded-full")}
                    style={{ background: "#28C840" }}
                />
                <span
                    className={clsx(
                        "flex-1",
                        "text-center",
                        "text-gray-400",
                        "text-xs",
                        "font-jetBrains-mono",
                        "pr-8",
                    )}
                >
                    root@server: /opencli
                </span>
            </div>
            <div
                className={clsx(
                    "flex-1",
                    "overflow-hidden",
                    "relative",
                    "landing-opencli-terminal-mask",
                )}
            >
                <div
                    className={clsx(
                        "animate-opencli-scroll",
                        "will-change-transform",
                        "text-[11px] landing-sm:text-xs",
                        "leading-[17px]",
                        "font-jetBrains-mono",
                        "select-none",
                    )}
                >
                    <CommandList />
                    <CommandList />
                </div>
            </div>
        </div>
    );
};
