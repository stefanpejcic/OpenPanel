---
title: "How to Check Website Security: a Free Website Security Check, Step by Step"
description: "How to check if your website is secure: scan it for free for SSL/TLS problems, missing security headers, vulnerable WordPress plugins and JavaScript libraries, exposed files, open ports, SPF/DKIM/DMARC, blacklists and subdomain takeover, then fix each finding."
slug: how-to-check-website-security
authors: stefanpejcic
tags: [Security, Website security, Vulnerability scanner, SSL, WordPress, DMARC, Tutorial]
hide_table_of_contents: false
---

**Short answer:** to check your website's security, enter its address in a free outside-in scanner like the [OpenPanel Website Security Check](/security/audit/). In 5 to 20 seconds it looks at everything an attacker can see: the SSL certificate and TLS versions, security headers, outdated software and JavaScript libraries, exposed files like `.git` and `.env`, WordPress plugins with known vulnerabilities, malware and hidden spam links, a web application firewall, open database ports, SPF, DKIM and DMARC, Google Safe Browsing and spam blocklists, and subdomains that can be taken over. You get a score from 0 to 100 and a list of findings, each with what was seen and how to fix it.

This guide walks through a real report, explains each check, and shows how to fix what it finds, in OpenPanel and on any other server.

<!-- truncate -->

## Step 1: Scan the site

Open the [Website Security Check](/security/audit/), enter a domain, a page URL or an IP address and click **Check**. There's nothing to install and no sign-up. The check is passive: it only requests public pages and files, reads DNS records and opens a connection to a few well-known ports, like a browser, a search engine or a mail server would. Nothing is logged in to, submitted or changed.

While it runs, the page shows which checks are done:

![Website security check in progress for example.com, with a progress bar and a checklist of the checks that are done, running and waiting](/img/blog/website-security-check/scan-progress.png#gh-light-mode-only)
![Website security check in progress for example.com, with a progress bar and a checklist of the checks that are done, running and waiting](/img/blog/website-security-check/scan-progress_dark.png#gh-dark-mode-only)

## Step 2: Read the score and the summary

The report starts with an overall security score and the five findings to fix first:

![Security score of 25 (Poor) for example.com and a summary of 19 issues: 1 critical, 5 warnings and 13 info, with the most important findings listed](/img/blog/website-security-check/report-summary.png#gh-light-mode-only)
![Security score of 25 (Poor) for example.com and a summary of 19 issues: 1 critical, 5 warnings and 13 info, with the most important findings listed](/img/blog/website-security-check/report-summary_dark.png#gh-dark-mode-only)

The score works like Google PageSpeed: every finding takes points off 100. A **critical** finding costs 25 points, a **warning** 8, and all **info** findings together at most 10.

| Score | Rating | What it means |
|---|---|---|
| 90–100 | Good | Nothing urgent. Look at the warnings when you have time. |
| 50–89 | Needs work | Some real problems, usually headers, email or outdated software. |
| 0–49 | Poor | At least one critical problem, often a vulnerable plugin or an exposed file. Fix it today. |

The example site above scores 25 because of a single critical finding: a WordPress plugin with a known vulnerability rated 9.9 out of 10. The rest of the site is in fairly good shape, which the category scores show:

![Category scores for example.com: SSL & HTTPS 92, Security headers 92, Software 100, Exposed files 92, WordPress 65, Server & network 98, DNS & email 74, Performance 98, Reputation & domain 98](/img/blog/website-security-check/category-scores.png#gh-light-mode-only)
![Category scores for example.com: SSL & HTTPS 92, Security headers 92, Software 100, Exposed files 92, WordPress 65, Server & network 98, DNS & email 74, Performance 98, Reputation & domain 98](/img/blog/website-security-check/category-scores_dark.png#gh-dark-mode-only)

Click a category to jump to its findings. Every finding opens to show what it means, **What we saw** (the exact header, record, file or version), how it was checked, and how to fix it. Findings that OpenPanel handles carry a **Solved by OpenPanel** badge with a link to the setting.

Now let's go through what each category checks and how to fix the common findings.

## Step 3: Fix the findings

### Vulnerable WordPress plugins and themes

This is the most common critical finding. The scanner reads the version of WordPress core and of every plugin and theme the site loads publicly from their `readme.txt` and `style.css` files, and compares each one with the known vulnerabilities. Each vulnerability links to its CVE, Wordfence, Patchstack and WPScan entries and says which version fixes it:

![Critical finding: plugin gp-premium 2.2.0 has 3 known vulnerabilities, with CVSS scores 9.9, 6.4 and 6.1, the fixed versions, links to CVE, Wordfence, Patchstack and WPScan, and a table of every plugin and theme found with its version](/img/blog/website-security-check/wordpress-vulnerabilities.png#gh-light-mode-only)
![Critical finding: plugin gp-premium 2.2.0 has 3 known vulnerabilities, with CVSS scores 9.9, 6.4 and 6.1, the fixed versions, links to CVE, Wordfence, Patchstack and WPScan, and a table of every plugin and theme found with its version](/img/blog/website-security-check/wordpress-vulnerabilities_dark.png#gh-dark-mode-only)

**How to fix it:** update the plugin to at least the "Fixed in" version, or remove it if you don't use it.

In [OpenPanel](/), the [WordPress Manager](/docs/panel/applications/wordpress/#vulnerability-scan) runs the same vulnerability scan for every site on the account, and its **Updates** tab updates core, plugins and themes in one click and can turn on [automatic updates](/docs/panel/applications/wordpress/#updates), so the next vulnerable version doesn't sit there for weeks:

![WP Vulnerabilities section of the Security tab with the number of detected vulnerabilities, the last check time and the Scan for vulnerabilities button](/img/openpanel-screenshots/applications/wordpress-vulnerabilities.png#gh-light-mode-only)
![WP Vulnerabilities section of the Security tab with the number of detected vulnerabilities, the last check time and the Scan for vulnerabilities button](/img/openpanel-screenshots/applications/wordpress-vulnerabilities_dark.png#gh-dark-mode-only)

From the terminal, list the plugins that have an update with WP-CLI and update them:

```bash
wp plugin list --update=available
wp plugin update --all
```

The WordPress category also flags `xmlrpc.php` being reachable and usernames that can be discovered with `?author=1`. Both are one toggle in the WordPress Manager's [Security Measures](/docs/panel/applications/wordpress/#security-measures): **Block access to xmlrpc.php** and **Block Author Enumeration**.

It also opens `wp-login.php`. A login page that anyone can reach is normal, but together with an open `xmlrpc.php` and a public username, everything a password-guessing bot needs is there, and over plain http the password travels unencrypted. In the same Security Measures, **Mitigate Spam Logins and Comments** drops login attempts that don't come from your own site, and **Disable wp-admin** closes the dashboard while you don't need it.

### Outdated software and JavaScript libraries

The **Software** category compares the versions of the web server, PHP, Joomla, Drupal, Roundcube webmail and a public phpMyAdmin that the site reveals with their end-of-life dates, and checks the JavaScript libraries the page loads (jQuery, Bootstrap, Lodash, Moment.js and more) against the [Retire.js](https://github.com/RetireJS/retire.js) database of known vulnerabilities.

**How to fix it:** update the library, or the theme or plugin that bundles it. For PHP, move to a supported version. If you can't upgrade an old site yet, OpenPanel ships [security fixes for end-of-life PHP versions](/security/vulnerabilities/#php-backports), PHP 5.6 to 8.1 built from source with the fixes from the supported branches, so older sites keep getting patched while you work on the upgrade.

### SSL certificate and TLS versions

The **SSL & HTTPS** category checks that the certificate is valid, matches the domain, has a complete chain and isn't about to expire, that HTTP redirects to HTTPS, and which TLS versions the server accepts. It makes a separate TLS handshake for each version, so you see exactly what is enabled:

![Warning: outdated TLS 1.0 and TLS 1.1 is still enabled. A table shows TLS 1.0, 1.1, 1.2 and 1.3 accepted and RSA key exchange refused, with how to change it in Cloudflare](/img/blog/website-security-check/old-tls.png#gh-light-mode-only)
![Warning: outdated TLS 1.0 and TLS 1.1 is still enabled. A table shows TLS 1.0, 1.1, 1.2 and 1.3 accepted and RSA key exchange refused, with how to change it in Cloudflare](/img/blog/website-security-check/old-tls_dark.png#gh-dark-mode-only)

**How to fix it:** in OpenPanel, every domain gets a free Let's Encrypt certificate from [AutoSSL](/docs/panel/domains/ssl/#autossl) that is renewed automatically, and the Nginx [VirtualHost templates](/docs/admin/domains/vhost_templates/) only enable TLS 1.2 and TLS 1.3. If the site is behind Cloudflare, like the one above, the TLS versions are Cloudflare's setting: **SSL/TLS > Edge Certificates > Minimum TLS Version**, set it to TLS 1.2.

On other servers, set the protocols in the web server and reload it. In Nginx:

```nginx
ssl_protocols TLSv1.2 TLSv1.3;
```

In Apache:

```apache
SSLProtocol -all +TLSv1.2 +TLSv1.3
```

Check a version from the terminal. If the handshake fails, the version is off:

```bash
openssl s_client -connect example.com:443 -servername example.com -tls1_1 -cipher 'DEFAULT:@SECLEVEL=0' </dev/null
```

And the certificate's expiry date:

```bash
echo | openssl s_client -connect example.com:443 -servername example.com 2>/dev/null | openssl x509 -noout -dates
```

### Security headers

The **Security headers** category reads the response headers of the home page: `Strict-Transport-Security` (HSTS), `Content-Security-Policy` and how strict it is, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy`. It also checks that cookies are `Secure`, `HttpOnly` and `SameSite`, that CORS doesn't allow any origin with credentials, and that scripts loaded from CDNs use Subresource Integrity.

**How to fix it:** in OpenPanel, the administrator turns on [HSTS](/docs/admin/domains/domains/) for a domain, or for many domains at once from the bulk actions bar. On other servers, add the headers in the web server. In Nginx:

```nginx
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "SAMEORIGIN" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
```

See what a site sends with:

```bash
curl -sI https://example.com
```

Add `Content-Security-Policy` last and carefully: a policy that is too strict breaks scripts, and one with `unsafe-inline` everywhere doesn't protect much. Start with `Content-Security-Policy-Report-Only` and watch the browser console.

### Exposed files

The **Exposed files** category asks for files that should never be public and checks that the answer is really that file, not a "not found" page: `.git` and `.svn` folders, `.env`, `wp-config.php` backups, SQL dumps, `composer.json` and `package.json`, `.DS_Store`, `phpinfo()` pages, the Apache `server-status` page, debug pages of Laravel and Symfony, and phpMyAdmin.

**How to fix it:** delete the file, or block it. For WordPress sites in OpenPanel, the [Security Measures](/docs/panel/applications/wordpress/#security-measures) **Protect Environment Files** and **Protect Sensitive Files** block `.env`, `.htaccess`, backups and logs in every folder of the site.

On other servers, block hidden files in Nginx:

```nginx
location ~ /\.(?!well-known) {
    deny all;
}
```

And check a file from the terminal. Anything other than `403` or `404` needs a look:

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://example.com/.git/HEAD
curl -s -o /dev/null -w "%{http_code}\n" https://example.com/.env
```

### Email: SPF, DKIM, DMARC and mail server encryption

The **DNS & email** category checks the records that decide whether your emails reach the inbox and whether someone can send email in your name: SPF, DKIM (and the key size), DMARC, MTA-STS and TLS-RPT, the PTR record of the mail server, and whether the mail server offers STARTTLS with a valid certificate. It also checks CAA, DNSSEC and the nameservers.

![Warning: no DMARC record. What we saw: _dmarc (none). The OpenPanel Email Deliverability page creates SPF, DKIM and DMARC records for every domain](/img/blog/website-security-check/no-dmarc.png#gh-light-mode-only)
![Warning: no DMARC record. What we saw: _dmarc (none). The OpenPanel Email Deliverability page creates SPF, DKIM and DMARC records for every domain](/img/blog/website-security-check/no-dmarc_dark.png#gh-dark-mode-only)

**How to fix it:** in OpenPanel, SPF, DKIM and DMARC records are created for every domain, and the [Email Deliverability](/docs/panel/emails/email_deliverability/) page compares the live DNS with the expected records, one by one, so you see which record is missing or wrong:

![Email Deliverability details for a domain comparing the current and expected SPF, DKIM and DMARC records](/img/openpanel-screenshots/emails/deliverability-page.png#gh-light-mode-only)
![Email Deliverability details for a domain comparing the current and expected SPF, DKIM and DMARC records](/img/openpanel-screenshots/emails/deliverability-page_dark.png#gh-dark-mode-only)

If the domain's DNS is somewhere else, add the records there. A DMARC record that only collects reports, as a safe first step:

```text
_dmarc.example.com.  TXT  "v=DMARC1; p=none; rua=mailto:dmarc@example.com"
```

Once the reports show that all your mail passes SPF or DKIM, change `p=none` to `p=quarantine` and later `p=reject`. Check the records from the terminal:

```bash
dig +short TXT example.com | grep spf
dig +short TXT _dmarc.example.com
dig +short TXT default._domainkey.example.com
```

### Open ports

The **Server & network** category checks the ports that should not be open to the whole internet: MySQL, PostgreSQL, Redis, MongoDB and Memcached, and the login pages of hosting control panels. A panel login served over plain `http` or with cookies that miss the `Secure` flag is flagged too. An open database port is a target for password guessing and, for Redis and MongoDB without a password, for taking over the data.

**How to fix it:** close the port in the firewall, or allow it only from the addresses that need it. In OpenPanel, MySQL accepts connections from outside only after you turn on [Remote MySQL](/docs/panel/mysql/remote/), so leave it off unless an outside app needs it. On other servers with UFW:

```bash
sudo ufw deny 3306/tcp
sudo ufw allow from 203.0.113.10 to any port 3306 proto tcp
```

Check your own server with:

```bash
nmap -Pn -p 3306,5432,6379,11211,27017 example.com
```

If the site is behind Cloudflare, the scanner also looks for the real server's IP address. If it finds one that serves the site directly, attackers can skip Cloudflare's protection. In OpenPanel, [Cloudflare-only access](/docs/panel/domains/domains/#cloudflare-only-access) makes a domain answer only to Cloudflare's addresses.

### Blacklists, subdomain takeover and the domain

The **Reputation & domain** category checks that the site isn't flagged by **Google Safe Browsing** (which shows the red "Deceptive site ahead" page in Chrome) and that the server's IP isn't on spam blocklists. It also reads the domain's registration with RDAP, so you see when it expires and whether the transfer lock is on, and checks for `security.txt`.

The **subdomain takeover** check looks at subdomains found in public certificate logs that point with a CNAME to a service like GitHub Pages, Amazon S3, Azure or Heroku. If the account on that service was deleted but the DNS record stayed, anyone can claim the name and publish their own page on your subdomain.

**How to fix it:** for Safe Browsing, clean the site and request a review in Google Search Console. The WordPress Manager in OpenPanel shows the [Safe Browsing](/docs/panel/applications/wordpress/#safe-browsing) status of every site and can scan its files for malware. For a takeover, delete the CNAME record of the subdomain you no longer use:

```bash
dig +short CNAME blog.example.com
```

### Malware and SEO spam

Hacked sites rarely look hacked to their owners. The **Reputation** category reads the home page for obfuscated scripts (`eval(atob(...))`, long `String.fromCharCode` chains), crypto miners, code added after the closing `</html>` tag and hidden links with casino, pharma or loan keywords. It also loads the home page a second time as Googlebot: when Google gets a redirect or spam that visitors never see, the site is **cloaking**, a classic sign of a SEO spam infection that ends with the site removed from search results.

**How to fix it:** a finding here means the site's files or database are infected, so removing the visible script isn't enough. The OpenPanel [Malware Scanner](/docs/panel/security/malware-scanner/) scans the files of the account on demand, on a schedule or in real time a few seconds after a file changes, and moves what it finds to quarantine. After cleaning, change all passwords and update everything.

### Web application firewall

The scanner sends one harmless request with a typical SQL injection and XSS string in the URL, as the last request of the check. A firewall answers it with a block page or a challenge (Cloudflare, Sucuri, Imperva, AWS WAF and ModSecurity or Coraza are recognized), a site without one returns the normal page.

**How to fix it:** in OpenPanel, turn on the [Web Firewall](/docs/panel/security/waf/) for each domain or for all of them with one switch, pick how strict it is, and turn on the app profiles (WordPress and others) so the app isn't blocked by mistake.

### www, the bare server IP and AI crawlers

A few checks look at how the site answers under other names:

- **www and non-www:** the other name should exist, have a valid certificate and send visitors to the address the site uses with a 301 redirect. A certificate error on `www` is common when `www` points somewhere else, and visitors who type it get a browser warning. Every domain in OpenPanel answers on `www` with a certificate for both names, and one [redirect rule](/docs/articles/domains/redirect-http-https-www-domain/#www-to-non-www-or-non-www-to-www) picks the address.
- **The bare server IP:** opening the IP address without a domain should show an error or redirect to your site, not the web server's default page or another site on the same server.
- **robots.txt and AI crawlers:** a `Disallow: /` left over from a staging copy hides the site from Google and Bing. The report also lists which AI crawlers may read the site, the ones that train models (GPTBot, ClaudeBot, CCBot) and the ones that cite pages in AI answers (OAI-SearchBot, PerplexityBot). That part is your choice, not a problem: in OpenPanel [AI & bot control](/docs/panel/security/bot-control/) allows, rate-limits or blocks them per domain in the web server, which works even for bots that ignore `robots.txt`.

### Performance

Speed isn't security, but a slow site is often the first sign of a problem. The **Performance** category measures the time to first byte, whether HTML, CSS and JavaScript are compressed, HTTP/2 and HTTP/3, cache headers on static files and the weight of the home page. A slow time to first byte on WordPress is usually missing page caching, and in OpenPanel that is the [Cache](/docs/panel/applications/wordpress/#cache) tab of the WordPress Manager or [Varnish](/docs/panel/caching/varnish/).

## Step 4: Share the report and check again

The **Share** menu saves the report as a PDF, or creates a permanent link that anyone can open without running the scan again, handy for sending to your developer or hosting provider. Nothing is saved unless you create a link.

If the site's firewall bans the scanner partway through the check, the report says so and some results are missing. Look for the User-Agent `OpenPanel-SiteCheck` in the firewall log, lift the ban and check again; a report like that can't be shared.

![Share menu next to the address bar with Create share link and Save as PDF](/img/blog/website-security-check/share-menu.png#gh-light-mode-only)
![Share menu next to the address bar with Create share link and Save as PDF](/img/blog/website-security-check/share-menu_dark.png#gh-dark-mode-only)

Results are cached for an hour. After you fix the findings, check the site again to see the new score. It's worth checking every month and after every big change, like a new plugin, a new theme or moving to another server.

## What an outside scan can't find

A passive check only sees what's visible from the internet. It doesn't log in, fill forms, guess passwords or read the code, so it won't find a SQL injection in your own plugin, a weak admin password or malware that only shows up on pages other than the home page. Use it as a regular health check, and keep the other layers in place: updates, a [web application firewall](/docs/admin/security/waf/), malware scanning and backups.

## Frequently asked questions

### How do I check if a website is secure?

Look for the padlock and `https://` in the address bar, then scan the site with a free website security check. The padlock only tells you the connection is encrypted. The scan also checks for vulnerable software, exposed files, missing security headers, open ports and blacklists.

### Is it free to scan a website for vulnerabilities?

Yes. The [OpenPanel Website Security Check](/security/audit/) is free and needs no account. A site checked in the last hour is shown from cache.

### Can I scan a website I don't own?

The check is passive and only looks at public information, the same things any visitor, search engine or mail server sees, so it's fine for a quick look at a site you're about to buy from or work on. Active testing, like trying passwords or attacking forms, needs the owner's permission.

### How often should I check my website's security?

At least once a month, and after every change: a new plugin or theme, a WordPress update, a DNS change or a move to another server. New vulnerabilities in plugins are published every week.

### Why does my site score low when it works fine?

Most problems don't show to visitors. A plugin with a known vulnerability, an exposed `.env` file or a missing DMARC record don't break anything until someone uses them. One critical finding costs 25 points, so a single vulnerable plugin can take an otherwise good site below 50.

## Summary

To check your website's security, scan it from the outside, start with the critical findings, then the warnings, and scan again to see the score go up. Most sites need the same few fixes: update vulnerable plugins and libraries, turn off TLS 1.0 and 1.1, add the security headers, block exposed files, set SPF, DKIM and DMARC, and close database ports. For sites on PHP, [virtual patching](/blog/php-virtual-patching-with-snuffleupagus) stops web shells that get past the rest.

[Check your site now](/security/audit/), it takes about 10 seconds. With [OpenPanel](/), most of these fixes are already done by default or are one toggle away: AutoSSL, HSTS, WordPress vulnerability scans and automatic updates, security measures for WordPress, email records for every domain and a firewall that is on from the start.
