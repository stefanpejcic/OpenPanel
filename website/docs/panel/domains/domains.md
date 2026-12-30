---
sidebar_position: 1
---

# Domains

To create a website, the first step is to [add a domain name](/docs/panel/domains/#create-a-new-domain).

If the **Domains** module is enabled on the server and your user account has access to it, you'll see a table listing all current domains, the total number of domains, a search bar, filters, and an option to add a new domain.

![Domains page listing domains with their status, PHP version, SSL certificate and WAF toggle](/img/openpanel-screenshots/domains/domains-list.png#gh-light-mode-only)
![Domains page listing domains with their status, PHP version, SSL certificate and WAF toggle](/img/openpanel-screenshots/domains/domains-list_dark.png#gh-dark-mode-only)

From this interface, you can view:

* **Requests (24h)**: a graph of the requests to the domain per hour and their number, hours with server errors are partly red. Hover over the graph for the numbers of an hour, click it to open the [access log](/docs/panel/statistics/logs/). The numbers are refreshed every 10 minutes, and the column is hidden until the server has counted some
* **Document root**: the folder where the website files are stored
* **PHP version** used by the domain. Pick another one from the list to change it, without leaving the page. On LiteSpeed all domains use the same version, so there is no list.
* **SSL**: the state of the domain's certificate, see [SSL column](#ssl-column)
* **WAF**: a toggle to turn the firewall on or off, see [WAF column](#waf-column)
* **Cloudflare**: an orange cloud next to the domain name when it only accepts traffic from Cloudflare, see [Cloudflare-only access](#cloudflare-only-access)
* **Actions**: a menu with the options your plan includes

Use **Show columns** to choose which columns are shown, your choice is remembered in the browser. The **Status** (Active or Suspended), **Websites** (number of websites on the domain), **Link**, **Type** and **Redirect** columns are hidden by default. A suspended domain has a red line on the left edge of its row.

### Filters

Next to **Show columns** are filters to narrow down the list:

* **Status**: All, Active or Suspended
* **PHP version**: each PHP version used by your domains
* **SSL**: AutoSSL or Custom SSL, if the SSL feature is enabled
* **Type**: Domain or Subdomain
* **Redirect**: with or without a redirect, if the Redirects feature is enabled

Filters work together with the search bar, and the counter below the table shows how many domains match. On small screens the filters are grouped under a single **Filters** button.

![Status filter open next to Show Columns, with the PHP Version, SSL, Type and Redirect filters beside it](/img/openpanel-screenshots/domains/domains-filters.png#gh-light-mode-only)
![Status filter open next to Show Columns, with the PHP Version, SSL, Type and Redirect filters beside it](/img/openpanel-screenshots/domains/domains-filters_dark.png#gh-dark-mode-only)

### SSL column

If the SSL feature is enabled, the **SSL** column shows the state of each domain's certificate:

| Shown | Meaning |
|---|---|
| **Valid until** *date* | The certificate is valid until that date. |
| **Expires** *date* | The certificate expires within 14 days. |
| **Expired** *date* | The certificate has expired. |
| **Not issued yet** | AutoSSL hasn't issued a certificate for the domain yet, or the custom certificate file is missing. |
| **Unreadable** | The certificate file exists but can't be read. |

Hover over it to see whether the domain uses AutoSSL or a custom certificate and who issued it. Click it to open the domain's [SSL settings](/docs/panel/domains/ssl).

A blue **HSTS** label next to it means [HSTS](#hsts) is on for the domain.

### WAF column

If the WAF feature is enabled, the **WAF** column has a toggle to turn the [Web Application Firewall](/docs/panel/security/waf) on or off for the domain. Hover over the toggle to see whether it is on, off or set to monitor only. To change the protection level or app profiles, choose **Manage WAF** from the **Actions** menu.

## Available Actions

Depending on the features enabled on your server, the following actions are available from the **Actions** dropdown menu per domain:

* **Edit DNS zone**: if the DNS feature is enabled
* **Manage WAF**: if the WAF feature is enabled
* **Restrict to Cloudflare / Remove Cloudflare restriction**: see [Cloudflare-only access](#cloudflare-only-access)
* **Enable HSTS / Disable HSTS**: if the SSL feature is enabled, see [HSTS](#hsts)
* **Purge cache**: see [Purge cache](#purge-cache)
* **Change docroot**: if the docroot feature is enabled
* **Edit VirtualHosts**: if the VHosts editor is enabled
* **Capitalize**: if the Capitalize feature is enabled
* **Suspend / Unsuspend**: if the Suspend feature is enabled
* **Delete**

![Actions menu of a domain with Edit DNS Zone, Manage WAF, Remove Cloudflare restriction, Change docroot, Edit VirtualHosts, Capitalize, Suspend and Delete](/img/openpanel-screenshots/domains/domains-actions.png#gh-light-mode-only)
![Actions menu of a domain with Edit DNS Zone, Manage WAF, Remove Cloudflare restriction, Change docroot, Edit VirtualHosts, Capitalize, Suspend and Delete](/img/openpanel-screenshots/domains/domains-actions_dark.png#gh-dark-mode-only)

In addition, if the **Redirects** feature is enabled, the **Redirect** column lets you create, edit, or delete a redirect directly from the table without opening the dropdown menu. It's hidden by default, turn it on from **Show columns**.

## Cloudflare-only access

If your domain is proxied through [Cloudflare](https://www.cloudflare.com/) (the orange cloud is on in your Cloudflare DNS settings), you can make it accept traffic only from Cloudflare. Visitors that reach the server directly, for example by pointing the domain to your server IP in their hosts file, get a **403** error instead of the website. This keeps attackers from going around Cloudflare's firewall and DDoS protection.

To turn it on, open the domain's **Actions** menu and click **Restrict to Cloudflare**. An orange cloud appears next to the domain name.

![Domain restricted to Cloudflare with the orange cloud icon next to its name](/img/openpanel-screenshots/domains/domains-cloudflare.png#gh-light-mode-only)
![Domain restricted to Cloudflare with the orange cloud icon next to its name](/img/openpanel-screenshots/domains/domains-cloudflare_dark.png#gh-dark-mode-only)

To turn it off, click **Remove Cloudflare restriction** in the same menu.

:::warning
Only restrict domains that are proxied through Cloudflare. If the domain points straight to your server, every visitor gets a 403 error.
:::

To change several domains at once, use the **Cloudflare** [bulk action](#bulk-actions). Cloudflare-only access is not available for `.onion` domains, and you can't turn it on if your administrator turned off the Cloudflare IP ranges.

## HSTS

HSTS tells browsers to open the domain only over HTTPS, even when a visitor types `http://`.

To turn it on, open the domain's **Actions** menu, click **Enable HSTS** and confirm. To turn it off, click **Disable HSTS** in the same menu. To change several domains at once, use the **HSTS** [bulk action](#bulk-actions).

The domain needs a valid SSL certificate. Until it has one, **Enable HSTS** is gray, hover over it to see why. HSTS is not available for `.onion` domains.

:::warning
Browsers remember HSTS for 30 days. If the certificate stops working in that time, visitors can't open the website.
:::

## Purge cache

Click **Purge cache** in a domain's **Actions** menu after you update a site and still see the old version. It clears the caches OpenPanel runs on the server for that domain:

| Cache | What is cleared | When |
|---|---|---|
| **Varnish** | Every cached page and file of the domain. | Varnish is running and turned on for the domain. |
| **OPcache** | The compiled PHP scripts under the domain's document root. Other domains keep theirs. | The domain runs on PHP-FPM. |
| **WordPress object cache** | The Redis keys of each WordPress site on the domain, or the cache of another object cache plugin. | The domain has a WordPress site. |

The notice at the top of the page lists what was purged. If the PHP container can't list its cached scripts, OPcache is reset for every site on that PHP version instead, and the notice says so.

To purge every domain, select them all and use the **Purge cache** [bulk action](#bulk-actions).

:::info
Purge cache can't reach a visitor's browser or a CDN such as Cloudflare. If a CSS, JS or image file still looks old after a purge, hard reload the page (Ctrl+F5), or change the file's URL with a version, for example `style.css?v=2`.
:::

Redis and Memcached data of other applications is left alone, because all sites of an account share one instance. Purge cache is not available for `.onion` domains.

## Bulk Actions

Tick the checkbox of one or more domains, or the checkbox in the table header to select every domain shown by the current search. A bar appears at the bottom of the page with the number selected, a **Clear** link and these actions:

![A domain selected with the bulk actions bar offering Suspend, Unsuspend, Change PHP version, Redirect to, Remove redirect, WAF, Cloudflare and Delete](/img/openpanel-screenshots/domains/domains-bulk.png#gh-light-mode-only)
![A domain selected with the bulk actions bar offering Suspend, Unsuspend, Change PHP version, Redirect to, Remove redirect, WAF, Cloudflare and Delete](/img/openpanel-screenshots/domains/domains-bulk_dark.png#gh-dark-mode-only)

| Action | What it does |
|---|---|
| **Suspend** | Suspends the selected domains, visitors see a suspended page. |
| **Unsuspend** | Makes the selected domains available again. |
| **Change PHP version** | Switches the selected domains to the PHP version you pick. |
| **Redirect to** | Redirects the selected domains to the URL you enter, starting with `http://` or `https://`. |
| **Remove redirect** | Removes the redirect from the selected domains. |
| **WAF** | Turns the firewall **On** or **Off** for the selected domains. |
| **Cloudflare** | **Restrict to Cloudflare** or **Unrestrict** the selected domains, see [Cloudflare-only access](#cloudflare-only-access). |
| **HSTS** | Turns [HSTS](#hsts) **On** or **Off** for the selected domains, the ones without a valid SSL certificate are skipped. |
| **Delete** | Deletes the selected domains with their DNS zones, SSL certificates, email and FTP accounts. Their websites stop working, files stay on the disk. A domain with a subdomain is skipped unless you select the subdomain too. |

:::info
Actions only show when your plan includes that feature, for example **Suspend** and **Unsuspend** need domain suspension, and **Change PHP version** needs PHP. Selected domains that don't support an action, like a domain that is already suspended, are skipped.
:::

Click an action, pick a value if it asks for one, confirm it, and it runs on the selected domains one after another. When it's done the page reloads with a notice listing the domains it worked for, or which ones failed and why.

![Cloudflare bulk action asking whether to restrict the selected domains to Cloudflare or unrestrict them](/img/openpanel-screenshots/domains/domains-bulk-cloudflare.png#gh-light-mode-only)
![Cloudflare bulk action asking whether to restrict the selected domains to Cloudflare or unrestrict them](/img/openpanel-screenshots/domains/domains-bulk-cloudflare_dark.png#gh-dark-mode-only)

## Create a New Domain

To add a new domain:

1. Click the **New domain** button.
2. Enter the **Domain**. The **Document root (folder)** is filled in for you and can be changed only when the docroot feature is enabled on your plan.
3. Click **Add domain** to save. The progress is shown while the domain is added, click **Show details** to see the log, or **Retry** if it fails.

Unlike other panels, OpenPanel treats all domains equally. From this single interface, you can add **primary domains**, **addon domains**, or **subdomains**.

![New Domain form with the domain name and document root fields](/img/openpanel-screenshots/domains/new-form.png#gh-light-mode-only)
![New Domain form with the domain name and document root fields](/img/openpanel-screenshots/domains/new-form_dark.png#gh-dark-mode-only)

Once added, the system will automatically attempt to issue a free [Let’s Encrypt](https://letsencrypt.org/getting-started/) SSL certificate. If successful, the certificate will be applied immediately.

### Tor (.onion) address

- **New address**: enter just `.onion` as the domain. The address and its keys are made for you, and the address is shown on the page when it's added. To open an existing website over Tor too, set the document root to its folder.
- **Address you already have**: enter it and the paths to its public and secret key files, inside `/var/www/html/`.

Websites on a `.onion` address open with `http://`. Tor encrypts the traffic itself, so there is no SSL certificate. The document root of an existing website is fine for static and PHP websites, but WordPress and similar applications redirect to the domain they were installed on. For those, clone the website to the `.onion` address.

The keys are part of your account. Deleting the domain deletes them, and the address can't be used again without them.

## Delete a Domain

To delete a domain:

1. Click the **Delete** option from the domain's dropdown menu.
2. A confirmation page will appear. Click **Delete domain** to proceed.

![Delete domain confirmation page with the Delete Domain button](/img/openpanel-screenshots/domains/delete-form.png#gh-light-mode-only)
![Delete domain confirmation page with the Delete Domain button](/img/openpanel-screenshots/domains/delete-form_dark.png#gh-dark-mode-only)

> If the domain has subdomains or is linked to websites (e.g. [Node.js](/docs/panel/applications/nodejs), [Python](/docs/panel/applications/python) or [WP Manager](/docs/panel/applications/wordpress)), deletion will be blocked until those are removed.
> This prevents accidental removal of domains tied to running websites.

Deleting a domain will **permanently remove** the following:

1. Web server configuration for the domain, including its redirect, WAF and Cloudflare-only settings
2. DNS zone with all its records
3. SSL certificate, which is revoked
4. Access logs and WAF logs
5. Email accounts on the domain, the messages stay on disk

Files in the domain's document root are kept, and so are FTP accounts with a path under it.

## Redirects

### Add Redirect

To create a redirect:

1. Turn on the **Redirect** column from **Show columns** and click **Create redirect** next to the domain.
2. Enter the full URL (must start with `http://` or `https://`).
3. Click **Save** to apply or **Cancel** to discard.

### Edit Redirect

Click the pencil icon (**Edit**) next to an existing redirect URL to modify it.

### Delete Redirect

Click the cross icon next to the redirect URL to remove it.

## Edit VirtualHosts File

The **VirtualHosts** file defines the configuration for the domain within Nginx or Apache. It includes settings such as:

* Access logs
* PHP version
* Application runners
* Redirect rules
* Custom directives

To edit this file:

1. Click **Edit VirtualHosts** from the domain’s dropdown menu.
2. A new page will open with the Vhost file content.
3. Make your changes and click **Save changes**. If the editor spots unclosed tags, braces or quotes, it lists them under *Potential syntax issues were found:* and asks whether to save anyway.

Once saved, OpenPanel will automatically restart the webserver to apply changes. If the webserver reports an error, the change is rolled back.
