---
sidebar_position: 5
---

# Varnish

[Varnish](https://varnish-cache.org/) is a reverse caching proxy that acts as an HTTP accelerator, optimizing content-heavy dynamic websites and APIs.

![Varnish page with the service status and a per-domain toggle to enable the Varnish cache](/img/openpanel-screenshots/caching/varnish-page.png#gh-light-mode-only)
![Varnish page with the service status and a per-domain toggle to enable the Varnish cache](/img/openpanel-screenshots/caching/varnish-page_dark.png#gh-dark-mode-only)

Use **OpenPanel > Cache & search > Varnish** to manage the Varnish service, enable or disable it per domain, and view service logs.

---

## Status

Enable or disable the Varnish service globally.

- The current service status is displayed.  
- Click **Click to enable** or **Click to disable**. Disabling asks you to confirm first.

---

## Varnish Cache

While the service is running, real-time cache performance and efficiency metrics are displayed, including Hit Ratio, Hits, Misses, Pass, Requests, Backend Requests, Backend Failures and an overall Efficiency score.

---

## Domains

Control Varnish caching on a per-domain basis.

- Each domain has a toggle showing its current status.  
- Click the toggle to enable or disable Varnish caching for that specific domain.

---

## Container

While the service is running, real-time resource usage (CPU, memory, network and block I/O) is displayed. Click **Edit limits** to adjust the container's resource limits from the Containers page.

### Cache size

The cache gets 60% of the container's RAM limit, the rest is for Varnish itself:

| RAM limit | Cache size |
|---|---|
| 0.5 GB (default) | 307 MB |
| 1 GB | 614 MB |
| 2 GB | 1228 MB |

To get a bigger cache, raise the RAM limit with **Edit limits**. Varnish is restarted with the new size, which also empties the cache.

Before OpenPanel 2.0.36 the size was a fixed `VARNISH_SIZE` value in the `.env` file and didn't follow the RAM limit. That value is no longer used.

---

## Logs

Monitor Varnish activity and troubleshoot issues by viewing service logs.

- Click **View container log** to see the latest output of the service.
