---
sidebar_label: "Domain for phpMyAdmin"
---

# How to Access phpMyAdmin on a Custom Domain

Domain set for OpenPanel interface is also used for phpMyAdmin access: 

- `https://`DOMAIN:`2053` is used for phpmyadmin access when panel domain is set and has an SSL
- `http://`IP:`8888` is used for phpmyadmin access when IP is set for panel access

## Port 8888

Since version 2.0.41, port `8888` is closed in the firewall (CSF) once `https://`DOMAIN:`2053` works, because `8888` isn't encrypted. It's opened again when the panel goes back to the IP address (`opencli domain ip`).

It stays open while the domain has no SSL certificate, or when port `2053` is closed in CSF.

To use `8888` next to the domain, add it back to `TCP_IN` in `/etc/csf/csf.conf` and run `csf -r`. Setting the panel domain again closes it.

## Login links

The **phpMyAdmin** button in OpenPanel opens a login link that works once and expires after a minute. If you see *This phpMyAdmin link has expired*, open phpMyAdmin again from OpenPanel.
