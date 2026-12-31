---
sidebar_position: 1
---

# Select PHP Version  

Assign a PHP version to each domain. Changing the version updates the domain's configuration file and reloads the web server, which may temporarily interrupt website processes for that domain.  

For each version, the current development status is displayed, highlighting domains using outdated or unsupported PHP versions that may require an update.

Ensure you check your site's requirements before selecting the appropriate PHP version.

To change the version of a domain, go to **PHP > Version per domain**, click **Change version** next to the domain, pick the **New PHP version** and click **Change**. Switching stops the processes of the site and takes about 10 seconds.

Only the PHP versions your hosting provider offers are listed. If a version your website needs is missing, contact your hosting provider.

![PHP version for domains page listing each domain with its current PHP version and a dropdown to change it](/img/openpanel-screenshots/php/domains-list.png#gh-light-mode-only)
![PHP version for domains page listing each domain with its current PHP version and a dropdown to change it](/img/openpanel-screenshots/php/domains-list_dark.png#gh-dark-mode-only)

:::info
If you are using OpenLitespeed or Litespeed as webserver, PHP version can not be set per-domain, only a single PHP version is used for all domains. Use the [**Default PHP version**](/docs/panel/php/default/) page instead to change it for all domains at once.
:::

Step-by-step guide: [How to change the PHP version per domain](/docs/articles/websites/change-php-version-per-domain/)

## Run fewer PHP versions

Every PHP version in use runs in its own container. When a version is used by three domains or fewer and they can all move to another version your account already runs, a **Run fewer PHP versions** suggestion appears above the table. It lists which domains to move, to which version, and how much memory the version uses at that moment. Nothing changes until you click **Move** and then **Confirm**.

How the suggestion is chosen:

- The nearest newer version that still gets updates is suggested. An older one only comes up when you don't use a newer one, and never across a major version. Unsupported versions are never suggested.
- A move to a new major version, like 7.4 to 8.3, comes with a warning. Older code often stops working on it, so make a backup first.
- If `composer.json`, a package in `composer.lock` or WordPress doesn't support the version, the move isn't suggested. For an older version, the PHP version that plugins and themes require is checked too. For other sites the panel can't tell what they need and says so.
- Your default version isn't suggested for emptying, because it keeps running anyway. Neither is a version that an active cron job would still need. A cron job that belongs to a domain moves together with the domain.
- Extensions missing in the new version and different `php.ini` values are listed under the move.

Test the sites after the move. To go back, pick the old version for the domain in the table and click **Change**. The old version starts again and its `php.ini` is still there, but extensions you installed in it may have to be installed again.

A version no domain uses is usually stopped right after the move, otherwise within about an hour.

Click **X** to hide the suggestion in that browser. It comes back only when there is a different move to suggest. It isn't shown on OpenLiteSpeed and LiteSpeed, where all domains share one PHP version.

## Bulk Actions

Tick the checkbox of one or more domains, or the checkbox in the table header to select every domain shown by the current search. A bar appears at the bottom of the page with the number selected, a **Clear** link and these actions:

![A domain selected with the bulk actions bar offering Change version and Reset to default](/img/openpanel-screenshots/php/domains-bulk.png#gh-light-mode-only)
![A domain selected with the bulk actions bar offering Change version and Reset to default](/img/openpanel-screenshots/php/domains-bulk_dark.png#gh-dark-mode-only)

| Action | What it does |
|---|---|
| **Change version** | Switches the selected domains to the PHP version you pick. |
| **Reset to default** | Switches the selected domains to your default PHP version. |

Domains already on that version are left as they are.

Click an action, confirm it, and it runs on the selected domains one after another. When it's done the page reloads with a notice listing the domains it worked for, or which ones failed and why.
