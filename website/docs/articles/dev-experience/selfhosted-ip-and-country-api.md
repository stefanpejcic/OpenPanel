---
sidebar_label: "IP & Country API"
---

# How to Self-Host the Public IP and Country Lookup

OpenPanel uses two small online services:

| Setting | What for | Default |
|---|---|---|
| `public_ip_url` | The server asks for its own public IP address, for example for the DNS records of a new domain. | `https://ip.openpanel.com` |
| `country_url` | The country of an IP address, for the login history, the flag on the dashboard, and login notifications. | `https://ip.openpanel.com/countrycode/` |

You can use your own service, or another provider, for either of them.

## Set your own service

In [**OpenAdmin > Settings > OpenPanel > Privacy**](/docs/admin/settings/openpanel/#privacy) enter the address under **Public IP lookup** or **Country lookup**, or run:

```bash
opencli config update public_ip_url "https://ip.example.com"
opencli config update country_url "https://ip.example.com/countrycode/"
```

The addresses must start with `http://` or `https://`. Set them back to the defaults above to use our service again.

OpenPanel runs in a container, so `localhost` and `127.0.0.1` don't reach a service on the same server. Use a domain or an IP address that the container can reach.

## What the services must return

**Public IP service**: status `200` and only the IP address of whoever asks, as plain text. The server asks over IPv4.

```
203.0.113.10
```

**Country lookup service**: status `200` and the two-letter country code, as JSON in `country`, `country_code` or `countryCode`, or as plain text.

```json
{"ip":"203.0.113.10","country":"DE"}
```

The IP address is added to the end of the address you set. If your service expects it somewhere else, write `{ip}` in its place:

```bash
opencli config update country_url "https://geo.example.com/{ip}/country"
```

## Example

With Nginx, this is a complete public IP service:

```nginx
server {
    listen 80;
    server_name ip.example.com;
    default_type text/plain;
    return 200 "$remote_addr\n";
}
```

For the country lookup you can host [country.is](https://github.com/lineofflight/country), which returns the same format.

## If your service doesn't answer

A service has 1 second to answer. If the setting is empty or not valid, or the service is slow or returns an error, OpenPanel asks the next one:

1. the service you set
2. `ip.openpanel.com`
3. `ifconfig.me` for the public IP, `api.country.is` for the country

If none of them knows the country, `UNKNOWN` is saved. Private addresses, like `192.168.1.10`, are never sent to any of these services.

## Turn it off

To use no service at all, turn off **Public IP lookup** or **Country lookup** in [OpenAdmin > Settings > OpenPanel > Privacy](/docs/admin/settings/openpanel/#privacy). See [all outside services](/docs/articles/security/outside-services/).
