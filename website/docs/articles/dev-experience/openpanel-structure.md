---
sidebar_label: "OpenPanel Folder Structure"
---

# Control Panel Files and Folder Structure Explained

OpenPanel uses the following files and directories:

Configuration:
```
/etc/openpanel/
├── apache/                   - Apache configuration template for user accounts.
├── backups/                  - Backup templates for user accounts.
├── bind9/                    - Configuration for DNS service.
├── caddy/                    - Caddy webserver configuration and data.
├── clamav/                   - ClamAV service configuration.
├── csf/                      - CSF blocklists.
├── docker/                   - Compose templates for the server and user accounts.
├── ftp/                      - Settings and user data for FTP service.
├── goaccess/                 - GeoIP database for GoAccess reports.
├── litespeed/                - LiteSpeed Enterprise configuration template.
├── mysql/                    - Database schema and MySQL configuration.
├── nginx/                    - Nginx configuration and per-domain VirtualHost templates.
├── ofelia/                   - Template of crons.ini for new accounts.
├── openadmin/                - Settings for the admin panel.
├── openlitespeed/            - OpenLiteSpeed configuration template.
├── openpanel/                - Settings for the user panel.
├── openresty/                - OpenResty configuration template.
├── php/                      - PHP blueprints, ionCube and Snuffleupagus.
├── postgres/                 - PostgreSQL configuration template.
├── skeleton/                 - Files used for new user accounts.
├── ssh/                      - SSH configuration and motd.
├── sysctl/                   - Kernel settings applied on the server.
├── systemd/                  - Memory and disk I/O tuning services.
├── varnish/                  - Varnish configuration template.
└── wordpress/                - WP-CLI, plugin and theme sets for WordPress.
```

Default configuration can be viewed [here](https://github.com/stefanpejcic/OpenPanel-configuration).


## User Files

All files for a user are stored in their /home directory: `/home/$docker_context/`:

```
/home/stefan/
├── docker-compose.yml        - Contains all services that user can run.
├── .env                      - Contains ports, resource limits and passwords for services.
├── httpd.conf                - main configuration that is used IF user runs Apache webserver.
├── nginx.conf                - main configuration that is used IF user runs Nginx webserver.
├── openresty.conf            - main configuration that is used IF user runs OpenResty webserver.
├── openlitespeed.conf        - main configuration that is used IF user runs OpenLitespeed webserver.
├── litespeed.conf            - main configuration that is used IF user runs LiteSpeed Enterprise webserver.
├── default.vcl               - Varnish Configuration that is used if Varnish cache is enabled for user.
├── php.ini/                  - php.ini files that user can edit via 'OpenPanel > PHP > php.ini Editor' page.
├── crons.ini                 - Cron jobs that user can edit via 'OpenPanel > Cron Jobs' page.
├── backup.env                - Backup configuration that user can edit via 'OpenPanel > Backups > Destination' page.
├── my.cnf                    - MySQL root user logins that are used for ALL actions from the OpenPanel UI.
├── custom.cnf                - MySQL Configuration that user can edit via 'OpenPanel > MySQL > Configuration' page.
├── postgre_custom.conf       - PostgreSQL Configuration that user can edit via 'OpenPanel > PostgreSQL > Configuration' page.
├── pma.php                   - used to allow auto-login to phpMyAdmin from OpenPanel UI.
├── docker-data/              - Podman storage: containers, images, volumes..
│   └── volumes/ 
│       ├── $context_html_data/             - Website files (/var/www/html/ in 'OpenPanel > File Manager' page).
│       ├── $context_mysql_data/            - MySQL storage (all databases).
│       ├── $context_mysql_dumps/           - MySQL /tmp folder used for dumps.
│       ├── $context_pg_data/               - PostgreSQL storage (all databases).
│       └── $context_webserver_data/        - VirtualHosts files for domains.
├── .config/containers/       - Podman configuration (storage.conf and containers.conf).
└── sockets/                  - sockets for running services.
```

## User Services files

Certain files are shared across user services to provide Administrators with a single point of management. This enables faster updates and easier customization for all users. For example, it allows updating WP-CLI simultaneously for everyone or configuring OpenLiteSpeed consistently across all accounts.

- `/etc/openpanel/wordpress/wp-cli.phar`           - WP-CLI binary used in OpenLitespeed and all PHP containers.
- `/etc/openpanel/openlitespeed/start.sh`          - Sets permissions and maps all individual VHosts files on OpenLitespeed.
- `/etc/openpanel/nginx/certs/`                    - Self-signed SSL files for domains used inside user webservers.
- `/etc/openpanel/nginx/default_page.html`         - Landing page displayed on user domains if no files exist.
- `/etc/openpanel/mysql/scripts/dump.sh`           - Script used to generate mysql dumps when performing backups.
- `/etc/openpanel/mysql/phpmyadmin/config.inc.php` - phpMyAdmin configuration file that allows auto-login from UI.
- `/etc/openpanel/php/ioncube/`                    - Ioncube Loader files for PHP.
- `/etc/openpanel/php/ioncube_extension.ini`       - Ioncube Loader extension for PHP.

## Shared Services files

Files that are used by shared services like FTP, Caddy webserver and Mailserver.

- `/etc/openpanel/ftp/vsftpd.conf`                 - Configuration for the FTP service.
- `/etc/openpanel/caddy/Caddyfile`                 - Main configuration for the Caddy webserver.
- `/etc/openpanel/caddy/domains/`                  - Caddy configuration for every domain on the server.

## Templates files

Files that are used for new services/domains that users add.

- `/etc/openpanel/docker/compose/nodejs.yml`       - Used for new docker services via 'OpenPanel > Websites > Install app > Node.js' page.
- `/etc/openpanel/docker/compose/python.yml`       - Used for new docker services via 'OpenPanel > Websites > Install app > Python' page.
- `/etc/openpanel/docker/compose/ruby.yml`       - Used for new docker services via 'OpenPanel > Websites > Install app > Ruby' page.
- `/etc/openpanel/docker/compose/java.yml`       - Used for new docker services via 'OpenPanel > Websites > Install app > Java' page.
- `/etc/openpanel/docker/compose/dotnet.yml`     - Used for new docker services via 'OpenPanel > Websites > Install app > .NET' page.
- `/etc/openpanel/apache/httpd.conf`     - Main configuration file used for new users with Apache webserver.
- `/etc/openpanel/backups/backup.env`     - Template used for new user backups.
- `/etc/openpanel/backups/customized.template`     - Notifications template used for user backups.
- `/etc/openpanel/bind9/zone_template.txt` - DNS zone template used for new domains with IPv4 set for the user.
- `/etc/openpanel/bind9/zone_template_ipv6.txt` - DNS zone template used for new domains with IPv6 set for the user.
- `/etc/openpanel/caddy/templates/domain.conf` - Caddyfile used for new domains.
- `/etc/openpanel/caddy/templates/suspended_domain.html` - Landing page displayed on suspended domains for a user.
- `/etc/openpanel/caddy/templates/suspended_user.html` - Landing page displayed on domains for a suspended user.
- `/etc/openpanel/csf/csf.blocklists` - CSF blocklists used when configuring Sentinel Firewall.
- `/etc/openpanel/mysql/user.cnf` - Configuration file used for MySQL services.


## Configuration files

- `/etc/openpanel/caddy/templates/wp.rules` - Rules used for hardening options in WP Manager.
- `/etc/openpanel/clamav/domains.list` - Domain folders watched by the ClamAV upload scanner.
- `/etc/openpanel/csf/csf.blocklists` - CSF blocklists used when configuring Sentinel Firewall.
- `/etc/openpanel/ftp/start_vsftpd.sh` - Entrypoint for FTP service (creates accounts on startup).
- `/etc/openpanel/ftp/vsftpd.conf` - Vsftpd main configuration file.
- `/etc/openpanel/mysql/initialize/1.1/plans.sql` - Initializes database on OpenPanel installation.
- `/etc/openpanel/mysql/host_my.cnf` - Stores mysql logins for the OpenPanel installation.
- `/etc/openpanel/mysql/keys.txt` - List of configuration keys editable from 'OpenPanel > MySQL > Configuration' page.
- `/etc/openpanel/nginx/vhosts/1.1/docker_apache_domain.conf` - VirtualHosts template for new domains on Apache webserver.
- `/etc/openpanel/nginx/vhosts/1.1/docker_nginx_domain.conf` - VirtualHosts template for new domains on Nginx webserver.
- `/etc/openpanel/nginx/vhosts/1.1/docker_openresty_domain.conf` - VirtualHosts template for new domains on OpenResty webserver.
- `/etc/openpanel/nginx/vhosts/1.1/docker_openlitespeed_domain.conf` - VirtualHosts template for new domains on OpenLiteSpeed webserver.
- `/etc/openpanel/nginx/vhosts/1.1/docker_litespeed_domain.conf` - VirtualHosts template for new domains on LiteSpeed Enterprise webserver.
- `/etc/openpanel/docker/templates/applications.yml` - One-click Docker apps offered in the OpenPanel Auto Installer.
- NOTE: list is incomplete, please refer to https://github.com/stefanpejcic/openpanel-configuration/tree/main for a full list.
