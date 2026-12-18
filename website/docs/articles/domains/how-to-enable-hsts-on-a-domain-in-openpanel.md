---
sidebar_label: "How to Enable HSTS on a Domain in OpenPanel"
---

# How to Enable HSTS on a Domain

HSTS ([HTTP Strict Transport Security](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Strict-Transport-Security)) tells browsers to open a domain only over HTTPS. Users can turn it on for their own domains, and administrators for any domain or for all of them.

OpenPanel sends this header for domains with HSTS on:

```bash
Strict-Transport-Security: max-age=2592000; preload
```

:::warning
Browsers remember HSTS for 30 days (`max-age=2592000`) after the last visit. If the SSL certificate stops working in that time, visitors can't open the website and can't skip the warning, so turn HSTS on only for domains with a working certificate.
:::

## As an End User

:::info
Available since OpenPanel 2.0.38, with the **SSL** feature enabled on your plan.
:::

1. Go to **OpenPanel > Domains**.
2. Open the **Actions** menu of the domain and click **Enable HSTS**.
3. Confirm.

A blue **HSTS** label appears in the **SSL** column. To turn it off, click **Disable HSTS** in the same menu.

If **Enable HSTS** is gray, the domain doesn't have a valid SSL certificate yet. Hover over it to see why, and check the certificate under [SSL](/docs/panel/domains/ssl). HSTS is not available for `.onion` domains.

For several domains at once, select them and use the **HSTS** [bulk action](/docs/panel/domains/domains#bulk-actions). Domains without a valid certificate are skipped.

## As an Administrator

1. Go to **OpenAdmin > Domains**.
2. Click **Show columns** and turn on **HTTP Strict Transport Security (HSTS)**, the column is hidden by default.
3. Use the toggle in the domain's row.

The toggle is gray while the domain is suspended or doesn't have a valid SSL certificate, hover over it to see why.

For several domains at once, select them and use the **HSTS** [bulk action](/docs/admin/domains/domains#bulk-actions). Domains without a valid certificate are not changed and are listed with the reason.

:::info
OpenAdmin checks the certificate since 2.0.38. On older versions, make sure the domain opens over HTTPS before you turn HSTS on.
:::

### From the Terminal

Use [`opencli domains-hsts`](/docs/opencli/domains#hsts).

Enable HSTS for a domain:
```bash
opencli domains-hsts example.com enable
```

Check if HSTS is on:
```bash
opencli domains-hsts example.com
```

Disable HSTS for a domain:
```bash
opencli domains-hsts example.com disable
```

Caddy is reloaded automatically. The command doesn't check the certificate, so make sure the domain opens over HTTPS first.

## For All Domains

Enable HSTS for all existing domains on the server:
```bash
for domain in $(opencli domains-all | grep -v '\.onion$'); do
  opencli domains-hsts "$domain" enable
done
```

Use `disable` instead of `enable` to turn it off for all of them.

### New domains

New domains are created from a template, so to have HSTS on from the start add it there:

1. Open `/etc/openpanel/caddy/templates/domain.conf`.
2. Add this right after the closing `}` of the `tls {` block:

```bash
  # HSTS
  header {
    Strict-Transport-Security "max-age=2592000; preload"
  }
```

Keep the `# HSTS` line, OpenPanel finds the header by it when HSTS is turned off for a domain. Domains that already exist are not changed.

## Check That It Works

```bash
curl -sI https://example.com | grep -i strict-transport-security
```
