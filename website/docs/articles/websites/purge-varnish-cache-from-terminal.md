---
sidebar_label: "Purging Varnish Cache"
---

# How to Purge the Varnish Cache from the Terminal

Varnish is available on OpenPanel Enterprise. If Varnish is enabled for a website, its cache can be purged with `curl` from inside the account (a cron job, the website itself or a WordPress plugin), or emptied completely by restarting the Varnish container.

## Purge from Terminal

You can purge cache entries manually using the `curl` command.

### Purge a Specific URL

This removes a single cached object (for a specific page, image, or file):
```bash
curl -X PURGE -H "Host: example.com" http://example.com/wp-content/uploads/test.jpg
```

### Purge a Specific Website

This removes **all cached objects** for one website (domain):
```
curl -X PURGE -H "Host: example.com" -H "X-Purge-Method: regex" http://example.com/.*
```

### Purge All Websites

There is no single purge request for every domain: run the regex purge above once per domain, or restart Varnish, which empties its whole cache. Restart it from **OpenPanel > Containers** (the `varnish` container), or as root:

```bash
opencli podman USERNAME restart varnish
```

## Purge from Crons

To purge cache from a cronjob, simply use the above `curl` commands and make sure to use varnish/webserver or php for container when creating Crons on OpenPanel.

## Purge from WordPress

To purge a cache for a WordPress website, use the [CLP Varnish Cache plugin](https://wordpress.org/plugins/clp-varnish-cache/)

To configure the plugin:
1. Login to wp-admin and go to **Settings → CLP Varnish Cache**.
2. Set **varnish** as 'Varnish Server'then **Enable** again.

To purge cache using the plugin:
1. Login to wp-admin and go to **Settings → CLP Varnish Cache**.
2. Click on **Purge Entire Cache** button.

---
### Notes

* The `Host` header is required because Varnish stores cache separately for each domain name.
* The `X-Purge-Method: regex` header allows purging multiple URLs using pattern matching.
* Purge requests must come from the account itself (localhost or one of its containers); Varnish answers `405 PURGE not allowed` to any other address.
