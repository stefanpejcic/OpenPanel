---
sidebar_position: 0
---

# PHP Wizard

The **PHP wizard** puts everything about one PHP version on a single page: its extensions, its most used options and the domains that run on it. Open it from **PHP > PHP wizard**.

![PHP wizard with the list of PHP versions on the left and PHP 8.5 open on the Extensions tab](/img/openpanel-screenshots/php/wizard-extensions.png#gh-light-mode-only)
![PHP wizard with the list of PHP versions on the left and PHP 8.5 open on the Extensions tab](/img/openpanel-screenshots/php/wizard-extensions_dark.png#gh-dark-mode-only)

The top of the page shows your default PHP version, how many versions are installed and how many domains you have.

## Versions

The **Versions** list on the left has every PHP version installed for your account, newest first. Each version has a colored bar with its support status:

| Bar | Meaning |
|---|---|
| Green | The latest version, or a newer one. |
| Yellow | Still gets security fixes. |
| Red | No longer gets security fixes. Move domains off it when you can. |

Your default version is marked **Default**, and versions that domains run on show how many. Versions your hosting provider hasn't installed for you are listed under the list as *Not installed*, ask your provider if you need one of them.

Click a version to open it. Next to its name you'll see its support status and whether it's *In use* or *Not used by any domain*, and these buttons:

| Button | What it does |
|---|---|
| **Make default** | Makes this the [default version](/docs/panel/php/default/) for new domains. Not shown on the current default. |
| **Edit php.ini** | Opens this version in the [php.ini Editor](/docs/panel/php/php_ini_editor/), if your plan has it. |
| **phpinfo()** | Opens the `phpinfo()` output of this version in a new tab. |

If some of your domains run a version that no longer gets security fixes, a warning above the tabs names them. You can close it: it stays hidden in that browser for 30 days, or until another domain runs such a version.

## Extensions

The **Extensions** tab lists the PHP extensions of the selected version. Use the search box to find one, and the **Installed**, **Enabled** and **Available** buttons to pick which ones are listed:

- **Installed**: extensions that are installed, turned on or off.
- **Enabled**: only the ones that are turned on.
- **Available**: extensions that can be installed for this version but aren't yet.

Turn the switch next to an extension on or off. The changes aren't applied yet: a bar at the bottom shows how many you made and that PHP reloads when you save. Click **Save changes** to apply them, or **Discard** to undo them. Turning on an extension from the **Available** list installs it when you save, which can take a few minutes.

**ionCube Loader** is shown as *Provided by OpenPanel* and can't be changed here.

If no domain uses the version yet, its PHP service may not be running. Click **Load extensions** to start it and load the list.

For more options, like the history of removed extensions, click **Install extension** to open the [Extensions](/docs/panel/php/extensions/) page.

## Options

The **Options** tab has the PHP options that are changed most often, each with a short explanation:

![Options tab of the PHP wizard with memory_limit, upload and time limits, and the display_errors and log_errors switches](/img/openpanel-screenshots/php/wizard-options.png#gh-light-mode-only)
![Options tab of the PHP wizard with memory_limit, upload and time limits, and the display_errors and log_errors switches](/img/openpanel-screenshots/php/wizard-options_dark.png#gh-dark-mode-only)

| Option | What it sets |
|---|---|
| `memory_limit` | Most memory one request may use. |
| `upload_max_filesize` | Largest single upload. |
| `post_max_size` | Largest form or upload body. |
| `max_execution_time` | Seconds a script may run. |
| `max_input_time` | Seconds to read the request. |
| `max_input_vars` | Form fields PHP accepts. |
| `display_errors` | Print errors in the page. Leave it off on live sites. |
| `log_errors` | Write errors to the PHP error log. |

Pick a value from the list, or **Custom…** to type your own. Sizes take a number with `K`, `M` or `G`, like `768M`, and the other values a whole number. Click **Save options** to save them and reload PHP.

Options your hosting provider hasn't made available are not shown. For every other option of this version, click **All &lt;version&gt; options** to open the [Options](/docs/panel/php/options/) page.

## Domains

The **Domains** tab lists the domains that use the selected version:

![Domains tab of the PHP wizard listing the domains on PHP 8.5, each with a version dropdown and a Move button](/img/openpanel-screenshots/php/wizard-domains.png#gh-light-mode-only)
![Domains tab of the PHP wizard listing the domains on PHP 8.5, each with a version dropdown and a Move button](/img/openpanel-screenshots/php/wizard-domains_dark.png#gh-dark-mode-only)

To switch a domain to another version, pick the version next to it and click **Move**. To switch all of them at once, use **Move all to**. The page then opens the version you moved the domains to.

If no domain uses the version, the tab says so. You can move a domain to it from another version here, or from the [Version per domain](/docs/panel/php/domains/) page.

:::info
If you are using OpenLiteSpeed or LiteSpeed as web server, one PHP version runs every domain, so the wizard has no **Domains** tab. Use **Make default** to change the version for all domains.
:::
