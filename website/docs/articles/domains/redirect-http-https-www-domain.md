---
sidebar_label: "Redirects: HTTPS, www, Domain"
description: "How to redirect HTTP to HTTPS, www to non-www (or the reverse), and one domain to another in OpenPanel, including keeping the URL path and choosing 301 vs 302 redirects."
---

# How to Redirect HTTP to HTTPS, www to non-www, or One Domain to Another

This guide covers the three most common redirects and how each one works in OpenPanel:

| Redirect | How |
|---|---|
| **HTTP → HTTPS** | Set in the website (WordPress does it by itself), or for all domains by the server admin |
| **www ↔ non-www** | `www` works automatically - choose one version with a redirect rule |
| **Domain → another domain** | The **Redirects** feature on the Domains page |

---

## HTTP to HTTPS

When you add a domain, OpenPanel requests a free **Let's Encrypt** SSL certificate for it automatically, so the site works on both `http://` and `https://`.

OpenPanel does **not** redirect HTTP to HTTPS by default. Each domain has both an `http://` and an `https://` site in the proxy, and the website decides where visitors go.

:::info Why it's not forced
If the certificate can't be issued, a forced redirect sends visitors to an HTTPS page that doesn't load, where they'd otherwise still see the site over HTTP. This can happen when DNS doesn't point to the server yet, a CAA record blocks Let's Encrypt, or the [rate limit](/docs/articles/domains/lets-encrypt-rate-limits-renewal-failures/) is hit.
:::

Before adding a redirect, open `https://example.com` and check that the certificate works. If it doesn't, see [SSL troubleshooting](/docs/articles/domains/ssl-troubleshooting-guide/).

### In the website

Most applications already redirect to HTTPS. **WordPress** installed on an `https://` URL redirects HTTP to HTTPS by itself, using the address in **Settings → General → Site Address (URL)**. Joomla, Drupal, PrestaShop and others have a similar setting.

For other sites, add a rule for your web server.

**Apache / OpenLiteSpeed** (`.htaccess` in the website's folder):

```apache
RewriteEngine On
RewriteCond %{HTTP:X-Forwarded-Proto} =http
RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
```

Check `X-Forwarded-Proto` rather than `%{HTTPS}`. Requests reach your web server through the proxy, so depending on your setup (for example with Varnish), `%{HTTPS}` can be off for HTTPS visitors too and cause a redirect loop.

**Nginx / OpenResty:** `.htaccess` files are ignored. Add the rule to the domain's `server` block in **Domains → Edit VHosts File** ([Edit VHosts](/docs/panel/webserver/vhosts/), Enterprise):

```nginx
if ($http_x_forwarded_proto = "http") {
    return 301 https://$host$request_uri;
}
```

### For all domains on the server (admin)

To redirect every domain to HTTPS at the proxy, remove the `http://` block from the domain template. Without that block, Caddy redirects HTTP to HTTPS automatically, and certificates are still issued and renewed as before.

1. **New domains:** edit `/etc/openpanel/caddy/templates/domain.conf` and delete the whole block that starts with:

   ```
   http://<DOMAIN_NAME>, http://www.<DOMAIN_NAME> {
   ```

   down to its closing `}`, just above the `# HTTPS block` comment.

2. **Existing domains:** the template is only used when a domain is added. Remove the same block from each domain's `/etc/openpanel/caddy/domains/<domain>.conf`. For all domains at once:

   ```bash
   cd /etc/openpanel/caddy/domains
   for f in *.conf; do
     [ -L "$f" ] && continue
     cp "$f" "/root/$f.bak"
     awk '/^http:\/\//{skip=1} skip{if(/^}/)skip=0; next} 1' "/root/$f.bak" > "$f"
   done
   ```

   This keeps a copy of each file in `/root/` first.

3. Reload Caddy:

   ```bash
   podman exec caddy caddy reload --config /etc/caddy/Caddyfile
   ```

To undo it, put the block back (or restore the `.bak` copies) and reload Caddy again.

To tell browsers to *always* use HTTPS, even before the first redirect, enable [HSTS](/docs/articles/domains/how-to-enable-hsts-on-a-domain-in-openpanel/).

---

## www to non-www (or non-www to www)

Every domain you add in OpenPanel automatically:

- gets a `www` DNS record (a `CNAME` to the main domain) in its DNS zone,
- answers on both `example.com` and `www.example.com`,
- gets an SSL certificate for both.

So `www` works out of the box, **as long as `www` points to the server**. If your DNS is hosted elsewhere (Cloudflare, your registrar), add the record there:

```
www    CNAME    example.com.
```

Both versions show the same site. For SEO it's better to choose one and redirect the other to it:

### WordPress and most CMSs

WordPress redirects automatically to the address set in **Settings → General → Site Address (URL)**. Set it to `https://example.com` or `https://www.example.com` - no other rules needed. Joomla, Drupal and others have similar settings.

### Apache / OpenLiteSpeed (`.htaccess`)

Redirect `www` to non-www:

```apache
RewriteEngine On
RewriteCond %{HTTP_HOST} ^www\.(.+)$ [NC]
RewriteRule ^ https://%1%{REQUEST_URI} [L,R=301]
```

Redirect non-www to `www`:

```apache
RewriteEngine On
RewriteCond %{HTTP_HOST} !^www\. [NC]
RewriteRule ^ https://www.%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
```

### Nginx / OpenResty

`.htaccess` files are ignored by Nginx. Add the rule at the top of the domain's `server` blocks in **Domains → Edit VHosts File** ([Edit VHosts](/docs/panel/webserver/vhosts/), Enterprise):

```nginx
if ($host = www.example.com) {
    return 301 https://example.com$request_uri;
}
```

Not sure which web server you use? See [switching the web server](/docs/articles/containers/how-to-set-nginx-apache-varnish-per-user-in-openpanel/).

---

## Redirect a Domain to Another Domain or URL

Use the **Redirects** feature to send all traffic for a domain somewhere else - for example after a rebrand, or to point extra domains (`example.net`, `example.org`) to your main site.

1. Go to **OpenPanel → Domains**.
2. Click **Redirect** next to the domain.
3. Enter the destination URL, starting with `http://` or `https://`.
4. Choose the **Type** and **Options** (see below), and save.

The redirect is applied by the proxy **before** the request reaches your web server, so it works even if the domain has no website files. While the redirect is on, the website on that domain isn't reachable, but email and other services keep working.

:::info
The **Domain Redirects** feature is part of **OpenPanel Enterprise** and must be enabled for your plan. See [Redirects](/docs/panel/domains/redirects/).
:::

### Keep the page path

By default every page redirects to the exact URL you entered - `old.com/blog/post` goes to `https://new.com`. To send each page to the same path on the new address, turn on **Keep the path**. Now `old.com/blog/post?id=1` redirects to `https://new.com/blog/post?id=1`.

### Only the bare domain

**Also redirect www** is on by default, so both `example.net` and `www.example.net` redirect. Turn it off to redirect only `example.net` while `www.example.net` keeps serving the website.

### 301 vs 302

Under **Type**, choose:

- **Temporary (302)** - nothing is remembered, so you can change or remove the redirect any time. Good for parked and extra domains.
- **Permanent (301)** - browsers and search engines remember it. Use it when you **move a site for good** and want search engines to transfer rankings to the new domain.

After a permanent move, add the new domain in Google Search Console and use its **Change of address** tool.

### Remove a redirect

On the Domains page, click **Redirect** next to the domain and choose **Delete** to remove the rule.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `ERR_TOO_MANY_REDIRECTS` | Two rules redirect back and forth - often an `.htaccess` HTTPS rule using `%{HTTPS}`, or Cloudflare set to *Flexible*. See [Cloudflare with OpenPanel](/docs/articles/domains/cloudflare-with-openpanel/). |
| `www` shows "site can't be reached" | The `www` DNS record is missing or points elsewhere. |
| Certificate error on `www` | `www` didn't resolve to the server when the certificate was requested. Fix DNS, then wait a few minutes - the certificate is requested again on the next visit. |
| Redirect not working after changing it | Browsers cache 301 redirects. Test in a private window or with `curl -I https://example.com`. |

---

## Related

- [Add a subdomain, addon or parked domain](/docs/articles/domains/subdomain-addon-parked-domain/)
- [Why does my domain show the default page?](/docs/articles/domains/domain-shows-default-page/)
- [Custom SSL certificates](/docs/articles/domains/install-custom-ssl-certificate/)
