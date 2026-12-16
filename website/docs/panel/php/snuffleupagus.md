---
sidebar_position: 6
---

# Snuffleupagus

The PHP Snuffleupagus page lets you turn on [Snuffleupagus](https://snuffleupagus.readthedocs.io) for each PHP version on your account. Snuffleupagus is a PHP extension that stops dangerous calls inside PHP itself. A web shell uploaded through a hole in a plugin can't run `system()` from the uploads folder, even before a malware scan finds the file.

It's off by default. You turn it on per PHP version and choose one of two modes:

| Mode | What happens to a dangerous call |
|---|---|
| **Log only** | The call still runs, and it's listed on the page. Start with this to check that nothing on your sites needs it. |
| **Block** | The call is stopped, the request ends with an error (HTTP 500), and it's listed on the page. |

:::info
Snuffleupagus is available for PHP 8.0 and newer with PHP-FPM (Nginx, Apache, OpenResty and Caddy). It's not available on OpenLiteSpeed or LiteSpeed accounts. Your hosting provider has to enable the [PHP Snuffleupagus module](/docs/admin/settings/modules/#php-snuffleupagus) for your plan.
:::

## Turn it on

1. Open **OpenPanel** and navigate to **PHP > Snuffleupagus**. The table lists every PHP version with its status and how many calls were caught in the last 7 days.
2. Click **Manage** next to a PHP version.
3. Choose **Log only** or **Block** and click **Switch**.

Switching recreates the PHP container of that version, so the sites using it are unavailable for a few seconds. If the PHP version isn't running, the change applies when it starts. To turn it off again, choose **Off**.

The rules also apply to cron jobs and WP-CLI that run with that PHP version.

## What is checked

The **What is checked** table shows every rule with its name and the rule as written. These rules target what web shells do and what normal WordPress, Joomla, Drupal or Laravel code doesn't do:

| Rule | What it stops |
|---|---|
| Shell command from a file in an upload folder | `system()`, `exec()`, `shell_exec()`, `passthru()`, `popen()`, `proc_open()` and `pcntl_exec()` called from a file in `wp-content/uploads`, `uploads`, `upload`, `sites/*/files`, `images` or `media` |
| Shell command inside eval() | the same functions called from `eval()`'d code, how most obfuscated web shells run |
| putenv() of LD_ or GCONV_ variables | `LD_PRELOAD` and `GCONV_PATH` tricks that load a library to get around `disable_functions` |
| Changing open_basedir at runtime | `ini_set('open_basedir', ...)`, used to escape `open_basedir` |
| curl SSL engine option | `CURLOPT_SSLENGINE`, which makes curl load a library, another `disable_functions` bypass |
| file:// URL in curl | curl reading files from the server, how an SSRF hole in a plugin turns into reading `wp-config.php` |
| Upload saved as a PHP or .ht file | `move_uploaded_file()` saving an upload as `.php`, `.phtml`, `.phar` or `.htaccess` (`photo.jpg` and `x.php.jpg` are fine) |

If your hosting provider added rules for the whole server, they're listed first with the **From your hosting provider** tag. They apply in Block mode only.

## Caught calls

Every caught call is listed with the time, the PHP version, **Blocked** or **Logged**, the function, the rule, the domain and the file with its line number. The list covers the last 7 days.

The same calls show up:
- on the **PHP protection** card in [Site Manager](/docs/panel/applications/wordpress/#site-manager), for the PHP version the site uses and only for that site's files,
- in your **daily summary**: blocked calls under *Needs your attention*, logged calls under *Take a look*.

A blocked call ends the request with a 500 error. It's not counted again as a site error in the daily summary.

### Allow a file

If a caught call is something your site really needs, click **Allow this file** next to it. This adds a rule to your own rules that lets only that file call that function. Every other file is still checked.

## Your own rules

Under **Your own rules** you can add rules in the [Snuffleupagus syntax](https://snuffleupagus.readthedocs.io/config.html) and click **Check and save**. PHP checks the rules before they're saved. If there is a mistake, the rules aren't saved and the error is shown with its line, for example *Unexpected keyword 'nonsense' in line 1*. Rules that would crash PHP aren't saved either (on PHP 8.5 a `.ret()` rule does that). The editor is available when Snuffleupagus is on and the PHP version is running.

Rules that make Snuffleupagus check every PHP function call (see [Performance](#performance)) are saved, and a warning names them.

Your rules load before the OpenPanel rules, and the first rule that matches a call wins. So `.allow()` turns one of our rules off for a file or a function, and `.drop()` adds a rule of your own:

```
# let one script of yours run a shell command from the uploads folder
sp.disable_function.function("shell_exec").filename("/var/www/html/example.com/wp-content/uploads/tools/convert.php").allow();

# no phpinfo() on my sites, the alias is what the page shows
sp.disable_function.function("phpinfo").drop().alias("No phpinfo on my sites");
```

The rules are saved in `~/snuffleupagus/<PHP version>/user.rules`. If you edit that file another way and it has a mistake, your sites keep working, but Snuffleupagus turns itself off for that PHP version and the page shows **Off, your rules have an error** until you fix it.

## Performance

On a WordPress 7.2 homepage with PHP 8.5, the median response time was 110 ms with Snuffleupagus off and 115 ms in both Log only and Block mode. The rules are only checked when one of the listed functions is called.

When you write your own rules, use `.function("name")` and not `.function_r("regex")`. A rule with a regular expression on the function name makes Snuffleupagus check every function call, which made the same WordPress page about twice as slow in our tests. The same happens with a rule on a class method (`PDO::query`), on a function from your site's code (`wp_mail`), on a function your PHP version doesn't have, or on a name with capital letters (`System` instead of `system`): Snuffleupagus can only hook built-in functions directly, so it checks every call to find those. Use such rules only for as long as you need them.

## Test that it works

1. Turn Snuffleupagus on for the PHP version of a site, in **Log only** mode.
2. With the [File Manager](/docs/panel/files/files/), create `wp-content/uploads/sp-test.php` in the site's folder (any folder named `uploads` works) with:
   ```php
   <?php echo shell_exec('echo it ran');
   ```
3. Open `https://example.com/wp-content/uploads/sp-test.php`. It prints *it ran*, and the call is listed on the page as **Logged**.
4. Switch to **Block** and open the URL again. It now returns an error page, and the call is listed as **Blocked**.
5. Delete `sp-test.php`.

:::tip
The test file runs a shell command from an upload folder, so the malware scanner may quarantine it. That's expected, create it again or use a different name.
:::

## API

The same is available over the [OpenPanel API](/docs/panel/api/):

- `GET /api/php/snuffleupagus`: every PHP version with its state, and the caught calls
- `GET /api/php/<version>/snuffleupagus`: one PHP version with its state, rules and caught calls
- `POST /api/php/<version>/snuffleupagus`: `{"action": "mode", "mode": "simulation"}` for Log only, `"enforce"` for Block, `{"action": "disable"}`, `{"action": "rules", "rules": "..."}` or `{"action": "allow", "function": "shell_exec", "file": "/var/www/html/..."}`. Rules with a mistake return `422` with the error. When saved rules make Snuffleupagus check every function call, the response has a `warning` that names them.
