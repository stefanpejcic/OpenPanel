# OpenPanel

> OpenPanel is a self-hosted web hosting control panel for Linux servers. Every hosting account runs in its own rootless Podman containers, with its own web server, MySQL/MariaDB, PHP versions and the resource limits you set. It comes as a free Community Edition and a paid Enterprise Edition for hosting providers, priced at a fixed €14.95 per server per month with no per-account fees.

This is the main OpenPanel website. Technical documentation is at https://openpanel.com/docs/, the complete documentation in one file at https://openpanel.com/llms-full.txt.

## Key facts

- Isolation: one rootless Podman instance per hosting account; each service (web server, PHP-FPM, database, Redis and others) runs in its own container. Accounts cannot see each other's files, processes or containers.
- Editions: Community Edition is free for up to 3 users. Enterprise is €14.95 per server per month or €149.50 per year, with unlimited accounts, and adds email, FTP, resellers, the WAF, AI & bot control and multi-server management. Annual Enterprise keeps today's price for life.
- Runs on: Ubuntu, Debian, AlmaLinux, Rocky Linux and CentOS, on AMD64 (x86-64) and ARM64. Install with one command: `bash <(curl -sSL https://openpanel.org)`.
- Two interfaces: OpenPanel for hosting users, OpenAdmin for server administrators. Every action is also an opencli command.
- Automation: REST API with 160+ endpoints, opencli, and a built-in MCP server for Claude, Cursor and Codex.
- Billing: provisioning modules for WHMCS, FOSSBilling, Blesta, ClientExec and WISECP.
- Security: firewall with CrowdSec, CorazaWAF with the OWASP Core Rule Set, AI crawler and bot control, scanned container images, real-time malware scanning, WordPress vulnerability scans, 2FA and passkeys, activity log.
- Privacy: websites, databases and emails stay on the server. Anonymous weekly totals (counts, versions, module usage) are sent to OpenPanel by default, never usernames, domains or IP addresses, and can be turned off, like the other optional outside services: [what is sent and how to turn it off](https://openpanel.com/docs/articles/security/outside-services/).
- Migration: imports cPanel, DirectAdmin and CyberPanel backups. Free migration service with an annual Enterprise license (up to 20 accounts and 500 GB).
- License: the source of every component is public on GitHub. OpenPanel UI and OpenAdmin are distributed under a EULA; opencli and configuration files under CC BY-NC 4.0. It is source-available, not OSI open source.
- Transparency: public builds on GitHub Actions, daily install tests on every supported OS, a public vulnerability feed for the code, services and images it ships, and every reported vulnerability with affected and fixed versions.

## Product

- [Home](https://openpanel.com/): Overview of OpenPanel, the web hosting control panel built on containers.
- [All features](https://openpanel.com/features/): Every feature and integration, with the edition it is in.
- [Community Edition](https://openpanel.com/community/): The free edition, for VPS and private use.
- [Enterprise](https://openpanel.com/enterprise/): Email, FTP, resellers, unlimited accounts and support, priced per server.
- [Pricing and editions compared](https://openpanel.com/pricing/): Community vs Enterprise, monthly and annual prices.
- [NOC partner licenses](https://openpanel.com/licenses-for-partners/): Volume pricing for hosting providers.

## Features

- [WordPress hosting](https://openpanel.com/features/wordpress/): WP Manager, bulk updates and backups, vulnerability scans, caching, staging.
- [Security](https://openpanel.com/features/security/): The ten security layers, from the firewall to the activity log.
- [Docker containers](https://openpanel.com/features/containers/): Run any Docker image next to websites, with its own domain and limits.
- [Caching](https://openpanel.com/features/cache/): Varnish page cache, Redis, Valkey or Memcached per account, OPcache.
- [Backups](https://openpanel.com/features/backups/): Incremental, encrypted backups of every account to your own storage, restores by users. Enterprise.
- [Email hosting](https://openpanel.com/features/email/): Mail server with webmail, spam and virus filtering, DKIM, SPF and DMARC.
- [Multi-server clustering](https://openpanel.com/features/clustering/): Manage every server from one OpenAdmin, move accounts between servers.
- [AI](https://openpanel.com/features/ai/): AI Assistant for users, MCP server, per-site AI crawler control.
- [Billing integrations](https://openpanel.com/features/billing/): WHMCS, FOSSBilling, Blesta, ClientExec and WISECP modules.
- [Mobile app](https://openpanel.com/features/mobile/): Manage the server from a phone.
- [Plugins](https://openpanel.com/plugins/) and [themes](https://openpanel.com/themes/): Marketplace for the user panel.

## Switching from another panel

- [OpenPanel vs cPanel](https://openpanel.com/cpanel-alternative/): Fixed price per server instead of per-account billing.
- [OpenPanel vs Plesk](https://openpanel.com/plesk-alternative/): No paid extensions or per-domain add-ons.
- [OpenPanel vs DirectAdmin](https://openpanel.com/directadmin-alternative/): No account limit per license tier.
- [OpenPanel vs CyberPanel](https://openpanel.com/cyberpanel-alternative/): Every user and service in its own container.
- [OpenPanel vs Enhance](https://openpanel.com/enhance-alternative/): One flat price per server, not a fee per website.
- [Free migration](https://openpanel.com/migrations/): We move accounts from cPanel, Plesk, DirectAdmin or CyberPanel.

## Solutions

- [For hosting providers](https://openpanel.com/solutions/for-hosting-providers/): One license per server, white-label, billing integrations.
- [For agencies](https://openpanel.com/solutions/for-agencies/): Isolated hosting for client sites.

## Trust and transparency

- [Transparency](https://openpanel.com/transparency/): How OpenPanel is built and shipped: repositories, builds, install tests, security reports.
- [Vulnerabilities](https://openpanel.com/security/vulnerabilities/): OpenPanel's own advisories and a daily scan of every service and image it uses.
- [OpenPanel Rule Set](https://openpanel.com/security/ruleset/): Open WAF rules for known WordPress plugin vulnerabilities, built into OpenPanel, with every CVE that was tested.
- [Website security check](https://openpanel.com/security/audit/): Free tool, no sign-up: a passive scan of any site for SSL/TLS, security headers, WordPress and JavaScript vulnerabilities, exposed files, open ports, SPF/DKIM/DMARC and mail TLS, Google Safe Browsing and spam blocklists, subdomain takeover, domain expiry and speed, with a 0-100 score and shareable reports.
- [Usage statistics](https://openpanel.com/statistics/): Active installs and the latest version.
- [Changelog](https://openpanel.com/changelog/): Release notes for every version.
- [Roadmap](https://openpanel.com/roadmap/): What is planned next.

## Get started

- [Install](https://openpanel.com/install/): Install command and options.
- [System requirements](https://openpanel.com/docs/articles/install-update/system-requirements/): RAM, CPU and disk for 1 to 100+ websites.
- [Live demo](https://openpanel.com/demo/): Try OpenPanel and OpenAdmin in the browser.
- [Documentation](https://openpanel.com/docs/): OpenPanel, OpenAdmin, opencli and the REST API.

## Community

- [Blog](https://openpanel.com/blog/): Release notes, feature announcements and hosting how-tos.
- [GitHub](https://github.com/stefanpejcic/OpenPanel): Source, issue tracker and discussions.
- [Discord](https://discord.com/invite/7bNY8fANqF): Community chat for support.
- [Reddit](https://www.reddit.com/r/openpanelco/): Community discussion board.

## Optional

- [Full context version](https://openpanel.com/llms-full.txt): Complete OpenPanel and OpenAdmin documentation inline, for larger context windows.
