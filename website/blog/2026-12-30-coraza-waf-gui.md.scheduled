---
title: "Coraza WAF GUI: Manage Rules, Domains and Logs from a Dashboard"
description: "Coraza is a library and has no web interface of its own. How to get a Coraza WAF dashboard with rules, modes per domain and readable logs, how to set up Coraza with Caddy by hand, and how to fix false positives."
slug: coraza-waf-gui
authors: stefanpejcic
tags: [Security, WAF, Coraza, Caddy, OpenPanel, Tutorial]
---

**Coraza doesn't come with a GUI.** It's a library that runs inside a web server such as Caddy, and you configure it in text files. To manage it from a dashboard you need software built around it. [OpenPanel](/) has one for hosting servers: Coraza with the OWASP rules, a mode for each domain, and logs where you can turn off a rule with one click.

This post shows what such a dashboard should do, and how to run Coraza with Caddy by hand if you only have one site.

<!-- truncate -->

## Which interfaces exist for Coraza?

- **OpenPanel Enterprise** manages Coraza for all websites on a hosting server, with separate access for the administrator and for each user.
- **[RuiQi](https://github.com/gitlayzer/RuiQi)** is a community project with a web panel for Coraza behind HAProxy. Coraza's own README lists it as experimental.
- **Log tools like [Wazuh](https://wazuh.com/blog/securing-web-applications-with-coraza-waf-and-wazuh/)** can read Coraza's logs and show them in a dashboard, but they don't change its rules.

For one website, configuration files are often enough. A dashboard starts to pay off with many domains, because every site has its own false positives.

## Coraza with a dashboard

OpenPanel uses Coraza inside Caddy, which receives the traffic for all websites on the server. The WAF is part of the [Enterprise edition](/enterprise/). Turn it on in **OpenAdmin > Security > Web firewall (Coraza)**, or with:

```bash
opencli waf enable
```

It downloads the [OWASP Core Rule Set](https://coreruleset.org/) (CRS), turns the firewall on for all domains and restarts the web server.

![Web Firewall Overview tab with the module status, domains per mode, active rule sets and recently stopped requests](/img/openadmin-screenshots/security/waf-page.png#gh-light-mode-only)
![Web Firewall Overview tab with the module status, domains per mode, active rule sets and recently stopped requests](/img/openadmin-screenshots/security/waf-page_dark.png#gh-dark-mode-only)

### A mode for each domain

The **Domains** tab lists every website with its mode:

- **Protect** blocks attacks.
- **Monitor only** writes them to the log and lets them through.
- **Off** doesn't check anything.

Start an important site in **Monitor only**, read its log for a few days, and then switch to **Protect**. The same from the terminal is `opencli waf domain example.com monitor`.

![Web Firewall Domains tab with the mode, level and disabled rules of each domain](/img/openadmin-screenshots/security/waf-domains.png#gh-light-mode-only)
![Web Firewall Domains tab with the mode, level and disabled rules of each domain](/img/openadmin-screenshots/security/waf-domains_dark.png#gh-dark-mode-only)

### Rules without editing files

The **Rules** tab turns whole rule sets on and off, such as the one for SQL injection. You can also turn off a single rule by its ID, for the whole server or for one domain. Users get [the same page for their own domains](/docs/panel/security/waf/), with three levels of protection and profiles for WordPress, Drupal, Nextcloud and other apps, which prevent the common false positives.

### Logs you can act on

The **Logs** tab shows which domains are attacked, which rules matched and from which IP addresses. If a rule blocks normal visitors, the button to disable it is in the same row.

![Table of triggered WAF rules with the kind of attack, the number of blocked requests and a button to disable the rule](/img/openadmin-screenshots/security/waf-logs-rules.png#gh-light-mode-only)
![Table of triggered WAF rules with the kind of attack, the number of blocked requests and a button to disable the rule](/img/openadmin-screenshots/security/waf-logs-rules_dark.png#gh-dark-mode-only)

The [WAF documentation](/docs/admin/security/waf/) describes every tab.

## Set up Coraza with Caddy by hand

Standard Caddy doesn't include Coraza, so you need to build it with the [coraza-caddy](https://github.com/corazawaf/coraza-caddy) module. This `Dockerfile` is enough:

```dockerfile
FROM docker.io/library/caddy:2-builder AS builder
RUN xcaddy build --with github.com/corazawaf/coraza-caddy/v2

FROM docker.io/library/caddy:2
COPY --from=builder /usr/bin/caddy /usr/bin/caddy
```

The module includes the OWASP rules, so there's nothing else to download. Save this as `Caddyfile`:

```caddy
{
	order coraza_waf first
}

:80 {
	coraza_waf {
		load_owasp_crs
		directives `
			Include @coraza.conf-recommended
			Include @crs-setup.conf.example
			Include @owasp_crs/*.conf
			SecRuleEngine On
		`
	}
	respond "hello"
}
```

Two lines are easy to miss. Without `order coraza_waf first` Caddy doesn't know when to run the module, and without `load_owasp_crs` it stops with `no such file or directory` for the paths that start with `@`.

Build it and start it:

```bash
docker build -t caddy-coraza .
docker run -d --name caddy-coraza -p 8080:80 \
  -v ./Caddyfile:/etc/caddy/Caddyfile:ro caddy-coraza
```

For a real site, replace `respond "hello"` with `reverse_proxy` to your application.

## Test that it blocks attacks

Send one normal request and two that look like attacks:

```bash
curl -s -o /dev/null -w '%{http_code}\n' "http://localhost:8080/"
curl -s -o /dev/null -w '%{http_code}\n' "http://localhost:8080/?id=1%27%20OR%20%271%27=%271"
curl -s -o /dev/null -w '%{http_code}\n' "http://localhost:8080/?file=../../../../etc/passwd"
```

Our test returned:

```
200
403
403
```

The SQL injection was caught by rule `942100`, and the path traversal by `930100`, `930110`, `930120` and `932160`.

## Fix a false positive

Sooner or later the WAF blocks something normal, like saving a post that has code in it. Don't turn off the whole firewall:

1. **Find the rule ID.** On your own setup it's in Caddy's log: `docker logs caddy-coraza 2>&1 | grep -o 'id \\"[0-9]*'`. In OpenAdmin it's in the **Logs** tab.
2. **Skip the 949 and 980 rules.** `949110` and `980170` appear with every blocked request, because they add up the score of the others. The cause is the other ID next to them.
3. **Turn off only that rule, only for that site.** In a Caddyfile add `SecRuleRemoveById 942100` after the `Include` lines. In OpenPanel use **Disable for domain**.

To only log and never block, set `SecRuleEngine DetectionOnly`. That's the same as **Monitor only**.

## FAQ

### Is Coraza the same as ModSecurity?

They're separate projects. Coraza is written in Go, ModSecurity in C++, but Coraza uses the same rule language and works with the OWASP Core Rule Set, so most ModSecurity rules can be reused.

### Does Coraza work with Nginx?

There's no simple module for Nginx like the one for Caddy. The usual way is to put Caddy with Coraza in front of Nginx. That's how OpenPanel does it, so the WAF works for sites on Nginx, Apache, OpenResty and OpenLiteSpeed.

### Does a WAF replace updates?

No. It blocks known kinds of attacks and gives you time, but the vulnerable plugin still has to be updated. For PHP sites, [virtual patching with Snuffleupagus](/blog/php-virtual-patching-with-snuffleupagus) adds a second layer inside PHP.

## Summary

Coraza itself has no interface. For one site, a Caddyfile with the OWASP rules works well and takes a few minutes. For a server with many websites, [OpenPanel](/features/security/) gives you a dashboard with a mode for each domain, rule exceptions and logs, and lets every user manage their own sites.
