---
sidebar_position: 6
---

# PHP settings

Manage the default PHP version and configuration files for new user accounts.

### Default version

The default PHP version used for new user accounts is not set on this page, it is configurable from the [Edit User Defaults](/docs/admin/settings/defaults/) page.

![Default version section linking to the User Defaults page](/img/openadmin-screenshots/settings/php-default.png#gh-light-mode-only)
![Default version section linking to the User Defaults page](/img/openadmin-screenshots/settings/php-default_dark.png#gh-dark-mode-only)

### Available options

These options determine which PHP settings users can modify from their **OpenPanel > PHP > Options** page.

![Available Options section with the PHP options users can edit](/img/openadmin-screenshots/settings/php-options.png#gh-light-mode-only)
![Available Options section with the PHP options users can edit](/img/openadmin-screenshots/settings/php-options_dark.png#gh-dark-mode-only)

The default editable options include:

```
allow_url_fopen
date.timezone
disable_functions
display_errors
error_reporting
file_uploads
log_errors
max_execution_time
max_input_time
max_input_vars
memory_limit
open_basedir
output_buffering
post_max_size
short_open_tag
upload_max_filesize
zlib.output_compression
```

### Default php.ini files

Here you can edit the PHP.INI configuration files that will be applied to new user accounts.

If a PHP version that is released and still supported has no PHP.INI file on the server, a recommendation lists it with a link to install it with [`opencli update --php`](/docs/opencli/update/#php). The supported versions come from the same list the [Edit User Defaults](/docs/admin/settings/defaults/) page uses. Unreleased and end-of-life versions aren't recommended. If you [removed PHP versions](/docs/articles/user-experience/how-to-remove-old-php-versions/) on purpose, ignore the recommendation for them and don't run `opencli update --php`, because it adds them back.

![Default PHP.INI Files section with a php.ini per PHP version and Restore Default and Save buttons](/img/openadmin-screenshots/settings/php-ini.png#gh-light-mode-only)
![Default PHP.INI Files section with a php.ini per PHP version and Restore Default and Save buttons](/img/openadmin-screenshots/settings/php-ini_dark.png#gh-dark-mode-only)

Select a PHP version to open its php.ini file for editing. After making changes, click **Save** to apply them.

![Default PHP.INI Files section with the PHP 8.5 INI file expanded in an editable text area](/img/openadmin-screenshots/settings/php-ini-open.png#gh-light-mode-only)
![Default PHP.INI Files section with the PHP 8.5 INI file expanded in an editable text area](/img/openadmin-screenshots/settings/php-ini-open_dark.png#gh-dark-mode-only)

To revert to the original PHP.INI settings, click **Restore default**, then click **Save**.

### Snuffleupagus rules

Users turn on [Snuffleupagus](/docs/panel/php/snuffleupagus/) for their PHP versions when the [PHP Snuffleupagus module](/docs/admin/settings/modules/#php-snuffleupagus) is enabled. This section shows the rules it uses and lets you add rules for the whole server.

**Server rules** are your own rules, in the [Snuffleupagus syntax](https://snuffleupagus.readthedocs.io/config.html). Click **Check and save**: the rules are checked by every PHP version the server has an image for, loaded the way php-fpm loads them, and a mistake or a rule that crashes PHP is shown instead of being saved. After saving, PHP is reloaded for every account that uses Snuffleupagus in Block mode. To remove all of them, empty the field and save.

Your rules load before the users' rules and before the OpenPanel rules, and the first rule that matches a call wins:

```
# add a rule for every user, users see the alias on their page
sp.disable_function.function("phpinfo").drop().alias("phpinfo() is disabled on this server");

# turn off one OpenPanel rule for every user, here file:// in curl_init
sp.disable_function.function("curl_init").allow();
```

- Name functions with `.function("name")`, not `.function_r("regex")`: a regular expression on the function name makes Snuffleupagus check every PHP function call, which made WordPress about twice as slow in our tests. Rules on class methods, on functions of the sites' own code, or on functions a PHP version doesn't have do the same. Such rules are saved, and a warning names them.
- A `.drop()` here can't be allowed away by users. Users see your rules on their page with the *From your hosting provider* tag.
- Server rules apply only to accounts in **Block** mode. Log only must not block anything, so it doesn't load them.
- They're saved in `/etc/openpanel/php/snuffleupagus/rules.d/50-server.rules`. Any other `*.rules` file in that folder is loaded too, and `opencli update` keeps them.

**OpenPanel rules** shows `/etc/openpanel/php/snuffleupagus/enforce.rules`, read only. `opencli update` replaces that file, so edits to it would be lost, add an `.allow()` in Server rules instead.

From the terminal, check the rules with `opencli php-snuffleupagus --check` and apply them with `opencli php-snuffleupagus --reload`, see [OpenCLI > PHP > Snuffleupagus](/docs/opencli/php/#snuffleupagus).
