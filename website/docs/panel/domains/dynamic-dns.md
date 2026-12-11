---
sidebar_position: 4
---

# Dynamic DNS


Keep your DNS records automatically in sync with changing IP addresses using a secure token URL.

---

## Overview

Dynamic DNS lets you point a subdomain (e.g. `home.yourdomain.com`) to a device whose IP address changes over time, such as a home server or router. Instead of manually updating the record, you call a unique URL and the DNS record updates instantly.

## How It Works

1. Create a Dynamic DNS entry for a subdomain you own.
2. You receive a unique **update URL** containing a secret token.
3. Whenever your IP changes, make a simple HTTP GET request to that URL: from a cron job, router, or any HTTP client.
4. The DNS A record is updated to the caller's IP address automatically.

## Creating an Entry

1. Go to **Domains > Dynamic DNS**.
2. Click **New host**.
3. Fill in the **New Dynamic DNS host** form:

   | Field | Description |
   |---|---|
   | **Domain** | The base domain you own (e.g. `yourdomain.com`) |
   | **Subdomain** | The subdomain to update (e.g. `home`), letters, numbers, and hyphens only |
   | **Initial IP** (optional) | Starting IPv4 address. Left empty it starts as `0.0.0.0`, and the first call to the update URL replaces it |

4. Click **Create host**. The host appears in the table with its **Type**, **Current IP** and **Last update** (*Waiting for first call* until the device calls the URL).

![Add Entry form for a new Dynamic DNS record with the domain, subdomain and initial IP fields](/img/openpanel-screenshots/domains/dynamic-dns_create-form.png#gh-light-mode-only)
![Add Entry form for a new Dynamic DNS record with the domain, subdomain and initial IP fields](/img/openpanel-screenshots/domains/dynamic-dns_create-form_dark.png#gh-dark-mode-only)

## Updating Your IP

Make a plain HTTP GET request to your update URL:

```
https://OPENPANEL_URL:2083/dynamic-dns/update?token=YOUR_TOKEN
```

The record is updated to the **IP address of the machine making the request**.

Example curl request:
```bash
curl -4 "https://OPENPANEL_URL:2083/dynamic-dns/update?token=YOUR_TOKEN"
```

Example response:
```json
{
  "status": "updated",
  "host": "home.yourdomain.com",
  "ip": "203.0.113.42",
  "updated": "2025-06-07T14:32:00Z"
}
```

## Managing Hosts

![Dynamic DNS page listing entries with their subdomain, record type, IP, TTL and update URL](/img/openpanel-screenshots/domains/dynamic-dns-list.png#gh-light-mode-only)
![Dynamic DNS page listing entries with their subdomain, record type, IP, TTL and update URL](/img/openpanel-screenshots/domains/dynamic-dns-list_dark.png#gh-dark-mode-only)

The icons in a host's **Actions** column let you:

- **Copy update URL**: copies the host's update URL.
- **Set up a device**: shows ready-to-use examples with the URL filled in, a **Cron job** line that calls it every 5 minutes, and the settings for a **Router / NAS** (hostname, an empty username and password, the URL). The token is hidden until you click **Show token**.
- **Edit**: change the subdomain or set the IP address by hand. The update URL stays the same.
- **New token**: creates a new update token. The current update URL stops working right away, so put the new one on every device that updates this host.
- **Delete**: after you confirm with **Delete host**, removes the DNS record and invalidates the update token. This cannot be undone.

## Notes

- All Dynamic DNS records have a fixed TTL of **300 seconds** (5 minutes).
- Records are **A records** (IPv4) only.
- The update endpoint requires no authentication so keep your token private.
- The update URL can be called up to 30 times a minute from the same IP address.
- If you suspect a token has been compromised, click **New token** on the host.

## Troubleshooting

### The IP isn't updating

Confirm the GET request returns a `200` response. A `404` (*Invalid token*) means the token is wrong, was replaced with **New token**, or the host was deleted. A `400` means the token parameter is missing (*Missing token*) or the call came over IPv6 (*IPv4 address required*): add `-4` to `curl` so the call goes over IPv4. A `429` (*Too many requests*) means the URL was called more than 30 times in a minute.

### The wrong IP is being recorded

The record is set to the public IP address the request comes from. If the request goes through a proxy or VPN, that's the proxy's address. Make the update request from a machine inside the network you want the hostname to follow, or configure your router to call the URL directly.

### DNS changes aren't propagating
The TTL is 300 seconds. Allow up to 5 minutes for resolvers to pick up the new record after an update.
