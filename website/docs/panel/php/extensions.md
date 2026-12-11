---
sidebar_position: 4
---

# Extensions

The PHP Extensions page lets you install, enable, and disable PHP extensions for each PHP version running on your account.

## How to Manage Extensions

1. Open **OpenPanel** and navigate to **PHP > Extensions**.
2. Select the PHP version you want to manage from the **Select PHP version** list, or click **Manage extensions** next to it.
3. On the extensions table, click **Enable** or **Disable** next to an extension.

![PHP 8.5 Extensions page listing extensions with their status and Enable or Disable buttons](/img/openpanel-screenshots/php/extensions-list.png#gh-light-mode-only)
![PHP 8.5 Extensions page listing extensions with their status and Enable or Disable buttons](/img/openpanel-screenshots/php/extensions-list_dark.png#gh-dark-mode-only)

Toggling an extension restarts the PHP container for that version to apply the change, this affects **all domains** using it.

## Installing New Extensions

Click **Install** to open **Install PHP extensions**, tick one or more extensions and click **Install selected**. Installation runs in the background and progress is shown on the page.

![Install PHP extensions dialog with checkboxes for the extensions that can be installed, imagick and memcached selected](/img/openpanel-screenshots/php/extensions-install.png#gh-light-mode-only)
![Install PHP extensions dialog with checkboxes for the extensions that can be installed, imagick and memcached selected](/img/openpanel-screenshots/php/extensions-install_dark.png#gh-dark-mode-only)

Only extensions supported by the selected PHP version are offered, the available list is pulled from the [docker-php-extension-installer](https://github.com/mlocati/docker-php-extension-installer) compatibility table (cached for 24 hours).

A history of recently removed extensions is kept per PHP version and shown as *Recently active extensions no longer installed*, so you can see what was previously installed even after it's been uninstalled. Click one to install it again.

:::info
On OpenLiteSpeed accounts, extensions are managed the LiteSpeed way and the available list may differ slightly from the Nginx/Apache/OpenResty extensions table.
:::

:::info
**ionCube Loader** is provided by OpenPanel for every PHP version it supports (all except PHP 8.0). It's listed with *Provided by OpenPanel* and shows whether it's loaded, but it can't be installed, enabled or disabled from this page.
:::
