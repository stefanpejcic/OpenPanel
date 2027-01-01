---
sidebar_position: 1
---

# Manage domains

Domains page displays all domains currently hosted on server.


## List domains

<Tabs>
  <TabItem value="openadmin-domains-list" label="With OpenAdmin" default>


To list all current domains navigate to Domains page. 

![Domains page listing all domains with their owner, requests in the last 24 hours, PHP version, webserver, SSL, and the DNS, Account and More links](/img/openadmin-screenshots/domains/domains-list.png#gh-light-mode-only)
![Domains page listing all domains with their owner, requests in the last 24 hours, PHP version, webserver, SSL, and the DNS, Account and More links](/img/openadmin-screenshots/domains/domains-list_dark.png#gh-dark-mode-only)

The table shows these columns by default:

| Column          | Description                                                                 |
|-----------------|-----------------------------------------------------------------------------|
| **Domain**      | The domain name, with its owner below it.                                   |
| **Requests (24h)** | Requests in the last 24 hours, with a graph per hour. The [details](#requests-24h) are below. |
| **PHP version** | The PHP version configured for the domain. Hover over it and click the pencil icon to change it. |
| **Webserver**   | The webserver of the account that owns the domain (Apache, Nginx, OpenResty or OpenLiteSpeed). |
| **SSL**         | Whether the domain has an SSL certificate.                                  |
| **WAF**         | Toggle to enable or disable Coraza WAF for the domain.                      |
| **Actions**     | **DNS**, **Account** and **More**, the menu with the [domain actions](#domain-actions). |

Click **Show columns** to show or hide columns. These optional columns are hidden by default:

| Column                                    | Description                                                    |
|-------------------------------------------|----------------------------------------------------------------|
| **Status**      | **Active**, or **Suspended by admin** / **Suspended by user** with the [suspension reason](#suspend-a-domain) below it. Hover over the badge to see the comment. |
| **ID**                                    | The internal ID of the domain.                                 |
| **Docroot**                               | The document root directory of the domain.                     |
| **HTTP Strict Transport Security (HSTS)** | Toggle to enable or disable [HSTS](/docs/articles/domains/how-to-enable-hsts-on-a-domain-in-openpanel/) for the domain, like WAF. Can be enabled only when the domain has a valid SSL certificate. |
| **Owner**                                 | The OpenPanel user who owns the domain, in its own column. |
| **Rate limit**                            | **Default**, **Custom** or **Off**, click it to open [Rate Limiting](/docs/admin/domains/ratelimit). |

#### Requests (24h)

The number is all requests in the [access log](/docs/admin/domains/access-logs/) of the domain, also those of bots and for images, so it is not the number of visitors.

- Red is the part that ended with a server error (5xx), if it was at least 1% of the requests in that hour.
- Point at the graph to see the hour (UTC), number of requests and all server errors.
- Big numbers are short, like `12.3K` or `4.5M`. Hover over one to see it in full.
- Click the graph or the number to open the access log. Resellers see the graph without the link.
- Click the column name to sort by it, the busiest domains come first.

Each graph is scaled to the busiest hour of its own domain. The numbers are updated every 10 minutes, and OpenAdmin reads only what was added to the logs since the last time.

A suspended domain, or a domain of a suspended account, has a red line on the left edge of its row. Hover over the row to see who suspended it and why.

Any default column except Actions can be hidden the same way. Column visibility is remembered for your browser.

Use the search box (**Search by user or domain…**) to filter the list by domain name or owning username.

With more than 500 domains, the page shows 500 at a time. Use **Search all** above the table to search through all of them, the other search and filters only look at the domains on the current page.

  </TabItem>
  <TabItem value="CLI-domains-list" label="With OpenCLI">

To list all current domains  run:

```bash
opencli domains-all
```

Example output:
```bash
root@server:~# opencli domains-all
openpanel.com
openpanel.org
demo.openpanel.com
api.openpanel.com
support.openpanel.org
ip.openpanel.com
my.openpanel.com
```

  </TabItem>
</Tabs>

## Bulk actions

Tick the checkbox of one or more domains, or the checkbox in the table header to select all domains shown by the current search. A bar appears at the bottom of the page with the number selected, a **Clear** link and these actions:

![Two domains selected with the bulk actions bar offering Change PHP version, HSTS, WAF, Rate limit, Cloudflare, Suspend, Unsuspend and Delete](/img/openadmin-screenshots/domains/domains-bulk.png#gh-light-mode-only)
![Two domains selected with the bulk actions bar offering Change PHP version, HSTS, WAF, Rate limit, Cloudflare, Suspend, Unsuspend and Delete](/img/openadmin-screenshots/domains/domains-bulk_dark.png#gh-dark-mode-only)

| Action | What it does |
|---|---|
| **Change PHP version** | Sets the PHP version you pick from the versions installed for the domains' owners. A domain whose owner doesn't have that version is skipped with an error. |
| **HSTS** | Turns [HSTS](/docs/articles/domains/how-to-enable-hsts-on-a-domain-in-openpanel/) on or off for the selected domains. Domains without a valid SSL certificate are not changed. |
| **WAF** | Turns the CorazaWAF on or off for the selected domains. |
| **Rate limit** | Puts the selected domains on the server default [rate limit](/docs/admin/domains/ratelimit), or removes their limits. Custom limits are set on the Rate Limiting page. |
| **Cloudflare** | Restricts the selected domains to Cloudflare, or removes the restriction. Restricted domains that aren't proxied through Cloudflare return 403 to visitors. |
| **Suspend** | Opens the same dialog as [for one domain](#suspend-a-domain): pick **Website**, **Email** and **FTP**, the reason and a comment for all selected domains. |
| **Unsuspend** | Unsuspends the selected domains. |
| **Delete** | Deletes the selected domains with their DNS zones, SSL and web server configuration, the files are kept. |

![Change PHP version step of the bulk actions bar with a dropdown of the installed PHP versions](/img/openadmin-screenshots/domains/domains-bulk-php.png#gh-light-mode-only)
![Change PHP version step of the bulk actions bar with a dropdown of the installed PHP versions](/img/openadmin-screenshots/domains/domains-bulk-php_dark.png#gh-dark-mode-only)

Click an action, confirm it, and it runs on the selected domains one after another. When it's done the page reloads with a notice listing the domains it worked for, or which ones failed and why.

## Add domain


<Tabs>
  <TabItem value="openadmin-domain-new" label="With OpenAdmin" default>

  Click on 'Add Domain' button, insert the domain and select the user to add it, then click on 'Add Domain'.

  To make a new Tor address enter `.onion` as the domain. The address is shown when it's added.

  With an **Enterprise** license the form also has a **Docroot** field next to the username. It starts as `/var/www/html/` and fills in `/var/www/html/<domain>` as you type the domain, so you only need to change it for a custom folder, for example `/var/www/html/shop/public`. The docroot must start with `/var/www/html/`, can only contain letters, numbers, dots, dashes, underscores and slashes, and can't contain `..`. On Community edition the docroot is always `/var/www/html/<domain>`.

![Add Domain form with the domain name, the user to add it to and the docroot](/img/openadmin-screenshots/domains/domains-add.png#gh-light-mode-only)
![Add Domain form with the domain name, the user to add it to and the docroot](/img/openadmin-screenshots/domains/domains-add_dark.png#gh-dark-mode-only)


  </TabItem>
  <TabItem value="CLI-domain-new" label="With OpenCLI">
    
To add a new domain run the following command:

```bash
opencli domains-add <DOMAIN_NAME> <USERNAME> [--docroot /var/www/html/<FOLDER>] [--debug]
```

Without `--docroot`, the domain uses `/var/www/html/<DOMAIN_NAME>`.

Example:
```bash
root@stefan:/usr/local/admin# opencli domains-add pejcci.rs wzs11p2i --debug
Checking if domain already exists on the server
Adding pejcci.rs to the domains database
Purging cached list of domains for the account
Creating document root directory /home/wzs11p2i/pejcci.rs
Checking webserver configuration
Checking if default vhosts file exists for Nginx
Checking IPv4 address for the account
Creating /etc/nginx/sites-available/pejcci.rs.conf
Restarting nginx to apply changes
Creating vhosts proxy file for Nginx
Webserver is running, reloading configuration
Creating DNS zone file: /etc/bind/zones/pejcci.rs.zone
DNS service is running, adding the zone
Adding the newly created zone file to the DNS server
Checking and setting nginx service to automatically start on reboot
Starting service for the default PHP version 8.2
Checking and setting PHP service to automatically start on reboot
Checking and starting the ssl generation service
Starting Let'sEncrypt SSL generation in background
Domain pejcci.rs added successfully
```
  </TabItem>
</Tabs>

## Bulk add domains

To add several domains at once, click on 'Add Domain' and then on **Adding more than one domain?** next to the submit button. The form turns into a text area where you enter one domain per line:

```
<DOMAIN>|<USERNAME>|<DOCROOT>|<PHP_VERSION>
```

The docroot and PHP version are optional, and spaces can be used instead of `|`. For example:

```
mycoffeeshop.com|john
bakery.rs|john|/var/www/html/bakery/public
blog.bakery.rs|john|/var/www/html/bakery/blog|8.3
teashop.net stefan 8.4
```

- A docroot starts with `/` and a PHP version looks like `8.3`, so you can leave out either one, for example `domain.com|john|8.3`.
- A custom docroot requires an **Enterprise** license, with the same rules as the single [Add domain](#add-domain) form. Without a docroot the domain uses `/var/www/html/<DOMAIN>`.
- Empty lines and lines starting with `#` are skipped. Up to 500 domains can be added at once.

![Bulk add domains form with one domain per line](/img/openadmin-screenshots/domains/domains-bulk-add.png#gh-light-mode-only)
![Bulk add domains form with one domain per line](/img/openadmin-screenshots/domains/domains-bulk-add_dark.png#gh-dark-mode-only)

The list is checked when you leave the text area and again on the server before anything is added: every line with a problem is listed with its line number, along with users that don't exist or are suspended, and domains that appear twice. If any line is wrong, no domains are added.

When the list is valid, the domains are added one after another and the form shows the progress. When all of them are added the page reloads. If some fail (for example because the domain already exists on the server), the form lists each failed line with the error and the rest are still added.

Click **Adding just one domain?** to go back to the single domain form.

## Domain actions

Each row in the Domains table has links to its **DNS** zone and the owner's **Account**, and **More**, a menu with these options:

- **Open site**: opens the website in a new tab.
- **Edit DNS zone**: opens the [DNS zone editor](/docs/admin/domains/dns) for this domain. Only shown if the **dns** module is enabled.
- **Suspend domain** / **Unsuspend domain**, suspends the domain with a reason, see [Suspend a domain](#suspend-a-domain) below, or unsuspends it.
- **Manage SSL**: opens the SSL page for the domain. Not shown for suspended domains. When Caddy failed to get a certificate for the domain, the page shows the **Last certificate error** with the reason in plain words and the full error under **Error details**, next to the **View SSL logs** button.
- **Edit virtual host**: opens the VirtualHost config editor for the domain.
- **Edit &lt;webserver&gt; config** (for example *Edit apache config*): opens the webserver configuration file of the domain owner, the label follows the owner's webserver.
- **Edit Caddyfile**: opens the Caddy config editor for the domain.
- **View access log**: opens the domain's [access log](/docs/admin/domains/access-logs/).
- **Restrict to Cloudflare** / **Unrestrict from Cloudflare**, only lets visitors in through Cloudflare's proxy, other requests get a 403. Same as the **Cloudflare** bulk action. Domains can't be restricted while **Cloudflare IP ranges** are off in [Privacy](/docs/admin/settings/openpanel/#privacy).
- **Transfer to another user**: moves the domain and everything on it to another account, see [Transfer to another user](#transfer) below. Not shown for suspended domains.
- **Delete domain**: permanently deletes the domain, see [Delete domain](#delete-domain) below.

![More menu of a domain with Open site, Edit DNS zone, Manage SSL, Edit virtual host, Edit Apache config, Edit Caddyfile, Restrict to Cloudflare, Suspend domain and Delete domain](/img/openadmin-screenshots/domains/domains-actions.png#gh-light-mode-only)
![More menu of a domain with Open site, Edit DNS zone, Manage SSL, Edit virtual host, Edit Apache config, Edit Caddyfile, Restrict to Cloudflare, Suspend domain and Delete domain](/img/openadmin-screenshots/domains/domains-actions_dark.png#gh-dark-mode-only)

## Suspend a domain

Suspend the website, email or FTP of a domain, or any combination of them. The rest keeps working. To suspend a domain:

1. Click **More** next to the domain, then **Suspend domain**.
2. Check what to suspend, only **Website** is checked at first:
   - **Website**: visitors see the suspended page, and all containers the domain's vhost points to are stopped. PHP, the webserver, databases, caches and containers that another website uses keep running. A container that isn't in the vhost, like a background worker, isn't stopped.
   - **Email**: users can't log in to the domain's mailboxes or send email, and aliases and filters don't forward to other servers. New email still arrives, only email to an alias that just forwards is returned to the sender.
   - **FTP**: the FTP accounts of this domain can't log in.
3. For the website, pick a **Reason**. **Default suspended page** shows the [Suspended Website](/docs/admin/domains/file_templates/#suspended-website) page, the other options are the [suspension reasons](/docs/admin/domains/file_templates/#suspension-reasons) from **Domains > Domain templates**, such as *Copyright / DMCA Violation* or *Overdue Payment / Billing*.
4. Optionally enter a **Comment**, for example a ticket number. The user sees it in OpenPanel.
5. Click **Suspend domain**.

![Suspend domain dialog with the Website, Email and FTP checkboxes, the Reason dropdown, an optional comment for the user and the Suspend domain button](/img/openadmin-screenshots/domains/domains-suspend.png#gh-light-mode-only)
![Suspend domain dialog with the Website, Email and FTP checkboxes, the Reason dropdown, an optional comment for the user and the Suspend domain button](/img/openadmin-screenshots/domains/domains-suspend_dark.png#gh-dark-mode-only)

The row gets a red line on its left edge. With the **Status** column turned on in **Show columns**, it also says **Suspended by admin** with the reason below it:

![Domains list with one domain marked Suspended by admin and its reason Copyright / DMCA Violation below the badge](/img/openadmin-screenshots/domains/domains-suspended.png#gh-light-mode-only)
![Domains list with one domain marked Suspended by admin and its reason Copyright / DMCA Violation below the badge](/img/openadmin-screenshots/domains/domains-suspended_dark.png#gh-dark-mode-only)

A domain suspended by an Administrator is locked for the user. In OpenPanel the user sees **Suspended by admin** and the reason, and can't unsuspend, delete or edit the domain: changing its docroot, VirtualHost, redirect, SSL, Cloudflare setting or DNS zone is refused, from the panel and from the API, until an Administrator unsuspends it. The same goes for its WAF, bot control, PHP version, WordPress tools, Git and Dynamic DNS link. Users can still suspend and unsuspend their own domains, these show as **Suspended by user**. Suspending a domain the user already suspended turns it into an admin suspension.

Suspended email and FTP show in the **Status** column too, like **Email, FTP suspended**. The user can't turn them on again, add new email or FTP accounts for the domain, or delete the domain, but OpenPanel doesn't show that they're suspended.

To unsuspend, click **More** next to the domain, then **Unsuspend domain**. The domain's original configuration is put back, and email and FTP accounts work again with the same passwords.

From the terminal, use [`opencli domains-suspend`](/docs/opencli/domains/#suspend) with `--by=admin`, `--template=<reason>`, `--comment="..."` and `--only=web,mail,ftp`, and `opencli domains-unsuspend <domain> --by=admin`. Without `--by=admin` the suspension counts as the user's own.

## Transfer to another user {#transfer}

Moves a domain with its subdomains and everything on them to another user: files, databases with their users, application containers, cron jobs, redirects, WAF settings, SSL, DNS zone, email accounts and FTP accounts. Only for administrators.

1. Click **More** next to the domain, then **Transfer to another user**.
2. Pick an existing user, or **New user** with a username, password and plan. The new user gets the same webserver and database type.
3. Click **Show what moves**. It lists everything that moves, what to check first and what makes the transfer impossible, if anything does.
4. Click **Transfer domain**. It runs in the background, so you can leave the page. It's also in **Server > Tasks**.

Visitors wait for a moment while the last changes are copied. If anything fails before the switch, or a website that worked gives an error at the new user, everything goes back to the old user.

The old files and databases stay at the old user. When you see that everything works, click **Delete from source** on the same page. What another website, FTP account or cron job of the old user still uses is kept and listed. The domain can't be transferred again before this.

The IP blocker is set per user, so after the transfer the list of the new user is used.

### Interrupted transfer

If the server restarts or the process is killed during a transfer, it's sorted out automatically within a few minutes and you get a notification. The page of the transfer also has a button for it:

- **Delete the copies**: the websites work as before, only unfinished copies are left at the other user.
- **Put everything back**: the websites are down until they're back at the old user.
- **Move the rest**: the websites already work at the new user, but email, FTP, cron jobs or other settings are still at the old one.

What can't be transferred yet and how it works is in [`opencli domains-transfer`](/docs/opencli/domains/#transfer-a-domain).

## Delete domain

Domains can be deleted directly from OpenAdmin:

1. Click **More** next to the domain in the Domains table, then **Delete domain**.
2. A confirmation dialog lists what will be removed: VHost configuration files, Caddyfile entries, SSL certificates, and email accounts & redirects. Website files and the docroot directory are **not** deleted.
3. Type the domain name to confirm, then click **Delete domain**.

![Delete domain confirmation asking to type the domain name before deleting it permanently](/img/openadmin-screenshots/domains/domains-delete.png#gh-light-mode-only)
![Delete domain confirmation asking to type the domain name before deleting it permanently](/img/openadmin-screenshots/domains/domains-delete_dark.png#gh-dark-mode-only)

> Domains with attached websites cannot be deleted, remove all websites from Site Manager first. If the domain is added again later, default configurations are recreated.
