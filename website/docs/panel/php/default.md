---
sidebar_position: 2
---

# Set Default PHP Version

Choose the PHP version that new domains use by default.

The page shows the current default, how long it gets security fixes and how many of your domains run on it.

Only the PHP versions your hosting provider offers are listed, so you may see fewer versions than on other servers.

## Change the Default Version

1. Navigate to **PHP > Default version**.
2. Pick the new version under **Change to...**. Supported versions are listed first, with the month their security fixes end. Versions under **No security fixes** should be used only if a website needs them.
3. Click **Save**.

The new default is used for domains you add from now on. Existing domains keep their version, you can change it per domain on the [Version per Domain](/docs/panel/php/domains/) page.

:::info
If you are using OpenLiteSpeed or LiteSpeed as web server, only PHP 8.5, 8.4, 8.3 and 8.2 are listed, and changing the version restarts the web server for all domains.
:::
