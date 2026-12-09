---
sidebar_position: 7
---

# Activity Log

The Activity Log page provides a log record of all your actions performed on the OpenPanel, along with the timestamp and IP address from which the action was executed. The primary objective of this page is to offer insights into who carried out specific actions, such as deleting a file, adding domains, resetting WordPress admin passwords, and more.

![Activity Log with type filter buttons, quick date ranges and a table of actions, each with a colored icon for its type](/img/openpanel-screenshots/account/activity-list.png#gh-light-mode-only)
![Activity Log with type filter buttons, quick date ranges and a table of actions, each with a colored icon for its type](/img/openpanel-screenshots/account/activity-list_dark.png#gh-dark-mode-only)

## Action types

Every action in the log has a colored icon that shows what kind of action it was, so destructive changes stand out when you scan the list:

| Icon | Type | Examples |
|------|------|----------|
| Red trash can | **Destructive** | deleted a domain, removed an email alias, uninstalled WordPress, reset a DNS zone, emptied Trash |
| Green plus | **Created** | added a domain, created a database, installed an application, generated a backup |
| Amber pencil | **Changed** | edited a file, changed the PHP version, enabled Varnish, restored from a backup |
| Violet shield | **Security** | logged in, changed a password, enabled 2FA, updated WAF rules, malware scan results |
| Blue terminal | **Command** | commands run in the web terminal, `wp-cli` and `composer` commands, terminated processes |
| Gray info | **Info** | opened phpMyAdmin, exported a DNS zone, downloaded a backup |

To show only one type, click its button above the table. Each button shows how many actions of that type match the current date range and search. Click **All** to show every type again.

![Activity Log filtered to Destructive actions, showing only deletions, removals and resets with a red trash icon](/img/openpanel-screenshots/account/activity-type-filter.png#gh-light-mode-only)
![Activity Log filtered to Destructive actions, showing only deletions, removals and resets with a red trash icon](/img/openpanel-screenshots/account/activity-type-filter_dark.png#gh-dark-mode-only)

## Date range

Use the quick range buttons (**Today**, **7D**, **30D**, **3M**, **6M**) to show only recent actions, or click **Date** to pick a range yourself.

![Date range picker open with presets on the left, a two month calendar with the selected range highlighted, and Cancel and Apply buttons](/img/openpanel-screenshots/account/activity-date-range.png#gh-light-mode-only)
![Date range picker open with presets on the left, a two month calendar with the selected range highlighted, and Cancel and Apply buttons](/img/openpanel-screenshots/account/activity-date-range_dark.png#gh-dark-mode-only)

In the picker, choose a preset on the left (including **Year to date**), or click a start day and an end day in the calendar, then click **Apply**. Both days are included in the range. To remove the range, click the **×** next to the selected dates, or **Clear filters** to reset the type, date and search at once.

## Search and pages

You can search for actions by IP, username, date, or specific action. Searching for a term automatically shows every matching entry in the log, not just the current page. Search works together with the type and date filters.

By default only 100 actions will be shown per page, you can navigate pages using the pagination links. The selected type and date range are kept when you move between pages.

## Sharing a filtered view

The type, date range, search term and page are all saved in the page address, for example:

```
/account/activity?type=danger&from=2026-09-01&to=2026-09-23
```

Bookmark the address or send it to someone with access to the account, and the page opens with the same filters applied.

## Recorded actions:

The OpenPanel interface records the following account activities:

* Added item to favorites
* Removed item from favorites
* Password changed
* Email address changed
* Username changed
* Forgot password requested (via email)
* Password reset (via email)
* Logged in with password
* Logged in with a passkey
* Logged in using 2FA code
* Logged in via user API
* Logged in via admin API
* Logged out
* Registered or removed a passkey
* Created or revoked an MCP token
* Used an MCP token to make a request
* Changed notification preferences
* Turned daily summary emails on or off
* Terminated active session
* Enabled or disabled Two-Factor Authentication (2FA)
* Changed locale (language)
* Changed theme
* Ran or looked up something using the AI Assistant
* Allowed the AI Assistant to always run an action, or removed that permission
* Declined an AI Assistant action
* Enabled, disabled, or restarted **ElasticSearch**
* Enabled, disabled, or restarted **Memcached**
* Enabled, disabled, or restarted **OpenSearch**
* Enabled, disabled, or restarted **Redis**
* Enabled, disabled, or restarted **Valkey**
* Enabled, disabled, or restarted **Varnish**
* Enabled or disabled **Varnish caching** for a domain
* Added new DNS record for a domain
* Updated DNS record for a domain
* Deleted DNS record for a domain
* Edited DNS zone for a domain
* Reset DNS zone for a domain
* Exported DNS zone for a domain
* Ran bulk action on DNS records
* Created/edited/deleted dynamic DNS record
* Regenerated update token for dynamic DNS record
* Added, edited, or deleted a custom Docker service
* Switched MySQL type
* Switched webserver type
* Changed image tag for Docker service
* Changed CPU, Memory, or PIDs limit for Docker service
* Pointed a domain to a Docker service
* Started, stopped, or restarted Docker service
* Ran bulk action on Docker services
* Force-pulled image for Docker service
* Opened interactive terminal for a Docker service
* Executed command in a Docker service's terminal (password prompts and other input the shell doesn't echo back are not recorded)
* Enabled, disabled, or restarted a service
* Ran bulk action on services
* Terminated process using Process Manager
* Edited or restored default webserver configuration
* Changed LiteSpeed license
* Added domain
* Deleted domain
* Suspended or unsuspended domain
* Changed domain docroot
* Capitalized a domain
* Edited VirtualHosts file for a domain
* Purged cache for a domain
* Enabled or disabled Cloudflare-only access for a domain
* Changed the AI & bot control policy for a domain
* Created or deleted redirect link for a domain
* Enabled AutoSSL, generated SSL, or configured custom SSL for a domain
* Enabled or disabled WAF for a domain
* Enabled or disabled WAF for new domains
* Enabled or disabled WAF for all domains and new domains
* Changed WAF level and profiles for a domain
* Enabled or disabled a WAF rule for a domain
* Cleared WAF logs for a domain
* Updated WAF rules for a domain
* Blocked IP addresses or removed all blocked IPs using IP Blocker
* Added email address
* Modified email address (password, quota, suspend/unsuspend inbound or outbound traffic)
* Deleted email address
* Downloaded email configuration for Outlook/Thunderbird
* Created or deleted an email alias
* Set or removed default (catch-all) email address for a domain
* Imported email accounts
* Exported mailbox list
* Accessed webmail for an email
* Edited sieve filter for an email
* Started or cancelled an email migration
* Created file or folder
* Uploaded files
* Downloaded files from URL
* Downloaded file via File Manager API
* Created archive
* Extracted archive
* Renamed file or folder
* Deleted files to Trash
* Restored files from Trash
* Emptied Trash
* Permanently deleted files
* Deleted symlinks
* Changed file/folder permissions
* Copied or moved files/folders
* Edited file using File Editor
* Fixed file permissions
* Created or deleted FTP account
* Changed FTP account password
* Changed FTP account path
* Changed FTP account quota
* Downloaded FTP configuration (FileZilla/Cyberduck)
* Initiated malware scan for folder
* Malware Scanner quarantined a file
* Marked a quarantined file as safe and restored it
* Restored a file from quarantine
* Deleted a file from quarantine
* Started an ImunifyAV scan
* Created MySQL database
* Created MySQL database user
* Created MySQL database and user using Database Wizard
* Assigned or revoked privileges for a user on a MySQL database
* Changed MySQL root user password
* Deleted MySQL database or user
* Changed password for MySQL database user
* Imported into a MySQL database
* Exported a MySQL database
* Optimized or repaired a MySQL database
* Edited MySQL configuration
* MySQL configuration automatically rolled back after a failed start
* Killed a MySQL query
* Enabled or disabled remote MySQL access
* Granted, changed, or removed remote MySQL access for a user
* Created PostgreSQL database
* Created PostgreSQL database user
* Created PostgreSQL database and user using Database Wizard
* Assigned or revoked all privileges for a user on a PostgreSQL database
* Deleted PostgreSQL database or user
* Changed password for PostgreSQL database user
* Imported into a PostgreSQL database
* Exported a PostgreSQL database
* Edited PostgreSQL configuration
* Enabled or disabled remote PostgreSQL access
* Killed a PostgreSQL query
* Created or deleted MongoDB database
* Created or deleted MongoDB database user
* Created MongoDB database and user using Database Wizard
* Granted or revoked a role for a user on a MongoDB database
* Changed password for MongoDB database user
* Imported into a MongoDB database
* Exported a MongoDB database
* Killed a MongoDB operation
* Opened **phpMyAdmin**
* Changed default PHP version for new domains
* Changed PHP version for a domain
* Edited PHP configuration via PHP Selector
* Edited PHP.INI file
* Enabled, disabled, or installed PHP extensions
* Created new Python / Node.js / PHP / .NET / Java / Ruby application
* Deployed an application from a Git repository
* Started, stopped, or restarted application
* Edited application or its environment variables
* Deleted application
* Created or restored application backup
* Cloned application
* Executed `composer install` or `composer update` command
* Added or removed a Git repository
* Pulled or deployed a Git repository
* Changed Git repository settings or reset its push password
* Connected or disconnected a GitHub account
* Installed, cloned, detached, or uninstalled WordPress
* Restored WordPress files or database from a backup
* Generated full/files/databases WordPress backup
* Downloaded or deleted a WordPress backup
* Initiated scan for WordPress installations
* Reloaded WordPress data from filesystem
* Generated auto-login link for wp-admin
* Enabled or disabled WordPress maintenance mode
* Saved the WordPress maintenance page
* Enabled or disabled WordPress hardening rules
* Flushed WP cache
* Changed WordPress caching (Varnish page cache, Redis object cache, OPcache, cache lifetime) or purged caches
* Executed `wp-cli` commands
* Started WordPress core update
* Updated WordPress core, plugins or themes from WP Manager
* Reinstalled WordPress plugins
* Updated WordPress debug options
* Cleared the WordPress debug log
* Updated WordPress site information
* Edited WordPress auto-update preferences
* Enabled or disabled auto-updates for WordPress plugins or themes
* Changed backups before automatic updates or started an automatic update run
* WordPress automatic update ran
* Optimized or repaired WordPress database tables
* Cleaned up the WordPress database
* Ran search and replace on a WordPress database
* Changed wp-config.php settings or permissions
* Initiated WP vulnerabilities scan
* Installed, updated, cloned, or uninstalled Joomla, Drupal, Moodle, Nextcloud, OpenCart, PrestaShop, Matomo, MediaWiki, Flarum, phpBB, OJS, DokuWiki, SofaWiki, TinyFileManager, or TinyPhotoGallery
* Generated or restored full/files/database backup for these applications
* Enabled or disabled maintenance mode for these applications
* Cleared cache for these applications
* Enabled or disabled the Flarum scheduler
* Generated auto-login link for these applications
* Initiated PageSpeed data refresh
* Initiated scan for existing installations
* Added a website found by a scan
* Detached a website
* Ran bulk action on websites
* Installed, detached, or uninstalled Website Builder
* Saved Website Builder content
* Created or edited cron job
* Deleted cron job
* Edited cron file
* Manually ran cron job
* Enabled or disabled cron job
* Changed cron time zone
* Started a backup
* Downloaded a backup or selected files from it
* Changed backup config
* Switched backup destination
* Restored full backup, database, files, or selected items from a backup
