---
sidebar_position: 4
---

# Modules

Modules extend the OpenPanel UI by adding new features and pages. To make a feature available to a user or plan, it must first be activated as a module.

Modules are managed on **Settings > Modules**. They are grouped by the area of OpenPanel they belong to: Account, Domains & DNS, Websites & apps, Email, Databases, Files & backups, PHP & runtimes, Containers & server and Security. Each module is one compact row with its name, path, edition and a switch to turn it on or off.

- Click an area in the side list to show only its modules, or **All modules** to show them all again.
- Use the search box to find modules by name or path, and the filters to show only enabled or disabled modules, or only Community, Enterprise or plugin ones.
- **Enable all** and **Disable all** next to an area turn on or off every module in it. They only touch the modules currently shown, so filter first to change just some of them.
- Changes are saved together: click **Save changes**, or **Discard** to drop them.

When [usage stats](/docs/articles/security/outside-services/#usage-stats) are on and you switch off a module that was used in the last 7 days, its row says who used it, for example *This feature was used by 4 users (mark, philip, ana, john) in the last 7 days.* You can still save.

Modules that need an Enterprise license are marked as such and can't be turned on with a Community license.

![Modules page with the areas in a side list and one row per module with its path, edition and switch](/img/openadmin-screenshots/settings/modules-page.png#gh-light-mode-only)
![Modules page with the areas in a side list and one row per module with its path, edition and switch](/img/openadmin-screenshots/settings/modules-page_dark.png#gh-dark-mode-only)

- Modules are **core features** that are already available on installation and are developed by OpenPanel.

## Plugins

Plugins add pages to the user panel and are managed on the same page. Click **Add plugin** to see the plugins from the official list that aren't installed yet, and **Install** one. Installed plugins are listed in the **Plugins** area like any other module: turn one on, click **Save changes**, and add it to the feature sets of the plans that should get it in **Hosting plans > Feature manager**.

Each installed plugin shows its version, an **Update to x.y.z** button when the list has a newer version, and **Uninstall**, which deletes the plugin and turns it off. Use the **Plugins** filter to show only plugins.

A plugin only runs commands inside each user's own containers, never on the server. To build or install one by hand, see [Plugins](/docs/articles/dev-experience/openpanel-plugins/).

Available Modules:

## Notifications

The **`notifications`** module is required to send email notifications to users.

When enabled:
* Emails are sent according to each user’s notification preferences.
* Users can manage their preferences through the OpenPanel UI at: [**Account > Notifications**](/docs/panel/account/notifications/).

When disabled:
* No emails will be sent, regardless of user preferences.

Customize email notifications:
* To **set default preferences for new users** edit the [`/etc/openpanel/skeleton/notifications.yaml`](https://github.com/stefanpejcic/openpanel-configuration/blob/main/skeleton/notifications.yaml) file.
* To **customize email templates** refer to [Customizing OpenAdmin Email Templates](/docs/articles/dev-experience/customizing-openadmin-email-templates/).
* To **configure custom SMTP** use [OpenAdmin > Settings > Notifications page](/docs/admin/settings/notifications/).



## Account

The **`account`** module is required for users to change their email, password or username.

When enabled:
* Users can change their email, password and username through the OpenPanel UI at: [**Account > Login details**](/docs/panel/account/).

When disabled:
* Users can not change their passwords from OpenPanel UI, only from 'Password Reset' on login form, if this option is enabled.

Customize password and username changes:
* To **enable or disable password reset on login forms** edit 'Enable password reset on login' setting from [OpenAdmin > Settings > OpenPanel](/docs/admin/settings/openpanel/).
* To **prevent users from changing their username** edit 'Allow users to change username' setting from  [OpenAdmin > Settings > OpenPanel](/docs/admin/settings/openpanel/).


## Sessions

The **`sessions`** module allows users to view and manage their active sessions.

When enabled:
* Users can view all their active sessions, logs and terminate any session through the OpenPanel UI at: [**Security > Active sessions**](/docs/panel/security/active_sessions/).

When disabled:
* Users can not access the *Security > Active sessions* page.

Customize sessions duration:
* To **control session duration** edit 'Session duration' setting from [OpenAdmin > Settings > OpenPanel](/docs/admin/settings/openpanel/#login-sessions).
* To **control session lifetime** edit 'Session lifetime' setting from [OpenAdmin > Settings > OpenPanel](/docs/admin/settings/openpanel/#login-sessions).

## Locale

The **`locale`** (Languages) module allows users to change panel language.

When enabled:
* Users can change their preferred language for OpenPanel UI from the [**Account > Language** page](/docs/panel/account/language/).

When disabled:
* Users can not access the *Account > Language* page to change their locale.
* Users are forced to the Admin defined default locale.

Customize locales:
* To **set the default locale** use [OpenAdmin > Settings > Locales](/docs/articles/accounts/default-user-locales/).
* To **install new locales for users** use the [OpenAdmin > Settings > Locales](/docs/admin/settings/locales/#install-locale).
* To **create a new translation** please see [How to Create a New Locale](/docs/admin/settings/locales/#edit-locale)


## Favorites

The **`favorites`** module allows users to *pin* items in their sidebar menu for quick navigation.

When enabled:
* Users can add pages to favorites with **left-click** on ⭐ icon in the top bar.
* Users can remove pages from favorites with **right-click** on ⭐ icon in the top bar.
* Users can access favorites from sidebar menu.
* Users can access the [**Account > Favorites** page](/docs/panel/account/favorites/).

When disabled:
* Users can not access the *Account > Favorites* page to manage favorites.
* Users do not see favorites in the sidebar nor the ⭐ icon in the top bar.

Customize favorites:
* To **control the total number of favorites for user** (default is 10) use [`favorites_items` config](https://dev.openpanel.com/cli/config.html#favorites-items).
* To **edit user's favorites from terminal** edit their: `/etc/openpanel/openpanel/core/users/{current_username}/favorites.json` file.


## Varnish

The **`varnish`** module allows users to control varnish caching for their domains.

When enabled:
* Varnish server starts for user and proxies traffic back to their webserver. 
* Users can access the [**Cache & search > Varnish** page](/docs/panel/caching/varnish/).
* Users can enable/disable Varnish service.
* Users can enable/disable Varnish caching per domain.
* Users can view logs for the Varnish service.

When disabled:
* Users do not have access to the *Cache & search > Varnish* page.
* Varnish is used only if Administrator enabled it for user when creating the account. 

Customize options:
* To **enable/disable Varnish for all new users** use [*OpenAdmin > Settings > User defaults* page and *Enable Varnish Proxy* option](/docs/admin/settings/defaults/).
* To **enable/disable Varnish for a single user** when creating their account use the [**Enable Varnish cache** option](/docs/articles/containers/how-to-set-nginx-apache-varnish-per-user-in-openpanel/).
* To **change default CPU/RAM for service** use the [*OpenAdmin > Settings > User defaults* page](/docs/admin/settings/defaults/).
* The **cache size** is 60% of the container's RAM limit and follows it, so set `VARNISH_RAM` in the `.env` file or the RAM limit of the container. Since 2.0.36 `VARNISH_SIZE` is not used, the variable is set by the container itself when it starts. Existing accounts switch to this when Varnish is turned off and on after the update, accounts whose Varnish service was edited by hand in `docker-compose.yml` keep using `VARNISH_SIZE` from `.env`.
* To **edit the default.vcl file for Varnish** use the [*OpenAdmin > Domains > VirtualHost Templates* page](/docs/admin/domains/vhost_templates/#varnish-template) or edit file: [`/etc/openpanel/varnish/default.vcl`](https://github.com/stefanpejcic/openpanel-configuration/blob/main/varnish/default.vcl).
* To **purge Varnish cache** refer to [How-to Guides > Purging Varnish Cache](/docs/articles/websites/purge-varnish-cache-from-terminal/)


## Docker

The **`docker`** module allows users to manage and add new docker containers.

When enabled:
* Users can access the [**Containers**](/docs/panel/containers/) page to view and manage services.
* Users can use the **Add Service** form on the [**Containers**](/docs/panel/containers/#adding-new-services) page to add new services.
* Users can access [**Containers > Logs**](/docs/panel/containers/logs/) page to view service logs.

When disabled:
* Users can not access any of the *Containers* pages.

The web terminal, changing a service's image tag, and switching the webserver/MySQL type each live behind their own module below rather than `docker` - see **Web Terminal**, **Change Container Image Tag**, **Switch WebServer**, and **Switch MySQL Type**.


## Web terminal {#terminal}

The **`terminal`** module allows users to run podman exec commands from an interactive shell inside their containers.

When enabled:
* Users can access [**Containers > Terminal**](/docs/panel/containers/terminal/) page to run podman exec commands.

When disabled:
* Users do not have access to the *Containers > Terminal* page.

Customize options:
* [Disable the Terminal](/docs/articles/dev-experience/disable-openpanel-web-terminal/)


## Change container image tag {#change-image}

The **`change_image`** module allows users to change the image tag used by a container.

When enabled:
* Users can access [**Containers > Software versions**](/docs/panel/containers/change/) page to change images tag.

When disabled:
* Users do not have access to the *Containers > Software versions* page.

To choose which versions users run, see [How to Restrict Software Versions for Users](/docs/articles/containers/how-to-restrict-software-versions-for-users/).


## Switch WebServer {#change-ws}

The **`change_ws`** module allows users to switch the webserver used for their account.

When enabled:
* Users can access [**Web server config > Web server type**](/docs/panel/webserver/webserver_type/) page to switch webservers.

When disabled:
* Users do not have access to the *Web server config > Web server type* page.

To keep the page but offer only some webservers, see [How to Disable Webservers for Users](/docs/articles/web-servers/how-to-disable-webservers-for-users/).


## Switch MySQL type {#change-db}

The **`change_db`** module allows users to switch between MySQL, MariaDB and Percona for their account.

When enabled:
* Users can access [**MySQL > Server type**](/docs/panel/mysql/server_type/) page to switch between MySQL, MariaDB and Percona.

When disabled:
* Users do not have access to the *MySQL > Server type* page.


## Fix permissions

The **`fix_permissions`** module allows users to reset file/folder permissions.

When enabled:
* Users can access the [**Files > Fix permissions** page](/docs/panel/files/fix_permissions/).

When disabled:
* Users can not access the *Files > Fix permissions* page.


## FTP

The **`ftp`** module allows users to create and manage FTP sub-accounts.

When enabled:
* Users can access the [**Files > FTP accounts** page](/docs/panel/files/FTP/) to manage FTP accounts.

When disabled:
* Users can not create and manage FTP accounts.

Customize options:
* To **configure FTP server** refer to [*How-to Guides > Setup FTP](/docs/articles/user-experience/how-to-setup-ftp-in-openpanel/).
* To **edit VSFTPD configuration** edit the [`/etc/openpanel/ftp/vsftpd.conf` file](https://github.com/stefanpejcic/openpanel-configuration/blob/main/ftp/vsftpd.conf).
* To **view all ftp accounts on a server** use the [*OpenAdmin > Services > FTP* page](/docs/admin/services/ftp/).
* To **limit number of ftp accounts per user** edit the ftp accounts limit when creating/editing hosting packages.

## Emails

The **`emails`** module allows users to create and manage Email accounts.

When enabled:
* Users can access the [**Email > Accounts** page](/docs/panel/emails/) to manage Email accounts.

When disabled:
* Users can not create and manage Email accounts.

Customize options:
* To **configure email server** refer to [*How-to Guides > Configure Email Server*](/docs/articles/user-experience/how-to-setup-email-in-openpanel/).
* To **configure email client** refer to [*How-to Guides > How to setup your email client*](/docs/articles/email/how-to-setup-your-email-client/).
* To **view all email accounts on a server** use the [*OpenAdmin > Emails > Accounts* page](/docs/admin/emails/).
* To **set up fail2ban** refer to [*How-to Guides > Setup Fail2ban](/docs/articles/email/how-to-setup-fail2ban-mailserver-openpanel/).
* To **set up Rspamd** use the [*OpenAdmin > Emails > Rspamd* page](/docs/admin/emails/rspamd/).
* To **set up DKIM for a domain** refer to [*How-to Guides > Setup DKIM](/docs/articles/email/how-to-setup-dkim-for-mailserver/).
* To **limit number of email accounts per user** edit the email accounts limit when creating/editing hosting packages.


## Webmail

The **`webmail`** module allows users to auto-login to Roundcube webmail for their Email accounts.

When enabled:
* Users can open Roundcube from the [**Email > Webmail**](/docs/panel/emails/webmail/) link and are logged in automatically.

When disabled:
* Users can not auto-login to webmail.

Customize options:
* To **set webmail domain or relay hosts** use the [*OpenAdmin > Emails > Settings* page](/docs/admin/emails/settings/).


## Email filters

The **`email_filters`** module allows users to configure filters and forwarders for their emails.

When enabled:
* Users can access the [**Email > Filters** page](/docs/panel/emails/filters/).

When disabled:
* Users can not access the *Email > Filters* page.



## Email aliases

The **`email_aliases`** module allows users to forward mail from a non-existing address to one or more destinations.

When enabled:
* Users can access the [**Email > Aliases** page](/docs/panel/emails/aliases/).

When disabled:
* Users can not access the *Email > Aliases* page.


## Address importer {#email-import}

The **`email_import`** module allows users to import email addresses from a CSV file.

When enabled:
* Users can access the [**Email > Import** page](/docs/panel/emails/import/).

When disabled:
* Users can not access the *Email > Import* page.


## Email migration

The **`email_migrate`** module allows users to copy emails from another IMAP server into their email accounts.

When enabled:
* Users can access the [**Email > Migrate** page](/docs/panel/emails/migrate/).

When disabled:
* Users can not access the *Email > Migrate* page.


## Track delivery {#email-track}

The **`email_track`** module allows users to see all sent and received emails of their account, and why an email was not delivered.

The module is not turned on by default, also not when an Enterprise license is activated. The *default* feature set of new servers already has the feature, so there it is enough to enable the module. On older servers also add it to the feature sets in the [Feature Manager](/docs/admin/plans/feature-manager/). Emails are kept for 10 days, [change that](/docs/articles/email/track-delivery-history/) with `opencli config update email_track_days <DAYS>`.

When enabled:
* The server reads the mail log every minute and saves the emails of every account in its own database.
* Users can access the [**Email > Track delivery** page](/docs/panel/emails/track_delivery/).
* Administrators and resellers see the emails in [**Emails > Track delivery**](/docs/admin/emails/track_delivery) in OpenAdmin.

When disabled:
* Users can not access the *Email > Track delivery* page.
* New emails are not saved. Saved ones are deleted when they get older than the set number of days.


## Address exporter {#email-export}

The **`email_export`** module allows users to export all their email addresses to a CSV file.

When enabled:
* Users can export email addresses by visiting: `/emails/export`

When disabled:
* Users can not export their email addresses.



## Default address

The **`email_default`** module allows users to create default (catch-all) email addresses.

When enabled:
* Users can access the [**Email > Catch-all address** page](/docs/panel/emails/default_address/).

When disabled:
* Users can not access the *Email > Catch-all address* page.



## Email deliverability

The **`email_deliverability`** module allows users to check and validate SPF, DKIM and DMARC records for their domains.

When enabled:
* Users can access the [**Email > Deliverability** page](/docs/panel/emails/email_deliverability/) to view DNS records.

When disabled:
* Users can not access the *Email > Deliverability* page.


## MySQL

The **`mysql`** module allows users to create and manage mysql databases.

When enabled:
* MySQL/MariaDB auto-starts when user accesses Databases section, opens phpMyAdmin or installs WordPress.
* Users can access the [**MySQL > Databases** page](/docs/panel/mysql/databases/) to manage databases.
* Users can access the [**MySQL > Databases > New database** page](/docs/panel/mysql/new_db/) to create databases.
* Users can access the [**MySQL > Databases > Database wizard** page](/docs/panel/mysql/wizard/) to create database, user and assign privileges.
* Users can access the [**MySQL > Users** page](/docs/panel/mysql/users/) to manage users.
* Users can access the [**MySQL > Users > Create user** page](/docs/panel/mysql/new_user/) to create users.
* Users can access the [**MySQL > Users > Change password** page](/docs/panel/mysql/users/#change-user-password) to change password for a user.
* Users can access the [**MySQL > Users > Assign user** page](/docs/panel/mysql/assign/) to assign all privileges to user over a database.
* Users can access the [**MySQL > Users > Remove user** page](/docs/panel/mysql/remove/) to revoke all privileges to user over a database.

When disabled:
* Users do not have access to the *MySQL* section.

Customize options:
* To **set mysql or mariadb for all new users** use [*OpenAdmin > Settings > User defaults* page and *MySQL type* option](/docs/admin/settings/defaults/).
* To **set mysql, percona or mariadb for a single user** when creating their account use the [**MySQL Type** option](/docs/articles/containers/how-to-set-mysql-mariadb-per-user-in-openpanel/).
* To **change default CPU/RAM for service** use the [*OpenAdmin > Settings > User defaults* page](/docs/admin/settings/defaults/).
* To **restrict access to system users** edit the [`mysql_restricted_usernames`](https://dev.openpanel.com/cli/config.html#mysql-restricted-usernames) setting.
* To **restrict access to system databases** edit the [`mysql_restricted_databases`](https://dev.openpanel.com/cli/config.html#mysql-restricted-databases) setting.
* To **increase the startup time allowed for waiting MySQL to initalize** increase [`mysql_startup_time`](https://dev.openpanel.com/cli/config.html#mysql-startup-time).


How-to guides:
* To **connect to a database** refer to [*How-to Guides > Connecting to MySQL Server from Applications in OpenPanel](/docs/articles/databases/how-to-connect-to-mysql-from-php-applications-in-openpanel/).
* To **troubleshoot errors** refer to [*How-to Guides > How to troubleshoot: Error establishing a database connection](/docs/articles/databases/how-to-troubleshoot-error-establishing-a-database-connection/).


## MySQL root password

The **`mysql_root_password`** module allows users to change password for their MySQL root user from the user panel.

When enabled:
* Users can access the [**MySQL > Root password** page](/docs/panel/mysql/root-password/) to change root user password.

When disabled:
* Users do not have access to the *MySQL > Root password* page.



## MySQL show processes {#mysql-show-processlist}

The **`mysql_processlist`** module allows users to view the MySQL process list.

When enabled:
* Users can access the [**MySQL > Running queries** page](/docs/panel/mysql/processlist/) to view all active processes.

When disabled:
* Users do not have access to the *MySQL > Running queries* page.


## Remote MySQL

The **`remote_mysql`** module allows users to enable/disable remote access to mysql.

When enabled:
* Remote access is disabled by default.
* Random port is allocated per user for their mysql instances.
* Users can access the [**MySQL > Remote access** page](/docs/panel/mysql/remote/) to enable/disable remote access.
* Users can connect to any database from remote location once the option is enabled.

When disabled:
* Remote access is disabled.

Customize options:
* None


## phpMyAdmin

The **`phpmyadmin`** module allows users to manage phpMyAdmin service. Servers installed with 2.2.0 or newer have it off, with [Gavran](#gavran) on instead.

When enabled:
* Users can open phpMyAdmin from the [**MySQL > phpMyAdmin**](/docs/panel/mysql/phpmyadmin/) link (opens in a new tab, logged in automatically).
* phpMyAdmin is available on a `https://DOMAIN:2053` when domain is set, or `http://IP:8888` when IP is set for panel access.

When disabled:
* Users do not have access to the *phpMyAdmin* service.

Customize options:
* To **change CPU/RAM for phpMyAdmin service** or values: **php_max_execution_time, php_memory_limit, php_upload_limit** use [*OpenAdmin > Services > Service limits](/docs/admin/services/limits/).

How-to guides:
* To **import tables into a database** refer to [**the Documentation**](/docs/panel/mysql/phpmyadmin/#import-sql-files).

## Gavran

The **`gavran`** module lets users manage their MySQL, MariaDB and PostgreSQL databases in [Gavran](https://github.com/stefanpejcic/Gavran), a lightweight database client that works next to phpMyAdmin or instead of it. It's available from OpenPanel 2.0.37 and on by default on servers installed with 2.2.0 or newer.

When enabled:
* OpenAdmin starts the `gavran` container right away, the first start downloads its image.
* Users can open Gavran from the [**MySQL > Gavran**](/docs/panel/mysql/gavran/) and **PostgreSQL > Gavran** links (opens in a new tab, logged in automatically).
* Gavran is served inside OpenPanel, on its domain and port, so no other port has to be open.

When disabled:
* The `gavran` container is stopped and removed. Users' databases are not changed.
* Users do not have access to Gavran.

After turning it on, add it to the feature sets of the plans that should get it, in **Hosting plans > Feature manager**.

Customize options:
* To change the **CPU and RAM limit, the query timeout or the largest import file** use [*OpenAdmin > Services > Service limits*](/docs/admin/services/limits/).

## MySQL import

The **`mysql_import`** module allows users to import files into their databases.

When enabled:
* Users can access the [**MySQL > Import** page](/docs/panel/mysql/import/) to import files into a database.

When disabled:
* Users can not access the *MySQL > Import* page.

Customize options:
* To **set the max file size allowed for import** increase [`mysql_import_max_size_gb`](https://dev.openpanel.com/cli/config.html#mysql-import-max-size-gb) value.

How-to guides:
* To **import into a database** refer to [*How-to Guides > Importing a Database](/docs/articles/containers/import-database/).


## MySQL conf

The **`mysql_conf`** module allows users to edit mysql server configuration.

When enabled:
* Users can access the [**MySQL > Configuration** page](/docs/panel/mysql/configuration/) to edit service .cnf file.

When disabled:
* Users can not access the *MySQL > Configuration* page.

Customize options:
* To **set available options for configuration** edit file: [`/etc/openpanel/mysql/keys.txt`](https://github.com/stefanpejcic/openpanel-configuration/blob/main/mysql/keys.txt).
* To **edit the mysql.cnf file for a single user** edit file: `/home/${username}/custom.cnf`.
* To **edit the mysql.cnf file for all new users** edit file: [`/etc/openpanel/mysql/user.cnf`](https://github.com/stefanpejcic/openpanel-configuration/blob/main/mysql/user.cnf).


## MongoDB

The **`mongodb`** module allows users to create and manage MongoDB databases.

When enabled:
* Users can access the [**MongoDB** section](/docs/panel/mongodb/databases/) to manage databases and users.
* Users can view active queries on the [**MongoDB > Running queries** page](/docs/panel/mongodb/processlist/).

When disabled:
* Users do not have access to the *MongoDB* section.


## MongoDB import

The **`mongodb_import`** module allows users to import files into their MongoDB databases.

When enabled:
* Users can access the [**MongoDB > Import** page](/docs/panel/mongodb/import/) to import files into a database.

When disabled:
* Users can not access the *MongoDB > Import* page.


## PostgreSQL

The **`postgresql`** module allows users to create and manage PostgreSQL databases and users.

When enabled:
* Users can access the [**PostgreSQL** section](/docs/panel/postgresql/databases/) to manage databases and users.
* Users can view active queries on the [**PostgreSQL > Running queries** page](/docs/panel/postgresql/processlist/).

When disabled:
* Users do not have access to the *PostgreSQL* section.

## Remote PostgreSQL

The **`remote_postgresql`** module allows users to enable/disable remote access to PostgreSQL.

When enabled:
* Remote access is disabled by default.
* Random port is allocated per user for their PostgreSQL instances.
* Users can access the [**PostgreSQL > Remote access** page](/docs/panel/postgresql/remote/) to enable/disable remote access.
* Users can connect to any database from remote location once the option is enabled.

When disabled:
* Remote access is disabled.

Customize options:
* None


## PostgreSQL import

The **`postgresql_import`** module allows users to import files into their databases.

When enabled:
* Users can access the [**PostgreSQL > Import** page](/docs/panel/postgresql/import/) to import files into a database.

When disabled:
* Users can not access the *PostgreSQL > Import* page.

Customize options:
* None


## PostgreSQL conf

The **`postgresql_conf`** module allows users to edit PostgreSQL server configuration.

When enabled:
* Users can access the [**PostgreSQL > Configuration** page](/docs/panel/postgresql/configuration/) to edit `postgresql.conf` settings.

When disabled:
* Users can not access the *PostgreSQL > Configuration* page.


## Crons

The **`crons`** module allows users to schedule [Ofelia](https://hub.docker.com/r/mcuadros/ofelia) cron jobs.

When enabled:
* Users can access the [**Cron Jobs** page](/docs/panel/cronjobs/).
* Users can [add cronjobs](/docs/panel/cronjobs/#add)
* Users can [edit cronjobs](/docs/panel/cronjobs/#edit)
* Users can [view logs for cronjobs](/docs/panel/cronjobs/#logs)
* Users can [edit crons file](/docs/panel/cronjobs/#file-editor)
* Users can [import and export cronjobs](/docs/panel/cronjobs/#import--export)

When disabled:
* Users can not access the *Cron Jobs* pages nor modify crons.

Customize options:
* To **pre-set cronjobs for new users** edit the `/etc/openpanel/ofelia/users.ini` file.
* To **set max file size for the cron file to be editable via OpenPanel UI** set the [`cron_max_file_size_kb`](https://dev.openpanel.com/cli/config.html#cron-max-file-size-kb) value.



## Process manager

The **`process_manager`** module allows users to view and terminate processes from all running services.

When enabled:
* Users can access the [**Processes & services > Processes** page](/docs/panel/processes/process_manager/).

When disabled:
* Users can not access the *Processes & services > Processes* page.

Customize options:
* None


## Server info

The **`info`** module allows users to view server information, hosting plan information and OpenPanel information.

When enabled:
* Users can access the [**Server Info** page](/docs/panel/server_info/).

When disabled:
* Users can not access the *Server Info* page.

Customize options:
* None



## Temporary links

The **`temporary_links`** module allows users to test their websites using temporary subdomains (links are valid for 15 minutes).

When enabled:
* Users can access the [**Live Preview** button on the Site Manager](/docs/panel/applications/wordpress/#temporary-link).

When disabled:
* Users can not access the *Live Preview* button on the Site Manager page.

Customize options:
* To **self-host a proxy service** - refer to [How-to Guides > Temporary Links API](/docs/articles/dev-experience/selfhosted-temporary-links-api/).
* To **configure a custom domain** - update the [`temporary_links` option](https://dev.openpanel.com/cli/config.html#temporary-links).

## Login history

The **`login_history`** module allows users to view login history for their account.

When enabled:
* Users can access the [**Security > Login history** page](/docs/panel/security/login_history/).

When disabled:
* Users can not access the *Security > Login history* page.

Customize options:
* To **control number of logins stored per user** edit 'Login records to keep per user' setting from [OpenAdmin > Settings > OpenPanel](/docs/admin/settings/openpanel/#history).


## 2FA

The **`twofa`** module allows users to enable 2 factor authentication for their account.

When enabled:
* Users can access the [**Security > Two-factor auth** page](/docs/panel/security/2fa).
* 2FA is required on login page if account has enabled it.

When disabled:
* Users can not access the *Security > Two-factor auth* page nor manage 2FA.

Customize options:
* To **enable 2FA widget** use [*OpenAdmin > Settings > OpenPanel* page and *Display 2FA widget* option](/docs/admin/settings/openpanel/).
* To **enforce 2FA for all users** use [*OpenAdmin > Settings > OpenPanel* page and *Enforce 2FA* option](/docs/admin/settings/openpanel/).

## Passkeys

The **`passkeys`** module allows users to set up [Passkeys](https://safety.google/intl/en_in/safety/authentication/passkey/) for their account.

NOTE: Passkeys require that a domain name is used for panel access.

When enabled:
* Users can access the [**Security > Passkeys** page](/docs/panel/security/passkeys).
* 'Sign in with a passkey' is shown on the login page.

When disabled:
* Users can not login using Passkeys.

## Activity

The **`activity`** module allows users to view their activity logs.

When enabled:
* Users can access the [**Security > Activity log** page](/docs/panel/security/account_activity).

When disabled:
* Users can not access the *Security > Activity log* page.

Customize options:
* To **edit activity log from terminal** open file: `/etc/openpanel/openpanel/core/users/{username}/activity.log`.
* To **set total number of lines per user** edit `activity_lines_retention` setting.
* To **set total size of log per user** edit `activity_max_size_bytes` setting.


## Backups

:::warning Deprecated
Use [Account Backups](#account-backups) instead. Accounts that have these backups keep them until you move them.
:::

The **`backups`** module allows users to configure their own backups: what to backup, destination, retention, schedule, etc.

When enabled:
* Users can access the [**Backups** page](/docs/panel/backups/).
* Users can configure backup schedule, encryption, retention and destination.

When disabled:
* Users do not have access to the *Backups > Overview*, *Configuration* and *Destination* pages.
* [Administrators need to configure backups for the user](/docs/articles/backups/configuring-backups/#1-admin-configured).

## Account Backups

*Requires an Enterprise license. It's turned on when you add the license.*

The **`backups_v2`** module lets users look inside, restore and download the [backups the server makes](/docs/admin/backups/accounts/) of their account. The destination, schedule and retention are set by the administrator or the reseller.

When enabled:
* Users whose account is backed up can access the [**Backups** page](/docs/panel/backups/server-backups/).

When disabled:
* Users can not access their backups, the server still makes them.

If a plan has both `backups` and `backups_v2`, the user sees the old **Backups** page until you turn on the new backups for the account.

## Backup wizard

The **`backup_wizard`** module allows users to generate and download a full account backup.

When enabled:
* Users can access the [**Backups > Backup wizard** page](/docs/panel/backups/backup-wizard/) to generate and download a full backup of their account.

When disabled:
* Users can not access the *Backups > Backup wizard* page.



## Services

The **`services`** module allows users to enable/disable services without the Docker module.

When enabled:
* Users can access the [**Processes & services > Services** page](/docs/panel/processes/services/).
* Users can enable/disable services.
* Users can view current service status, resource usage (CPU%, Memory%, Disk I/O, PIDs..), container name (to be used to connect to service from other containers).
* Users can view logs for services.

When disabled:
* Users do not have access to the *Processes & services > Services* page.

To remove services from users' stacks, see [How to Limit Which Services Users Can Run](/docs/articles/containers/how-to-limit-services-for-users/).


## Memcached

The **`memcached`** module allows users to enable/disable Memcached service.

When enabled:
* Users can access the [**Cache & search > Memcached** page](/docs/panel/caching/Memcached/).
* Users can enable/disable Memcached service.
* User can connect to the instance from other containers using: `memcached:11211`
* Users can view logs for the Memcached service.

When disabled:
* Users do not have access to the *Cache & search > Memcached* page.

## Redis

The **`redis`** module allows users to enable/disable Redis service.

When enabled:
* Users can access the [**Cache & search > Redis** page](/docs/panel/caching/Redis/).
* Users can enable/disable Redis service.
* User can connect to the instance from other containers using: `redis:6379`
* Users can view logs for the Redis service.

When disabled:
* Users do not have access to the *Cache & search > Redis* page.

## Valkey

The **`valkey`** module allows users to enable/disable Valkey service.

When enabled:
* Users can access the [**Cache & search > Valkey** page](/docs/panel/caching/valkey/).
* Users can enable/disable Valkey service.
* User can connect to the instance from other containers using: `valkey:6379`
* Users can view logs for the Valkey service.

When disabled:
* Users do not have access to the *Cache & search > Valkey* page.


## ElasticSearch

The **`elasticsearch`** module allows users to enable/disable ElasticSearch service.

When enabled:
* Users can access the [**Cache & search > Elasticsearch** page](/docs/panel/caching/elasticsearch/).
* Users can enable/disable ElasticSearch service.
* User can connect to the instance from other containers using: `elasticsearch:9200`
* Users can view logs for the ElasticSearch service.

When disabled:
* Users do not have access to the *Cache & search > Elasticsearch* page.



## OpenSearch

The **`opensearch`** module allows users to enable/disable OpenSearch service.

When enabled:
* Users can access the [**Cache & search > OpenSearch** page](/docs/panel/caching/opensearch/).
* Users can enable/disable OpenSearch service.
* User can connect to the instance from other containers using: `opensearch:9200`
* Users can view logs for the OpenSearch service.

When disabled:
* Users do not have access to the *Cache & search > OpenSearch* page.


## Disk usage explorer

The **`disk_usage`** module allows users to view disk usage per-directory.

When enabled:
* Users can access the [**Statistics > Disk usage** page](/docs/panel/statistics/disk_usage/).

When disabled:
* Users do not have access to the *Statistics > Disk usage* page.


## Inodes explorer

The **`inodes`** module allows users to view inode usage per-directory.

When enabled:
* Users can access the [**Statistics > Inode usage** page](/docs/panel/statistics/inodes_explorer/).

When disabled:
* Users do not have access to the *Statistics > Inode usage* page.





## AutoInstaller
The **`autoinstaller`** module allows users to open the *Install app* page. Each application on it (WordPress, Website Builder, Drupal, NodeJS, Python, etc.) is shown only when its own module is enabled.

When enabled:
* Users can access the [**Websites > Install app** page](/docs/panel/applications/autoinstaller/).

When disabled:
* Users do not have access to the *Websites > Install app* page.


## Drupal

The **`drupal`** module allows users to install and manage Drupal websites.

When enabled:
* Drupal is available on the Autoinstaller page.
* Users can install Drupal using Auto Installer.
* Users can manage Drupal websites using Site Manager: clone a site, run/restore backups, generate a one-time admin login link, rebuild the cache, and view watchdog logs.
* Users can update Drupal core in place using the *Update* tab (drush-based, one click).

When disabled:
* Drupal is not available on the Autoinstaller page.
* Drupal websites can not be managed via Openpanel.

## Joomla

The **`joomla`** module allows users to install and manage Joomla websites.

When enabled:
* Joomla is available on the Autoinstaller page.
* Users can install Joomla using Auto Installer.
* Users can manage Joomla websites using Site Manager: clone a site and run/restore backups.
* The *Update* tab shows whether a newer Joomla version is available and links directly into the site's own Joomla Admin to run the update (Joomla has no safe unattended CLI updater).

When disabled:
* Joomla is not available on the Autoinstaller page.
* Joomla websites can not be managed via Openpanel.

## OpenCart

The **`opencart`** module allows users to install and manage OpenCart websites.

When enabled:
* OpenCart is available on the Autoinstaller page.
* Users can install OpenCart using Auto Installer.
* Users can manage OpenCart websites using Site Manager: clone a site and run/restore backups.
* The *Update* tab shows whether a newer OpenCart version is available and links directly into the site's own admin panel to run the update.

When disabled:
* OpenCart is not available on the Autoinstaller page.
* OpenCart websites can not be managed via Openpanel.

## Nextcloud

The **`nextcloud`** module allows users to install and manage Nextcloud websites.

When enabled:
* Nextcloud is available on the Autoinstaller page.
* Users can install Nextcloud using Auto Installer.
* Users can manage Nextcloud websites using Site Manager: clone a site, run/restore backups, and view logs.
* Users can update Nextcloud in place using the *Update* tab (one click).

When disabled:
* Nextcloud is not available on the Autoinstaller page.
* Nextcloud websites can not be managed via Openpanel.

## PrestaShop

The **`prestashop`** module allows users to install and manage PrestaShop websites.

When enabled:
* PrestaShop is available on the Autoinstaller page.
* Users can install PrestaShop using Auto Installer.
* Users can manage PrestaShop websites using Site Manager: clone a site and run/restore backups.
* The *Update* tab shows whether a newer PrestaShop version is available and links directly into the site's own admin panel to run the update.

When disabled:
* PrestaShop is not available on the Autoinstaller page.
* PrestaShop websites can not be managed via Openpanel.

## Matomo

The **`matomo`** module allows users to install and manage Matomo websites.

When enabled:
* Matomo is available on the Autoinstaller page.
* Users can install Matomo using Auto Installer.
* Users can manage Matomo websites using Site Manager: clone a site and run/restore backups.
* Users can update Matomo in place using the *Update* tab (one click).

When disabled:
* Matomo is not available on the Autoinstaller page.
* Matomo websites can not be managed via Openpanel.

## Moodle

The **`moodle`** module allows users to install and manage Moodle websites.

When enabled:
* Moodle is available on the Autoinstaller page.
* Users can install Moodle using Auto Installer.
* Users can manage Moodle websites using Site Manager: clone a site and run/restore backups.
* Users can update Moodle in place using the *Update* tab (one click).

When disabled:
* Moodle is not available on the Autoinstaller page.
* Moodle websites can not be managed via Openpanel.

## OJS

The **`ojs`** module allows users to install and manage Open Journal Systems (OJS) websites.

When enabled:
* OJS is available on the Autoinstaller page, under Education.
* Users can install OJS using Auto Installer, choosing a specific release from the version dropdown.
* Users can manage OJS websites using Site Manager: clone a site, run/restore backups, view logs, purge caches, and log in as the site administrator with one click (auto-login).
* Users can update OJS in place using the *Update* tab (one click).

When disabled:
* OJS is not available on the Autoinstaller page.
* OJS websites can not be managed via Openpanel.

> **NOTE:** OJS requires PHP 8.2+. Its own release tarballs aren't published as GitHub Releases, and a plain GitHub source download would be missing several required submodules, so installs and updates download the official bundled package from PKP's own release server instead.

## MediaWiki

The **`mediawiki`** module allows users to install and manage MediaWiki websites.

When enabled:
* MediaWiki is available on the Autoinstaller page.
* Users can install MediaWiki using Auto Installer, choosing a specific release from the version dropdown.
* Users can manage MediaWiki websites using Site Manager: clone a site and run/restore backups.
* Users can update MediaWiki in place using the *Update* tab (one click).

When disabled:
* MediaWiki is not available on the Autoinstaller page.
* MediaWiki websites can not be managed via Openpanel.

## Flarum

The **`flarum`** module allows users to install and manage Flarum forums.

When enabled:
* Flarum is available on the Autoinstaller page.
* Users can install Flarum using Auto Installer, choosing a specific version from the version dropdown.
* Users can manage Flarum forums using Site Manager: clone a forum, run/restore backups, and view logs.
* Users can update Flarum in place using the *Update* tab (Composer-based, one click).

When disabled:
* Flarum is not available on the Autoinstaller page.
* Flarum forums can not be managed via Openpanel.

## SofaWiki

The **`sofawiki`** module allows users to install and manage SofaWiki wikis.

When enabled:
* SofaWiki is available on the Autoinstaller page.
* Users can install SofaWiki using Auto Installer.
* Users can manage SofaWiki wikis using Site Manager: clone a wiki and run/restore backups.

When disabled:
* SofaWiki is not available on the Autoinstaller page.
* SofaWiki wikis can not be managed via Openpanel.

> **NOTE:** SofaWiki has no database, no tagged releases, and no CLI installer - the *Update* tab is not available for this type; the site owner completes SofaWiki's own setup wizard in the browser after install.

## TinyPhotoGallery

The **`tinyphotogallery`** module allows users to install and manage TinyPhotoGallery photo galleries.

When enabled:
* TinyPhotoGallery is available on the Autoinstaller page.
* Users can install TinyPhotoGallery using Auto Installer.
* Users can remove TinyPhotoGallery installations using Site Manager.

When disabled:
* TinyPhotoGallery is not available on the Autoinstaller page.
* TinyPhotoGallery installations can not be managed via Openpanel.

> **NOTE:** TinyPhotoGallery has no database, no admin account, no tagged releases, and no CLI installer - install is just downloading a single `index.php` file and creating an empty `photos/` folder next to it. Files-only backup/restore is supported (whole-docroot tar/untar); there is no clone support and no *Update* tab.

## TinyFileManager

The **`tinyfilemanager`** module allows users to install and manage TinyFileManager instances.

When enabled:
* TinyFileManager is available on the Autoinstaller page.
* Users can install TinyFileManager using Auto Installer.
* Users can remove TinyFileManager installations using Site Manager.

When disabled:
* TinyFileManager is not available on the Autoinstaller page.
* TinyFileManager installations can not be managed via Openpanel.

> **NOTE:** TinyFileManager has no database, no tagged releases, and no CLI installer - install downloads a single `tinyfilemanager.php` file and writes the admin username/password provided on the install form directly into that file's `$auth_users` array (bcrypt-hashed). Files-only backup/restore is supported; there is no clone support and no *Update* tab.

## DokuWiki

The **`dokuwiki`** module allows users to install and manage DokuWiki wikis.

When enabled:
* DokuWiki is available on the Autoinstaller page.
* Users can install DokuWiki using Auto Installer - the admin account and site configuration are created automatically, no browser setup wizard needed.
* Users can manage DokuWiki wikis using Site Manager: clone a wiki and run/restore backups.
* Users can update DokuWiki in place using the *Update* tab (one click) - `conf/`, `data/` and `lib/plugins/` are always preserved.

When disabled:
* DokuWiki is not available on the Autoinstaller page.
* DokuWiki wikis can not be managed via Openpanel.

## phpBB

The **`phpbb`** module allows users to install and manage phpBB forums.

When enabled:
* phpBB is available on the Autoinstaller page.
* Users can install phpBB using Auto Installer, choosing a specific version from the version dropdown (populated from phpBB's GitHub releases).
* Users can manage phpBB forums using Site Manager: clone a forum and run/restore backups.
* The *Update* tab links directly into the site's own Admin Control Panel to run phpBB's Automatic Update Package (phpBB has no safe unattended CLI updater).

When disabled:
* phpBB is not available on the Autoinstaller page.
* phpBB forums can not be managed via Openpanel.

## php.ini editor
The **`php_ini`** module allows users to edit the PHP.INI files using a text editor.

When enabled:
* Users can access the [**PHP > php.ini Editor** page](/docs/panel/php/php_ini_editor/).

When disabled:
* Users do not have access to the *PHP > php.ini Editor* page.

> **NOTE:** This page is part of the PHP section, so the [`php`](#php) module must be enabled too.


## WordPress

The **`wordpress`** module allows users to install and manage WordPress websites.

When enabled:
* Users can access the [**Websites > WordPress** page](/docs/panel/applications/wordpress/).
* Users can [manage WordPress websites using WP Manager](/docs/panel/applications/wordpress/#site-manager).
* WordPress is available on the Autoinstaller page.
* Users can [install WordPress using Auto Installer](/docs/panel/applications/wordpress/#install-wordpress).
* Users can [scan and import existing installations](/docs/panel/applications/wordpress/#scanning-importing-installations).
* Users can [set themes and plugins to auto-install](/docs/panel/applications/wordpress/#themes-and-plugins-sets).

When disabled:
* Users can not access the *Websites > WordPress* page.
* WordPress is not available in Autoinstaller.
* WordPress websites can not be managed via Openpanel.

Customize options:
* To **auto install themes or plugins on new installations** refer to: [*WordPress Themes and Plugins Sets*](/docs/articles/websites/wordpress-plugins-themes-sets-in-openpanel/)
* To **add a custom Google PageSpeed Insights API Key** refer to: [*How-to Guides > Google PageSpeed Insights API Key*](/docs/articles/websites/google-pagespeed-insights-api-key/)
* To **setup a mu-plugin on all new websites** edit `/etc/openpanel/wordpress/mu-plugin.php` file.
* To **set a custom WP-CLI for all websites** replace the `/etc/openpanel/wordpress/wp-cli.phar` file.
* To **customize .htaccess files used for new websites** edit files in `/etc/openpanel/wordpress/htaccess/` folder.

## Website builder

The **`website_builder`** module allows users to create simple websites using the HTML Drag & Drop Website Builder.

When enabled:
* Users can access the [**Websites > Install app > Website Builder** page](/docs/panel/applications/builder/).
* Users can [manage static websites using Site Manager](/docs/panel/applications/builder/#edit-website).
* Website Builder is available on the Autoinstaller page.
* Users can [create static websites using Auto Installer](/docs/panel/applications/builder/#create-a-website).

When disabled:
* Users can not access the *Websites > Install app > Website Builder* page.
* Website Builder is not available in Autoinstaller.
* Static websites can not be managed via Openpanel.

## Git

The **`git`** module allows users to deploy websites from Git repositories: clone from GitHub, GitLab, Bitbucket or any other Git server, or create a repository on the server and push to it over HTTPS.

When enabled:
* Users can access the [**Websites > Git** page](/docs/panel/applications/git/) to add and deploy repositories.
* The [Git tab](/docs/panel/applications/git/#git-tab-in-the-site-manager) is shown in the Site Manager for each website.
* Repositories are stored outside the websites, so the `.git` folder is never in a public directory.

When disabled:
* Users can not access the *Websites > Git* page and the Git tab is not shown in the Site Manager.

## ClamAV

The **`malware_scan`** module allows users to scan their files for malware with ClamAV.

When enabled:
* Users can access the [**Security > Malware scanner** page](/docs/panel/security/malware-scanner/).
* ClamAV and its signatures are downloaded in the background, so the first scan doesn't have to wait for them.
* ClamAV runs only while files are scanned. A scan starts it, and it stops 10 minutes after the last one to free about 1 GB of memory. While [real-time scanning](/docs/opencli/malware-realtime/) uses ClamAV, it runs all the time.

When disabled:
* Users can not access the *Security > Malware scanner* page.
* Scans don't start ClamAV. If its container was already created, `opencli files-malware_scan` still uses it.

Customize options:
* To **change when ClamAV stops**, or to keep it running all the time, see [`opencli clamav`](/docs/opencli/clamav/#when-it-stops).
* To **customize the cpu/memory limits for the ClamAV service** refer to: [*OpenAdmin > Services > Service limits*](/docs/admin/services/limits/).

## ImunifyAV {#imunifyav}

The **`imunifyav`** module gives users their own ImunifyAV page. It needs ImunifyAV installed from *OpenAdmin > Security > ImunifyAV* or with [`opencli imunify install`](/docs/opencli/imunify/).

When enabled:
* Users can access the **Security > ImunifyAV** page. It opens ImunifyAV's own interface logged in as the user, so they see and scan only their own files, and get whatever the server's ImunifyAV license offers users.
* **Security > ImunifyAV > Summary** lists the infected files and the scans of the account, with a button to scan it. The page falls back to this summary when ImunifyAV's interface for the user panel isn't running.
* The `imunify-gui-panel` service that serves ImunifyAV's interface to OpenPanel is started.

When disabled:
* Users can not access the *Security > ImunifyAV* page.
* The `imunify-gui-panel` service is stopped. ImunifyAV itself keeps running and scanning, and stays available in OpenAdmin.

The server's ImunifyAV license applies to every user, they can't add or manage a license of their own.

## Files {#filemanager}

The **`filemanager`** module allows users to manage files and folders using the File Manager.

When enabled:
* Users can access the [**Files > File manager** page](/docs/panel/files/).
* Users can access the [**Files > Download from URL** page](/docs/panel/files/wget/).
* File Manager links are available on other pages: Domains, WP Manager, etc.

When disabled:
* Users can not access the *Files > File manager* and *Files > Download from URL* pages.
* No links to manage files are shown on other pages.


## Trash

The **`trash`** module allows users to manage their Trash folder.

When enabled:
* Users can access the [**Files > Trash** page](/docs/panel/files/trash/).
* User can delete to trash instead of permanently deleting files.

When disabled:
* Users can not access the *Files > Trash* page.


## Domains

The **`domains`** module allows users to add and manage domains.

When enabled:
* Users can access the [**Domains** page](/docs/panel/domains/).
* Users can manage domains.
* Users can access the 'Domains' sub-pages in the menu.

When disabled:
* Users can not access the *Domains* page.
* Users can not manage domains.

Customize options:
* To **enable HSTS for a domain** refer to:  [*How-to Guides > How to Enable HSTS on a Domain in OpenPanel*](/docs/articles/domains/how-to-enable-hsts-on-a-domain-in-openpanel/)
* To **customize default pages** refer to: [*OpenAdmin > Domains > Domain templates*](/docs/admin/domains/file_templates/)

## SSL

The **`ssl`** module allows users to view SSL configuration for their domains and add custom certificates.

When enabled:
* Users can access the [**Domains > SSL certificates** page](/docs/panel/domains/ssl/) to view SSL status and add custom certificates.

When disabled:
* Users can not access the *Domains > SSL certificates* page.


## Suspend domains

The **`domain_suspend`** module allows users to suspend/unsuspend website access.

When enabled:
* Users can access the [**Suspend a Domain** page](/docs/panel/domains/suspend/).
* Users can access the [**Unsuspend a Domain** page](/docs/panel/domains/unsuspend/).
* *Suspend* and *Unsuspend* bulk actions are available on the *Domains* page.

When disabled:
* Users can not suspend/unsuspend domains.

Customize options:
* To **customize the suspended domain template** use:  [*OpenAdmin > Domains > Domain templates*](/docs/admin/domains/file_templates/#suspended-website)

## Raw access logs

The **`domain_logs`** module allows users to view the raw access log for their domains.

When enabled:
* Users can access the [**Statistics > Access logs** page](/docs/panel/statistics/logs/).

When disabled:
* Users can not access the *Statistics > Access logs* page.



## GoAccess

The **`goaccess`** module runs GoAccess on a schedule to process raw domain logs and produce HTML reports accessible through the OpenPanel UI.

When enabled:
* The `domains-stats` cron job generates the reports every day at 02:30.
* Users can access the [**Statistics > Visitor statistics** page](/docs/panel/statistics/goaccess/).

When disabled:
* Users can not access the *Statistics > Visitor statistics* page.
* The `domains-stats` cron job skips report generation.

Customize options:
* To **disable GoAccess report generation** disable this module.
* To **change how often the reports are generated (default = daily at 02:30)** edit the schedule for the `domains-stats` cron job.
* To **generate the data manually** run `opencli domains-stats`, or `opencli domains-stats USERNAME` for a single user.
* To **force regeneration of the reports** refer to: [*OpenCLI Documentation > Parse domain access logs*](https://dev.openpanel.com/cli/domains.html#Parse-domain-access-logs).


## Error logs

The **`error_logs`** module lets users see PHP, web server, database, application and HTTP 5xx errors for all of their websites on a single page, without opening individual containers.

When enabled:
* Users can access the [**Statistics > Error logs** page](/docs/panel/statistics/error_logs/).
* WordPress sites show their latest errors on the Debugging tab of the site manager.
* Users can turn on the **Daily error report** email on the [Notifications](/docs/panel/account/notifications/#daily-error-report) page, sent by the `opencli user-error_report --all` cron job at 07:30.
* The same data is available from the `/api/error-logs` API endpoint.

When disabled:
* Users can not access the *Statistics > Error logs* page and get no error report emails.

Errors are read live from the user's PHP-FPM, web server, database and application containers (for OpenLiteSpeed and LiteSpeed, from `/usr/local/lsws/logs/error.log` inside the container) and from the Caddy domain access logs (5xx responses only), so nothing extra runs in the background.


## Daily summary

The **`summary`** module saves a summary of each day for every user: what needs their attention first, with a link to the page that fixes it, then the day's traffic, logins and account changes.

When enabled:
* The `opencli user-daily_summary --all` cron job saves the previous day's summary for each user at 06:15, kept for 90 days.
* Users can access the [**Statistics > Daily summary** page](/docs/panel/statistics/daily_summary/).
* Users can turn on the **Daily summary** email on the [Notifications](/docs/panel/account/notifications/#daily-summary) page.

When disabled:
* No summaries are saved, and users can not access the *Statistics > Daily summary* page.

The checks in a summary follow the user's features, for example vulnerable plugins are only checked when the user has WordPress, and backups are left out when you [manage backups](/docs/admin/backups/user/) for the user.


## Docroot

The **`docroot`** module allows users to set a custom docroot (folder) when adding domains, and later change the path.

When enabled:
* Users can access the [**Change docroot** page](/docs/panel/domains/docroot/).
* Users can set a custom docroot when adding a domain.

When disabled:
* Users can not set a custom docroot when adding a domain, and can not later change the docroot.

## Redirects

The **`redirects`** module allows users to create redirects for domains.

When enabled:
* Users can access the [**Domains > Redirects** page](/docs/panel/domains/redirects/).

When disabled:
* Users can not access the *Domains > Redirects* page.



## Capitalize domains

The **`capitalize_domains`** module allows users to set a capitalized version of the domain for display in OpenPanel.

When enabled:
* Users can access the [**Capitalize** domains page](/docs/panel/domains/capitalize/).

When disabled:
* Users can not access the *Capitalize* domains page.


## Edit VirtualHosts

The **`edit_vhost`** module allows users to edit the VirtualHosts files for their domains.

When enabled:
* Users can access the [**Web server config > Domain VHosts** page](/docs/panel/webserver/vhosts/).

When disabled:
* Users can not access the *Web server config > Domain VHosts* page.

Customize options:
* To **customize the vhost files for Apache/Nginx/OpenLiteSpeed** refer to: [*OpenAdmin > Domains > VirtualHost Templates*](/docs/admin/domains/vhost_templates/#apache-virtualhost)


## Webserver

The **`webserver_conf`** module allows users to edit the main configuration files for their webservers.

When enabled:
* Users can access the [**Web server config > Server settings** page](/docs/panel/webserver/webserver_settings/).
* Users can edit the `httpd.conf` file for Apache.
* Users can edit the `nginx.conf` file for Nginx/OpenResty.
* Users can edit the `openlitespeed.conf` file for OpenLiteSpeed.

When disabled:
* Users can not access the *Web server config > Server settings* page.

Customize options:
* To **customize the default `httpd.conf` file for Apache** edit `/etc/openpanel/apache/httpd.conf` file.
* To **customize the default `nginx.conf` file for Nginx** edit `/etc/openpanel/nginx/nginx.conf` file.
* To **customize the default `openlitespeed.conf` file for OpenLiteSpeed** edit `/etc/openpanel/openlitespeed/httpd_config.conf` file.
* To **customize the default `nginx.conf` file for OpenResty** edit `/etc/openpanel/openresty/nginx.conf` file.

## DNS

The **`dns`** module runs a local BIND9 service, creates zone files for domains and allows users to manage DNS records.

When enabled:
* BIND9 service is run on the server.
* Users can access the [**Domains > DNS zone editor** page](/docs/panel/domains/dns/).
* DNS zone files are created for new domains.
* Users can manage DNS records.
* DNS records of domains are checked, for example on the **Email deliverability** page. With the module off, OpenPanel doesn't look them up.
* 'Edit Zone' links are available for domains under the *OpenPanel > Domains* page.
* Administrators can access the [**OpenAdmin > Domains > DNS Cluster** page](/docs/admin/domains/dns-cluster/).
* Administrators can access the [**OpenAdmin > Domains > Zone templates** page](/docs/admin/domains/dns_templates/).
* Administrators can access the [**OpenAdmin > Domains > DNS zone editor** page](/docs/admin/domains/dns/).

When disabled:
* Users can not access the *Domains > DNS zone editor* page.
* Administrators can not access the *DNS Zone Editor*, *Edit Zone Templates*, and *DNS Cluster* pages in OpenAdmin.

Customize options:
* To **configure nameservers** refer to: [*How-to Guides > Configure Nameservers*](/docs/articles/domains/how-to-configure-nameservers-in-openpanel/)
* To **customize DNS zone templates** refer to: [OpenAdmin > Domains > Zone templates](/docs/admin/domains/dns_templates/)
* To **configure a DNS cluster** refer to:  [*How-to Guides > DNS Clustering*](/docs/articles/domains/how-to-setup-dns-cluster-in-openpanel/)


## Dynamic DNS

The **`dynamic_dns`** module allows users to create subdomains that will be updated via webhooks.

When enabled:
* Users can access the [**Domains > Dynamic DNS** page](/docs/panel/domains/dynamic-dns/).

When disabled:
* Users can not access the *Domains > Dynamic DNS* page.


## IP blocker

The **`ip_blocker`** module allows users to block IP addresses from accessing their websites.

When enabled:
* Users can access the [**Security > IP blocker** page](/docs/panel/security/ip-blocker/).

When disabled:
* Users can not access the *Security > IP blocker* page.

## WAF

The **`waf`** module runs a custom Caddy image with CorazaWAF and allows users to manage WAF rules and on/off protection per domain.

When enabled:
* `SecRuleEngine On` is set for new domains.
* Users can access the [**Security > Web firewall** page](/docs/panel/security/waf/).
* [OWASP CRS](https://github.com/coreruleset/coreruleset) is setup on installation.
* Users can edit WAF rules and enable/disable protection per domain.
* ['Firewall' widget is displayed in Site Manager](/docs/panel/applications/wordpress/#firewall).

When disabled:
* `SecRuleEngine Off` is set for new domains.
* `SecRuleEngine On` is replaced with `SecRuleEngine Off` for all existing domains.
* Users can not access the *Security > Web firewall* page.
* 'Firewall' widget is not displayed in Site Manager.

Customize options:
* [**WAF commands**](https://dev.openpanel.com/cli/waf.html#CorazaWAF)

## AI & Bot Control {#bot-control}

The **`bot_control`** module lets users allow, rate-limit or block known AI crawlers (GPTBot, ClaudeBot, PerplexityBot, Bytespider, CCBot and others) per website, without affecting search engines or normal visitors.

When enabled:
* Users with the `bot_control` feature can access the [**AI & bot control** page](/docs/panel/security/bot-control/) and its API.
* Resellers can access the [**Security > AI & bot control** page](/docs/admin/security/bot-control/#resellers) for their users' domains.
* Administrators can set the [rate limit](/docs/admin/security/bot-control/#rate-limit) for AI crawlers, 10 requests per minute by default.

When disabled:
* Every domain is put back on **Allow**.
* Users can not access the *AI & bot control* page.

## PHP

The **`php`** module allows users to manage PHP versions and settings.

When enabled:
* Users can access the [**PHP > Version per domain** page](/docs/panel/php/domains/).
* Users can access the [**PHP > Default version** page](/docs/panel/php/default/).
* Users can set PHP version per domain and the default version for new domains.
* The [PHP Options](#php-options), [PHP Extensions](#php-extensions), [PHP.INI Editor](#phpini-editor) and [phpMyAdmin](#phpmyadmin) modules can be used (each still needs to be enabled on its own).

When disabled:
* Users can not access any of the *PHP* pages, nor phpMyAdmin, even if those modules are enabled.
* Users can not set PHP version per domain or the default version for new domains.

Customize options:
* To **set the default PHP version to be used for new users** refer to: [*OpenAdmin > Settings > User defaults > Default PHP version*](/docs/admin/settings/defaults/)
* To **set default cpu/memory limits for PHP versions and additional PHP options** refer to: [*OpenAdmin > Settings > User defaults > Services*](/docs/admin/settings/defaults/)
* To **install a PHP extension** refer to: [*How-to Guides > How to install a PHP extension in OpenPanel*](/docs/articles/websites/how-to-install-php-extensions-in-openpanel/).
* To **increase PHP INI memory_limit** refer to: [*How-to Guides > How to set or increase PHP INI memory_limit or other values?*](/docs/articles/websites/how-to-set-or-increase-PHP-INI-memory-limit-or-other-values/).
* To **set PHP settings per website** refer to: [*How-to Guides > PHP settings per website (folder)*](/docs/articles/websites/php-user-ini-files/).
* To **edit default .INI files** refer to: **OpenAdmin > Settings > PHP > Default php.ini files** or edit files in `/etc/openpanel/php/ini` folder.

## PHP options

The **`php_options`** module allows users to manage options (limits) for their PHP versions.

When enabled:
* Users can access the [**PHP > Options** page](/docs/panel/php/options/).

When disabled:
* Users can not access the *PHP > Options* page.

Customize options:
* To **customize PHP options available to users** refer to: **OpenAdmin > Settings > PHP > Available options** or edit */etc/openpanel/php/options.txt* file.

## PHP extensions

The **`php_extensions`** module allows users to manage extensions for their PHP versions.

When enabled:
* Users can access the [**PHP > Extensions** page](/docs/panel/php/extensions/).

When disabled:
* Users can not access the *PHP > Extensions* page.

## PHP Snuffleupagus

The **`php_snuffleupagus`** module allows users to turn on [Snuffleupagus](https://snuffleupagus.readthedocs.io) for their PHP versions, a PHP extension that stops dangerous calls like a web shell running `system()` from an upload folder.

It's off by default: the module is not in the enabled modules of existing servers, and on new installs it's only in the `default` feature set. To offer it, enable the module here and add `php_snuffleupagus` to the [feature sets](/docs/admin/plans/feature-manager/) of your plans.

When enabled:
* Users can access the [**PHP > Snuffleupagus** page](/docs/panel/php/snuffleupagus/) and turn it on per PHP version, in *Log only* or *Block* mode.
* Users can see what was caught, allow a single file and add their own rules.
* Site Manager shows a *PHP protection* card, and the daily summary lists blocked and logged calls.

When disabled:
* Users can not access the *PHP > Snuffleupagus* page.
* Accounts that already turned it on keep it on, their PHP containers are not changed.

Customize options:
* To **add or turn off rules for every user** refer to: [*OpenAdmin > Settings > PHP > Snuffleupagus rules*](/docs/admin/settings/php/#snuffleupagus-rules)
* To **turn it on or off for a user from the terminal** refer to: [*OpenCLI > PHP > Snuffleupagus*](/docs/opencli/php/#snuffleupagus)

Snuffleupagus is available for PHP 8.0 and newer with PHP-FPM, not on OpenLiteSpeed or LiteSpeed.

## NodeJS

The **`nodejs`** module allows users to setup and manage containerized NodeJS applications. It is toggled independently from the [Python](#python) module below.

When enabled:
* Users can [manage NodeJS applications using Site Manager](/docs/panel/applications/nodejs/#manage-applications).
* NodeJS is available on the Autoinstaller page.
* Users can [setup NodeJS applications using Auto Installer](/docs/panel/applications/nodejs/#create-an-application).

When disabled:
* NodeJS is not available on the Autoinstaller page.
* NodeJS applications can not be managed via Openpanel.

Customize options:
* To **customize docker service template for new Node.JS applications** edit `/etc/openpanel/docker/compose/nodejs.yml` file.
* To **customize headers for Nginx proxy of new NodeJS applications** edit `/etc/openpanel/nginx/vhosts/1.1/nginx_proxy_headers.txt` file.
* To **add a custom Google PageSpeed Insights API Key** refer to: [*How-to Guides > Google PageSpeed Insights API Key*](/docs/articles/websites/google-pagespeed-insights-api-key/)


## Python

The **`python`** module allows users to setup and manage containerized Python applications. It is toggled independently from the [NodeJS](#nodejs) module above.

When enabled:
* Users can [manage Python applications using Site Manager](/docs/panel/applications/python/#manage-applications).
* Python is available on the Autoinstaller page.
* Users can [setup Python applications using Auto Installer](/docs/panel/applications/python/#create-an-application).

When disabled:
* Python is not available on the Autoinstaller page.
* Python applications can not be managed via Openpanel.

Customize options:
* To **customize docker service template for new Python applications** edit `/etc/openpanel/docker/compose/python.yml` file.
* To **customize headers for Nginx proxy of new Python applications** edit `/etc/openpanel/nginx/vhosts/1.1/nginx_proxy_headers.txt` file.
* To **add a custom Google PageSpeed Insights API Key** refer to: [*How-to Guides > Google PageSpeed Insights API Key*](/docs/articles/websites/google-pagespeed-insights-api-key/)


## Ruby

The **`ruby`** module allows users to setup and manage containerized Ruby applications. It is toggled independently from the [NodeJS](#nodejs) and [Python](#python) modules above.

When enabled:
* Users can [manage Ruby applications using Site Manager](/docs/panel/applications/ruby/#manage-applications).
* Ruby is available on the Autoinstaller page.
* Users can [setup Ruby applications using Auto Installer](/docs/panel/applications/ruby/#create-an-application), choosing a Ruby version from Docker Hub's official `ruby` image tags.

When disabled:
* Ruby is not available on the Autoinstaller page.
* Ruby applications can not be managed via Openpanel.

Customize options:
* To **customize docker service template for new Ruby applications** edit `/etc/openpanel/docker/compose/ruby.yml` file.
* To **customize headers for Nginx proxy of new Ruby applications** edit `/etc/openpanel/nginx/vhosts/1.1/nginx_proxy_headers.txt` file.


## Java

The **`java`** module allows users to setup and manage containerized Java applications. It is toggled independently from the [NodeJS](#nodejs), [Python](#python) and [Ruby](#ruby) modules above.

When enabled:
* Users can [manage Java applications using Site Manager](/docs/panel/applications/java/#manage-applications).
* Java is available on the Autoinstaller page.
* Users can [setup Java applications using Auto Installer](/docs/panel/applications/java/#create-an-application), choosing a JDK version (Docker Hub's official `eclipse-temurin` LTS tags).

When disabled:
* Java is not available on the Autoinstaller page.
* Java applications can not be managed via Openpanel.

Customize options:
* To **customize docker service template for new Java applications** edit `/etc/openpanel/docker/compose/java.yml` file.
* To **customize headers for Nginx proxy of new Java applications** edit `/etc/openpanel/nginx/vhosts/1.1/nginx_proxy_headers.txt` file.

> **NOTE:** Java apps run via Java 11+'s single-file source-code launch (`java Main.java`) by default - no build step needed for a simple app. Projects with a `pom.xml` can enable the "Run Maven install before starting the app" option to run `mvn install` first.


## .NET

The **`dotnet`** module allows users to setup and manage containerized .NET (ASP.NET Core) applications. It is toggled independently from the [NodeJS](#nodejs), [Python](#python), [Ruby](#ruby) and [Java](#java) modules above.

When enabled:
* Users can [manage .NET applications using Site Manager](/docs/panel/applications/dotnet/#manage-applications).
* .NET is available on the Autoinstaller page.
* Users can [setup .NET applications using Auto Installer](/docs/panel/applications/dotnet/#create-an-application), choosing a .NET version (released `mcr.microsoft.com/dotnet/sdk` versions from 8.0 up).

When disabled:
* .NET is not available on the Autoinstaller page.
* .NET applications can not be managed via Openpanel.

Customize options:
* To **customize docker service template for new .NET applications** edit `/etc/openpanel/docker/compose/dotnet.yml` file.
* To **customize headers for Nginx proxy of new .NET applications** edit `/etc/openpanel/nginx/vhosts/1.1/nginx_proxy_headers.txt` file.

> **NOTE:** .NET apps run with ASP.NET Core's built-in Kestrel server on port 8080, behind the domain's web server. The "Run dotnet publish before starting the app" option runs `dotnet publish -c Release -o out` first, so the startup file is then `out/App.dll`. Classic ASP.NET Framework 4.x apps need Windows and IIS and are not supported.


## Resources usage

The **`usage`** module allows users to view resource usage for their services.

When enabled:
* Users can access the [**Statistics > Resource usage** page](/docs/panel/statistics/resource_usage/).

When disabled:
* Users can not access the *Statistics > Resource usage* page.

Customize options:
* To **edit page settings** refer to: [**OpenAdmin > Settings > OpenPanel > History & logs** page](/docs/admin/settings/openpanel/#history).
* To **change how often the stats are collected (default = @hourly)** edit the schedule for `docker-collect_stats --all` cron.
* To **display one combined or separate charts for cpu/ram** edit [`resource_usage_charts_mode` value](https://dev.openpanel.com/cli/config.html#resource-usage-charts-mode).
* To **change the number of items per page** edit [`resource_usage_items_per_page` value](https://dev.openpanel.com/cli/config.html#resource-usage-items-per-page).
* To **set how many hourly records are kept per user** (default 168, one week) edit [`resource_usage_retention` value](https://dev.openpanel.com/cli/config.html#resource-usage-retention).


## API

The **`api`** module allows users to access the OpenPanel API using JWT tokens.

When enabled:
* Users can access the [**Account > API** page](/docs/panel/account/api/) with all endpoints and examples.
* Users can use the [OpenPanel API](/docs/panel/api/) with a JWT Bearer token.

When disabled:
* Users can not access the *Account > API* page.
* API requests are rejected, and so are [MCP](#mcp) requests, which go through the same API.

## MCP

The **`mcp`** module allows users to use the Model Context Protocol (MCP) to perform panel actions.

When enabled:
* Users can access the [**Account > AI Assistant (MCP)** page](/docs/panel/account/mcp/).

When disabled:
* Users can not access the *Account > AI Assistant (MCP)* page.

> **NOTE:** MCP requests run through the OpenPanel API, so the [`api`](#api) module must be enabled too.

## AI assistant

The **`ai_assistant`** module adds an AI chat assistant to OpenPanel that answers questions using the OpenPanel documentation, the user's plan features and the page they are on.

When enabled:
* An [**AI** button](/docs/panel/dashboard/dashboard#ai-assistant) is shown in the top bar next to **Search**, on every page.
* If allowed in settings, the assistant can also look things up or make changes in the user's account, after the user approves each action.

When disabled:
* The AI button is not shown and the assistant can not be used.

Customize options:
* To **set the provider, API key, model, limits and allowed actions** use [*OpenAdmin > Settings > OpenPanel > AI assistant*](/docs/admin/settings/openpanel/#ai-assistant).
