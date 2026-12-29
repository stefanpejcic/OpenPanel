---
sidebar_position: 2
---

# Add new domain

To add a new domain, simply enter the domain name and click **Add domain**:

![New Domain form with the domain name and document root fields](/img/openpanel-screenshots/domains/new-form.png#gh-light-mode-only)
![New Domain form with the domain name and document root fields](/img/openpanel-screenshots/domains/new-form_dark.png#gh-dark-mode-only)

Optionally, you can specify a custom **Document root (folder)** - the folder where website files will be stored. It can be changed only when the docroot feature is enabled on your plan.

While the domain is being added, the **Add domain** button shows *Adding...* and a notice asks you to wait. When it's done you see *Domain name &lt;domain&gt; added successfully.* and the form is cleared for the next domain.

OpenPanel also writes a detailed log of every step, but it's hidden by default. Click **Show details** at the top right of the page to see it, and **Hide details** to close it again. Your browser remembers the choice, so if you leave the log open it's shown the next time you add a domain.

If something goes wrong, the log opens by itself, a notice says *Error adding domain name &lt;domain&gt;*, and the button changes to **Retry**. The log also opens by itself when a step only finished with a warning.

Example log:

```bash
Using document root: /var/www/html/another-website
Checking if domain already exists on the server
Checking domain against system domains list
Adding another.com to the domains database
Purging cached list of domains for the account
Creating document root directory /var/www/html/another-website
Checking webserver configuration
Checking IPv4 address for the account
Starting apache container..
Creating another.com.conf
Creating vhosts proxy file for Caddy with ModSecurity OWASP Coreruleset
Caddy is running, validating new domain configuration
Domain successfully added and Caddy reloaded.
Creating DNS zone file with A records: /etc/bind/zones/another.com.zone
DNS service is running, adding the zone
Adding the newly created zone file to the DNS server
Starting container for the default PHP version 8.4
Domain another.com added successfully
```

Because OpenPanel starts services on demand to conserve resources, adding your first domain may take slightly longer - it will start the necessary webserver and PHP containers.
Subsequent domains will be added much faster.

See also: [Add a subdomain, addon or parked domain](/docs/articles/domains/subdomain-addon-parked-domain/)
