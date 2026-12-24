---
sidebar_position: 3
---

# Feature manager

The Feature Manager allows administrators to enable or disable specific features (pages) within the OpenPanel UI. This is useful for customizing the control panel experience based on user roles, security policies, or hosting plans.

Enabled/disabled features are grouped into **Feature sets** - named collections of toggles that are then assigned to a [hosting plan](/docs/admin/plans/hosting_plans). Each feature set is its own list, so different plans can expose a different set of pages to their users.

## Navigating the feature manager

Go to **Hosting plans > Feature manager**. The index page has two sections:

* **Create** - type a name and click **Create** to create a new, empty feature set.
* **Manage** - pick an existing feature set from the **Manage feature set** dropdown to open and edit it.

![Feature Manager page with the Create and Manage sections](/img/openadmin-screenshots/plans/feature-manager-index.png#gh-light-mode-only)
![Feature Manager page with the Create and Manage sections](/img/openadmin-screenshots/plans/feature-manager-index_dark.png#gh-dark-mode-only)

Selecting or creating a feature set opens its edit page, where every available feature is listed in a table:

| Column     | Description                                                                 |
| ---------- | ----------------------------------------------------------------------------- |
| **Status** | Toggle switch to enable/disable the feature for this feature set.             |
| **Name**   | Feature title and a short description.                                        |
| **Type**   | `Community`, `Enterprise`, or `Beta`. Enterprise features can only be toggled on when an Enterprise license is active - otherwise the toggle is disabled. |
| **Page**   | The OpenPanel page/route the feature controls.                                |
| **Module** | Whether the underlying [module](/docs/admin/settings/modules/) is enabled. If it shows **Disabled**, the feature has no effect for users even when toggled on here - click it to go enable the module. |

When [usage stats](/docs/admin/settings/general/#usage-stats) are on, switching off a feature that was used in the last 7 days shows who used it. Only accounts whose plan has this feature set count.

Use the search box to filter features by name or description, and **Enable all** / **Disable all** to toggle every feature at once. Click **Save** to apply your changes - they take effect for users on plans assigned to this feature set right away. The **default** feature set cannot be deleted, and a feature set that is currently assigned to a hosting plan cannot be deleted either.

![Feature set edit page listing features with a toggle, name, description and type, and the Enable All, Disable All and Save buttons](/img/openadmin-screenshots/plans/feature-manager-edit.png#gh-light-mode-only)
![Feature set edit page listing features with a toggle, name, description and type, and the Enable All, Disable All and Save buttons](/img/openadmin-screenshots/plans/feature-manager-edit_dark.png#gh-dark-mode-only)

---

## Available features

| **Name** | **Page** | **Type** | **Description** |
| --- | --- | --- | --- |
| Email Notifications | `/account/notifications` | Community | Users can configure notification preferences from their account and they will receive emails. |
| Settings (Email & Password Change) | `/account` | Community | Users can change username, password and email address for the account in their user panel. |
| Active Sessions | `/account/sessions` | Community | Users can view all active sessions for their account, in their user panel. |
| Locales (Language Change) | `/account/language` | Community | Users can switch languages in their user panel. |
| Favorites (Bookmarks) | `/account/favorites` | Community | Users can add panel pages to favorites and manage them from their account. |
| Varnish Caching | `/cache/varnish` | Enterprise | Users can use Varnish Caching and enable/disable cache per domain. |
| Docker (Containers) | `/containers` | Enterprise | Users can allocate resources to their containers and start/stop them when needed. |
| Web Terminal | `/containers/terminal` | Enterprise | Users can open an interactive shell inside their containers from the user panel. |
| Change Container Image Tag | `/containers/image/change` | Enterprise | Users can change the image tag used by a container from the user panel. |
| Switch WebServer | `/containers/webserver` | Enterprise | Users can switch the webserver used for their account from the user panel. |
| Switch MySQL Type | `/containers/mysql` | Enterprise | Users can switch between MySQL, MariaDB and Percona for their account from the user panel. |
| FTP accounts | `/ftp` | Enterprise | Users can create and manage FTP accounts. The FTP server must be configured separately. |
| Webmail | `/webmail` | Enterprise | Users can auto-login to webmail (Roundcube or Golub) for email accounts. The webmail service must be configured separately. |
| Email accounts | `/emails` | Enterprise | Users can create and manage email accounts. The mail server must be configured separately. |
| Email Deliverability | `/emails/deliverability` | Enterprise | Users can check SPF, DKIM and DMARC for their domains. |
| Track Delivery | `/emails/track` | Enterprise | Users can see all sent and received emails of their account and why some were not delivered. |
| Email Filters | `/emails/filter` | Enterprise | Users can configure filters and forwarders for their emails. |
| Email Aliases | `/emails/aliases` | Enterprise | Users can manage aliases (forward from a non-existing address). |
| Address Importer | `/emails/import` | Enterprise | Users can import email addresses from a CSV file. |
| Email Migration | `/emails/migrate` | Enterprise | Users can copy emails from another IMAP server into their email accounts. |
| Address Exporter | `/emails/export` | Enterprise | Users can export email addresses into a CSV file. |
| Default Address | `/emails/default` | Enterprise | Users can create default (catch-all) email addresses. |
| MySQL | `/mysql` | Community | Users can manage MySQL databases and users. |
| Remote MySQL | `/mysql/remote-mysql` | Community | Users can enable/disable remote access to MySQL databases. |
| Import MySQL Databases | `/mysql/import` | Community | Users can import .sql files into MySQL databases from their user panel. |
| MySQL Configuration | `/mysql/configuration` | Community | Users can edit MySQL configuration from their user panel. |
| MySQL Process List | `/mysql/processlist` | Community | Users can view the MySQL processlist from the user panel. |
| MySQL Root Password | `/mysql/root-password` | Community | Users can change the password for their MySQL root user from the user panel. |
| MongoDB | `/mongodb` | Enterprise | Users can manage MongoDB databases. |
| Import MongoDB Databases | `/mongodb/import` | Enterprise | Users can import files into MongoDB databases from their user panel. |
| PostgreSQL | `/postgresql` | Enterprise | Users can manage PostgreSQL databases and users. |
| Remote PostgreSQL | `/postgresql/remote-postgresql` | Enterprise | Users can enable/disable remote access to PostgreSQL databases. |
| Import PostgreSQL Databases | `/postgresql/import` | Enterprise | Users can import .sql files into PostgreSQL databases from their user panel. |
| PostgreSQL Configuration | `/postgresql/configuration` | Enterprise | Users can edit PostgreSQL configuration from their user panel. |
| PHP | `/php` | Community | Users can change the PHP version for domains, set limits, and set the default version for new domains. |
| PHP Options | `/php/options` | Community | Users can edit configured `php.ini` directives using the Options page. |
| PHP.INI Editor | `/php/php_ini_editor` | Community | Users can directly edit the `php.ini` file for any PHP version. |
| PHP Extensions | `/php/extensions` | Enterprise | Users can manage extensions for their PHP versions. |
| phpMyAdmin | `/mysql/phpmyadmin` | Community | Users can manage phpMyAdmin and use it to connect to their MySQL databases. |
| Cronjobs | `/cronjobs` | Community | Users can configure cronjobs. |
| Backups | `/backups` | Enterprise | Users can configure backups. |
| Backup Wizard | `/backup-wizard` | Community | Users can generate and download a full account backup. |
| WordPress | `/wordpress` | Community | WordPress can be installed via the AutoInstaller and users can manage sites with the WP Manager. |
| Drupal | `/drupal/install` | Community | Drupal can be installed using the Autoinstaller and users can use the Site Manager to manage websites. |
| Flarum | `/flarum/install` | Enterprise | Flarum can be installed using the Autoinstaller and users can use the Site Manager to manage websites. |
| SofaWiki | `/sofawiki/install` | Community | SofaWiki can be installed using the Autoinstaller and users can use the Site Manager to manage websites. |
| TinyPhotoGallery | `/tinyphotogallery/install` | Community | TinyPhotoGallery can be installed using the Autoinstaller and users can use the Site Manager to manage websites. |
| TinyFileManager | `/tinyfilemanager/install` | Community | TinyFileManager can be installed using the Autoinstaller and users can use the Site Manager to manage websites. |
| OJS | `/ojs/install` | Community | Open Journal Systems can be installed using the Autoinstaller and users can use the Site Manager to manage websites. |
| MediaWiki | `/mediawiki/install` | Community | MediaWiki can be installed using the Autoinstaller and users can use the Site Manager to manage websites. |
| DokuWiki | `/dokuwiki/install` | Community | DokuWiki can be installed using the Autoinstaller and users can use the Site Manager to manage websites. |
| phpBB | `/phpbb/install` | Community | phpBB can be installed using the Autoinstaller and users can use the Site Manager to manage websites. |
| OpenCart | `/opencart/install` | Community | OpenCart can be installed using the Autoinstaller and users can use the Site Manager to manage websites. |
| PrestaShop | `/prestashop/install` | Community | PrestaShop can be installed using the Autoinstaller and users can use the Site Manager to manage websites. |
| NextCloud | `/nextcloud/install` | Community | NextCloud can be installed using the Autoinstaller and users can use the Site Manager to manage websites. |
| Matomo | `/matomo/install` | Community | Matomo can be installed using the Autoinstaller and users can use the Site Manager to manage websites. |
| Moodle | `/moodle/install` | Community | Moodle can be installed using the Autoinstaller and users can use the Site Manager to manage websites. |
| Joomla | `/joomla/install` | Community | Joomla Content Management System (CMS) can be installed using the Autoinstaller and managed via Site Manager. |
| Website Builder | `/website-builder` | Community | Users can create HTML websites using the GrapesJS drag-and-drop editor. |
| Python Applications | `/python` | Enterprise | Containerized Python applications can be set up from the AutoInstaller. |
| NodeJS Applications | `/nodejs` | Enterprise | Containerized NodeJS applications can be set up from the AutoInstaller. |
| Ruby Applications | `/ruby` | Enterprise | Containerized Ruby applications can be setup from the Autoinstaller. |
| Java Applications | `/java` | Enterprise | Containerized Java applications can be setup from the Autoinstaller. |
| .NET Applications | `/dotnet` | Enterprise | Containerized .NET (ASP.NET Core) applications can be setup from the Autoinstaller. |
| AutoInstaller | `/auto-installer` | Community | Users can use the Auto-Installer page to manage websites and install applications. |
| Disk Usage Explorer | `/disk-usage` | Enterprise | Users can access the Disk Usage page to browse current disk usage per directory. |
| Inodes Explorer | `/inodes-explorer` | Enterprise | Users can access the Inodes Usage page to browse current inode usage per directory. |
| Resources Usage | `/server/usage` | Community | Docker stats are collected for containers and users can browse the data on the Resource Usage page. |
| Server Info | `/server/info` | Community | Users can view their hosting plan limits and server information on the Server Information page. |
| Webserver Configuration | `/server/webserver_conf` | Community | Users can edit the Nginx/Apache configuration for their webserver containers. |
| Coraza WAF | `/waf` | Enterprise | Coraza WAF is automatically enabled for new domains, and users can enable/disable protection per domain. |
| File Manager | `/files` | Community | Users have access to the File Manager to manage website files (`/var/www/html/`). Disable this feature for 'Email-only' or 'DNS-only' plans. |
| Trash | `/files.trash` | Enterprise | Users can view and manage the Trash folder. |
| ImunifyAV | `/imunifyav` | Community | Users get ImunifyAV's own interface for their account and a summary of infected files and scans. Needs ImunifyAV installed from **Security > ImunifyAV**. |
| ClamAV (Malware Scanner) | `/malware-scanner` | Enterprise | The ClamAV service is started and users can run scans against their files. |
| Fix Permissions | `/fix-permissions` | Community | Users have access to the Fix Permissions tool to change owner and permissions for website files. |
| Git | `/git` | Enterprise | Users can deploy websites from Git repositories: clone from GitHub, GitLab or Bitbucket, or push to repositories hosted on the server over HTTPS. |
| AI Assistant | `` | Enterprise | Users get an AI chat assistant in the top bar that answers questions using the OpenPanel documentation and, if allowed on Settings > OpenPanel, looks things up or makes changes in their account after they approve them. |
| DNS | `/domains/edit-dns-zone` | Community | BIND9 runs locally and a DNS zone is created for new domains. Users manage records via the Zone Editor. |
| Dynamic DNS | `/domains/dynamic-dns` | Enterprise | Users can create subdomains that are updated via webhooks. |
| Domain Redirects | `/domains/redirect` | Enterprise | Users can create and manage redirects for their domains. |
| Edit VirtualHosts | `/domains/vhosts` | Enterprise | Users can edit Virtual Host files for their domains. |
| Domains | `/domains` | Community | Users can add and manage domains. Disable this feature for 'Email-only' or 'DB-only' plans. |
| Suspend domains | `/domains/suspend` | Enterprise | Users can suspend a domain to temporarily disable website access. |
| SSL | `/domains/ssl` | Community | Users can view SSL configuration for domains and add custom certificates. |
| Docroot | `/domains/docroot` | Community | Users can set and change the document root (folder) for their domains. |
| Capitalize Domains | `/domains/capitalize` | Enterprise | Users can capitalize letters in their domain names. |
| Domain Logs | `/domains/log` | Community | Users can view raw webserver access logs for their domains. |
| GoAccess | `/domains/stats` | Community | GoAccess runs on a schedule to generate HTML reports from domain logs, viewable from the Domain Logs page. |
| Error Logs | `/error-logs` | Community | Users can view PHP, webserver, database and HTTP 5xx errors for their websites from a single Error Logs page. |
| Daily Summary | `/summary` | Community | A summary of each day is saved for users: what needs their attention with links to fix it, website traffic, logins and account changes. Users can also get it by email. |
| Process Manager | `/process-manager` | Community | Users can view/kill processes from the Process Manager page. |
| Redis | `/cache/redis` | Community | Users can configure Redis from their user panel. |
| Valkey | `/cache/valkey` | Community | Users can configure Valkey from their user panel. |
| Memcached | `/cache/memcached` | Community | Users can configure Memcached from their user panel. |
| Services | `/services` | Community | Users can start/stop and view logs for any service. |
| Elasticsearch | `/cache/elasticsearch` | Community | Users can configure Elasticsearch from their user panel. |
| Opensearch | `/cache/opensearch` | Community | Users can configure Opensearch from their user panel. |
| Temporary Links | `/sites` | Enterprise | Users can test websites using temporary OpenPanel subdomains. Links expire after 15 minutes. |
| Login History | `/account/login-history` | Community | Users can view recent logins to their account, the number kept is set by the admin. |
| 2FA | `/account/2fa` | Community | Users can enable Two-Factor Authentication (2FA) for their account. |
| Passkeys | `/account/passkeys` | Enterprise | Users can configure Passkeys for their account. |
| Activity Log | `/account/activity` | Community | Users can browse all recorded actions for their account. |
| AI & Bot Control | `/server/bot-control` | Enterprise | Users can allow, rate-limit or block AI crawlers per website and see the top bots, networks and URLs hitting it. |
| IP Blocker | `/security/ip-blocker` | Enterprise | Users can block IP addresses from accessing their websites. |
| API | `/api/login` | Enterprise | Users can use JWT tokens to perform panel actions via the API. |
| MCP | `/account/mcp` | Enterprise | Users can use the MCP server to perform panel actions. |

:::info
Enterprise-type features can only be enabled while the server has an active Enterprise license - on Community licenses their toggle is disabled (grayed out) in the Feature Manager.
:::

## Use cases

**Feature sets** are used to control which UI features users can access based on their assigned hosting package. This allows for clear separation between user types and service levels.

### Example 1: Database-only plans

Create a feature set named **"MySQL Only"** and enable only MySQL-related features within it.
Assign this feature set to all database-focused hosting packages. For instance:

* One package allows up to **10 databases**.
* Another package allows **unlimited databases** (`0` for no limit).

Despite the difference in limits, all users under these plans will see **only MySQL-related pages** in the UI.

### Example 2: beginner vs. advanced users

Create two separate feature sets:

* **Advanced Users Set**:
  Enable features like **Docker** and **php.ini editor** to give experienced users full control, such as setting custom resource limits, restarting services, etc.

* **Beginner Users Set**:
  Do **not** enable advanced features. Instead, allow access to a **PHP selector** with limited options. This keeps the UI simple and safe for users with minimal technical experience.

### Example 3: WordPress hosting

Create a feature set named **"WordPress"** for managed WordPress plans. Turn on what a WordPress site needs and leave the rest off:

* **Domains**, **SSL**, **DNS** and **Domain Redirects**
* **WordPress**, **AutoInstaller**, **File Manager** and **Backup Wizard**
* **MySQL** and **phpMyAdmin**
* **PHP** and **PHP Options**, without **PHP.INI Editor** and **PHP Extensions**
* **Redis** for object caching, and **Varnish Caching** if you offer it
* **Coraza WAF**, **AI & Bot Control** and **ClamAV (Malware Scanner)** or **ImunifyAV**

Users see WP Manager, their domains and the few tools a site owner needs, and none of the Docker, application or database pages.

### Example 4: Email-only plans

For customers who host only their mail with you, create an **"Email only"** feature set with **Domains**, **DNS**, **Email accounts**, **Webmail**, **Email Aliases**, **Email Filters**, **Email Deliverability**, **Default Address**, **Address Importer**, **Address Exporter** and **Email Migration**.

Leave out the website features (WordPress, AutoInstaller, PHP, MySQL, File Manager). Users can add their domain, set up mailboxes, move their old mail over with Email Migration and check SPF, DKIM and DMARC, without pages for websites they don't have.

### Example 5: Developer plans

Create a **"Developer"** feature set for users who deploy their own code:

* **Git**, **Python Applications**, **NodeJS Applications**, **Ruby Applications**, **Java Applications** and **.NET Applications**
* **Docker (Containers)**, **Web Terminal** and **Change Container Image Tag**
* **PostgreSQL**, **MongoDB** and **Remote MySQL** next to **MySQL**
* **Redis**, **Valkey**, **Elasticsearch** and **Opensearch**
* **API** and **MCP**, so they can script their account or connect an AI agent to it

Combine it with a hosting plan that has more CPU, memory and disk, since these users run long-lived processes.

### Example 6: Keep risky tools for trusted users

Some features let users change how their services run, and a mistake can take their sites down: **Edit VirtualHosts**, **Webserver Configuration**, **PHP.INI Editor**, **MySQL Configuration**, **PostgreSQL Configuration**, **Switch WebServer**, **Switch MySQL Type** and **Web Terminal**.

Leave them out of the feature sets you give to new or untrusted customers, and keep them in a separate set for users you trust. If a user needs one of them later, move their hosting plan to the other feature set instead of editing the set everyone else uses.

### Example 7: Upsell with an upgrade plan

Give your cheapest plan a small feature set, for example without **Backups**, **Git**, **Coraza WAF** and **Email accounts**, and a bigger plan a feature set that has them. Then set the bigger plan as the [upgrade plan](/docs/panel/dashboard/upgrade/).

Features that the user's plan doesn't have but the upgrade plan does are no longer hidden: they're shown greyed out with a lock icon in the menu and on the dashboard, and clicking one opens the **Upgrade now** page that compares the two plans. Upgrade plans are only available on the Enterprise edition.

### Example 8: Try a new feature on one plan first

To try a new feature before all your users get it, create a new feature set with the same features as the one your plan uses, turn the new feature on in it, and assign it to a test plan or a few users. When it works well for them, turn it on in your other feature sets too.

## Feature not showing?

Features are accessible to users [only if the corresponding **Module** is active](/docs/admin/settings/modules/). Modules control which OpenPanel features are available, while **Feature sets** determine access based on the user's hosting package.

For example, adding the "Docker" feature to a feature set does **not** grant access to the Docker (Containers) page in the UI unless the **Docker module** is also activated under **Settings > Modules**. The **Module** column on the feature set's edit page shows the current status of each feature's module, and links straight to the Modules page when it's disabled.

Also double check that the feature's **Type** isn't `Enterprise` while running on a Community license - Enterprise features cannot be toggled on without an active Enterprise license.

## Disabled apps still show on the Auto Installer

Features that are not available to a user are hidden from their menu and pages. The exception is the [Auto Installer](/docs/panel/applications/autoinstaller/) page: it always lists every application, and the ones the user can't install are shown greyed out.

An application is greyed out when its module is disabled **or** when it's not in the feature set of the user's plan. Enabling the module is not enough - the feature also has to be turned on in the feature set assigned to the user's hosting plan. Hovering over a greyed-out card shows the user *"This app is disabled on your plan. Contact your administrator to enable it."*, or a link to upgrade if an [upgrade plan](/docs/panel/dashboard/upgrade/) that includes the application is set.

Greyed-out applications can't be hidden from the Auto Installer page, neither by disabling the module nor by removing the feature from the feature set.
