---
title: "Virtual Patching for PHP with Snuffleupagus: Stop Web Shells Before They Run"
description: "OpenPanel 2.0.36 adds Snuffleupagus, a PHP extension that blocks what web shells do: shell commands from upload folders and eval(), disable_functions bypasses, file:// in curl and PHP uploads. What it blocks, what we left out, and how to test it."
slug: php-virtual-patching-with-snuffleupagus
authors: stefanpejcic
tags: [Security, PHP, Snuffleupagus, Virtual patching, WordPress, Web shell, OpenPanel, existing]
hide_table_of_contents: false
---

**Short answer:** virtual patching stops an attack by blocking what it does, not by fixing the bug it uses. [Snuffleupagus](https://snuffleupagus.readthedocs.io) does that inside PHP: when a web shell uploaded through a vulnerable plugin calls `system()` from `wp-content/uploads`, PHP refuses the call, even if the plugin is still unpatched and no malware scanner knows the file yet. Since OpenPanel 2.0.36, users turn it on per PHP version from **PHP > Snuffleupagus**, first in *Log only* mode to see what it would block, then in *Block* mode.

This post explains why we added it, which attacks the default rules stop, which rules we tested and left out because they break real sites, and how to check that it works on your server.

<!-- truncate -->

## Why we added it

A typical WordPress hack goes like this: a plugin has a file upload or deserialization bug, the attacker uses it to drop a PHP file into the uploads folder, and opens that file in a browser. From that moment the attacker runs commands as the site's user.

OpenPanel already had layers in front of that and after it:

- the [web application firewall](/features/security/#waf) checks requests and stops known attack patterns,
- [real-time malware scanning](/features/security/#malware) scans every uploaded file seconds after it lands and quarantines known malware,
- every account runs in [its own containers](/features/containers/), so a hacked site can't reach other users.

What was missing is the moment in between. A new, obfuscated web shell that the WAF didn't recognize and the scanner has no signature for still runs. And the fix for the plugin may be days away.

Snuffleupagus closes that gap. It doesn't need to know the plugin, the bug or the web shell. It knows that WordPress never runs `shell_exec()` from a file in `wp-content/uploads`, and refuses it. A user [asked for it in our discussions](https://github.com/stefanpejcic/OpenPanel/discussions/1431), and it fits how OpenPanel already ships the ionCube loader: one extension build per PHP version, mounted into the user's PHP containers only when needed.

## Turn it on

1. In **OpenPanel**, open **PHP > Snuffleupagus**. Every PHP version is listed with its status and the calls caught in the last 7 days.
2. Click **Manage** next to the PHP version your sites use.
3. Choose **Log only** and click **Switch**.

![PHP > Snuffleupagus page listing PHP 8.0 to 8.6 with their status, PHP 8.5 Blocking with 6 calls caught in the last 7 days, and PHP 7.4 not available](/img/blog/snuffleupagus_php_versions.png)

![Off, Log only and Block cards for PHP 8.5, with Block as the current mode](/img/blog/snuffleupagus_modes.png)

In *Log only* mode nothing is blocked. Each dangerous call still runs and is listed on the page with the file, the line, the domain and the rule. Leave it like that for a few days. If the list stays empty, or only shows files you don't recognize, switch to **Block**.

The page also shows **What is checked**: every rule with its name and the rule as written, so it's clear what runs on your sites. The same caught calls show up on a *PHP protection* card in Site Manager for each website, and in the daily summary email: blocked calls under *Needs your attention*, logged ones under *Take a look*.

![What is checked table with every OpenPanel rule by name and as written, from Shell command from a file in an upload folder to Upload saved as a PHP or .ht file](/img/blog/snuffleupagus_rules.png)

![PHP protection card in Site Manager: blocking on PHP 8.5, six calls caught in this site's files with the function and file of each](/img/blog/snuffleupagus_site_manager.png)

If a caught call is something your site really needs, click **Allow this file**. Only that file is allowed to call that function, everything else is still checked.

The [Snuffleupagus docs page](/docs/panel/php/snuffleupagus/) has every option, including your own rules and the API.

## What the default rules block

The rules are written to stop what web shells and exploit kits do, and nothing that normal WordPress, WooCommerce, Joomla, Drupal or Laravel code does. Each rule below was tested on PHP 8.0 through 8.6 in both modes, together with the calls it must not block.

### A web shell in the uploads folder

The most common case. A vulnerable upload form saves this as `wp-content/uploads/2026/12/x.php`:

```php
<?php echo shell_exec($_GET['c']);
```

**Rule:** *Shell command from a file in an upload folder*. `system()`, `exec()`, `shell_exec()`, `passthru()`, `popen()`, `proc_open()` and `pcntl_exec()` are refused for files in `wp-content/uploads`, `uploads`, `upload`, `sites/*/files` (Drupal), `images` and `media`. In Block mode the request ends with an error and the PHP log gets:

```
PHP Fatal error:  [snuffleupagus][127.0.0.1][disabled_function][drop] Aborted execution on call of the function 'shell_exec', because of the the rule 'Shell command from a file in an upload folder' in /var/www/html/example.com/wp-content/uploads/2026/12/x.php on line 1
```

### An obfuscated web shell anywhere

Shells that hide in a theme or a fake plugin usually decode themselves and run through `eval()`:

```php
<?php eval(base64_decode('c3lzdGVtKCRfR0VUWydjJ10pOw=='));  // system($_GET['c']);
```

**Rule:** *Shell command inside eval()*. The same shell functions are refused when they're called from `eval()`'d code, wherever the file is. Legit code has no reason to build a shell command inside `eval()`.

### Getting around disable_functions

Hosts often put `system` and friends in `disable_functions`. Well known exploit kits get around it by loading their own library into a process PHP starts:

```php
putenv('LD_PRELOAD=/tmp/evil.so');
mail('a@example.com', '', '');  // sendmail starts and loads evil.so
```

**Rules:** *putenv() of LD_ or GCONV_ variables* (`LD_PRELOAD`, and `GCONV_PATH`, the iconv variant) and *curl SSL engine option* (`CURLOPT_SSLENGINE` makes curl load a library). Both are refused.

### Escaping open_basedir

```php
ini_set('open_basedir', '..'); chdir('..'); chdir('..'); // and so on
```

**Rule:** *Changing open_basedir at runtime*. Nobody sets `open_basedir` from PHP code, so the call is refused.

### Reading server files through curl

An SSRF bug, like a "fetch image from URL" field, becomes a file read when the attacker passes a `file://` URL:

```php
$ch = curl_init('file:///var/www/html/example.com/wp-config.php');
```

**Rule:** *file:// URL in curl*. `curl_init()` and `curl_setopt()` with a URL that starts with `file://`, in any letter case, are refused. `https://` URLs are not affected.

### An upload handler saving PHP

Some file upload bugs let the attacker choose the file name:

```php
move_uploaded_file($_FILES['f']['tmp_name'], $dir . $_POST['name']); // name = shell.php
```

**Rule:** *Upload saved as a PHP or .ht file*. `move_uploaded_file()` is refused when the destination ends in `.php`, `.php5`, `.phtml`, `.pht`, `.phar`, `.phps` or is an `.htaccess` file. `my.photo.jpg` and `x.php.jpg` still upload, we tested both because the simpler pattern from the Snuffleupagus examples blocks `my.photo.jpg`.

## What we tested and left out

The [Snuffleupagus example configuration](https://snuffleupagus.readthedocs.io/config.html#miscellaneous-examples) has more rules. Most of them are good on a server where you know every line of code. On shared hosting, with thousands of plugins, they break sites, so they're not in the defaults:

| Example rule | Why it's not a default |
|---|---|
| Block `ini_set()` of `memory_limit`, `display_errors`, `error_log` | WordPress sets these itself, `WP_DEBUG` and memory limits would turn into fatal errors |
| Block `mail()` additional parameters with `-` | PHPMailer passes `-f sender@example.com`, contact forms would stop sending |
| Block turning off `CURLOPT_SSL_VERIFYPEER` | WordPress loopback requests and WP-Cron use `sslverify => false` |
| Block `function_exists('exec')` | backup and image plugins check it before they run |
| `sp.readonly_exec` | on shared hosting the user owns every PHP file, so it would block every site |
| `sp.unserialize_hmac`, `sp.unserialize_noclass` | break WordPress options and object caches |
| `sp.global_strict`, `sp.sloppy_comparison` | change how most PHP code behaves |
| SameSite on the session cookie | breaks payment gateways that post back to the shop |
| `system>base64_decode` (`system(base64_decode(...))`) | it doesn't match what it looks like: `a>b` means *b called from inside a*, so it never fires. The `eval()` rule covers the real case |

If a server can use some of them, the administrator can add them for everyone, see below.

## Test that it works

The quickest test is a harmless shell call from an upload folder:

1. Turn Snuffleupagus on in **Log only** mode for the PHP version of a site.
2. In the File Manager, create `wp-content/uploads/sp-test.php` with:
   ```php
   <?php echo shell_exec('echo it ran');
   ```
3. Open `https://example.com/wp-content/uploads/sp-test.php`. It prints *it ran*, and **PHP > Snuffleupagus** lists the call as *Logged*.
4. Switch to **Block** and open the URL again. You get an error page, and the call is listed as *Blocked*.
5. Delete the file. The real-time malware scanner may quarantine it before you do, which is fine.

This is what the attacks from this post look like on the page after we ran them against a test WordPress site in Block mode: each one blocked, with the rule, the file and the line, and *Allow this file* where an exception makes sense (a shell call inside `eval()` has none).

![Caught in the last 7 days list with six blocked calls: curl_init with a file:// URL, shell_exec from uploads, system inside eval, putenv LD_PRELOAD, move_uploaded_file to a .php name and ini_set of open_basedir](/img/blog/snuffleupagus_caught_calls.png)

Administrators can check the same from the terminal. `opencli php-snuffleupagus` shows the mode of every PHP version of a user:

```bash
# opencli php-snuffleupagus john
PHP      MODE       RUNNING
8.5      block      yes
8.4      off        no
```

and the PHP container's log shows every caught call:

```bash
podman logs php-fpm-8.5 2>&1 | grep snuffleupagus
```

## For administrators

Snuffleupagus is off by default and nothing changes for existing accounts after the update. To offer it:

1. Enable the **PHP Snuffleupagus** module in **OpenAdmin > Settings > Modules**.
2. Add `php_snuffleupagus` to the feature sets of the plans that should have it.

Users then turn it on themselves. You can also do it for them with `opencli php-snuffleupagus <user> <version> log|block`.

To change the rules for the whole server, open **OpenAdmin > Settings > PHP > Snuffleupagus rules**. Server rules are checked by PHP before they're saved and load first, so a `.drop()` adds a rule users can't allow away, and an `.allow()` turns off one of the OpenPanel rules:

```
# add a rule for every account in Block mode
sp.disable_function.function("phpinfo").drop().alias("phpinfo() is disabled on this server");

# turn off the file:// curl rule for everyone
sp.disable_function.function("curl_init").allow();
```

They're kept in `/etc/openpanel/php/snuffleupagus/rules.d/`, so updates don't overwrite them. Users see them on their page as *From your hosting provider*.

![OpenAdmin Settings > PHP, Snuffleupagus rules section with the Server rules editor holding a phpinfo drop rule and a curl_init allow rule, and the Check and save button](/img/blog/snuffleupagus_admin_rules.png)

## What happens when something goes wrong

We built it so that a mistake can't take sites down:

- **A broken rule** in a user's or the server rules doesn't stop PHP. Snuffleupagus turns itself off for that PHP version, logs why, and the page shows *Off, your rules have an error*. The editors check rules with PHP before saving, so this only happens when a file is edited another way.
- **A blocked call** returns HTTP 500 for that request only. The rest of the site keeps working. The daily summary reports it as a blocked call, not as a broken site.
- **Turning it off** removes it from the PHP container. Nothing else in the account changes.

## Limits

Snuffleupagus is one more layer, not a replacement for updates:

- An attacker who can already run any PHP code may find a way around some rules, the Snuffleupagus docs say so too. Its job is to stop the common, automated attacks that drop a web shell and run commands.
- It works with PHP-FPM on PHP 8.0 and newer. PHP 7.x and OpenLiteSpeed/LiteSpeed accounts are not supported.
- Keep plugins updated. [WP Manager](/docs/panel/applications/wordpress/#security) shows which plugins have known vulnerabilities.

Snuffleupagus is an open source project by Julien Voisin and contributors, licensed under LGPL-3.0. OpenPanel builds it from the [upstream releases](https://github.com/jvoisin/snuffleupagus) for every PHP version.

## Frequently asked questions

### What is virtual patching?

Blocking an attack by what it does instead of fixing the code it uses. A virtual patch protects a site while the real fix isn't installed yet, or doesn't exist yet.

### Will Snuffleupagus break my WordPress site?

The default rules only target calls WordPress doesn't make, and we tested the ones that would break sites and left them out. Start with *Log only*: if nothing on your sites needs a blocked call, the list stays empty, and switching to *Block* changes nothing for real visitors.

### Does it slow PHP down?

Barely. We measured a WordPress 7.2 homepage (Twenty Twenty-Five, 21 posts) on PHP 8.5 with Apache, 3 rounds of 200 requests in each mode:

| | Off | Log only | Block |
|---|---|---|---|
| Median response time | 110 ms | 115 ms | 115 ms |
| 95th percentile | 158 ms | 164 ms | 166 ms |
| Rendering the page in PHP, without HTTP | 652 ms | 637 ms | 633 ms |

About 5 ms per request, close to the difference between two rounds of the same mode, and no difference at all when PHP renders the page on its own.

Our first version of the rules doubled the response time to 240 ms. The upload folder rule picked the functions with one regular expression, `function_r("^(system|exec|...)$")`, and a regular expression on the function name makes Snuffleupagus check **every** function call PHP makes. A loop of 5 million function calls went from 226 ms to 1,840 ms. The same rule written once per function, `function("system")`, `function("exec")` and so on, blocks exactly the same calls and costs nothing measurable. If you write your own rules, avoid `function_r()`.

### Do I still need a malware scanner?

Yes. Snuffleupagus stops a web shell from running commands, the scanner, for example [ImunifyAV](/blog/openpanel-imunifyav-integration), finds and removes the file. They work best together.
