---
title: "CrowdSec with Caddy: Setup with Docker and on a Hosting Server"
description: "Set up CrowdSec with Caddy in Docker: the bouncer module, the Caddyfile, log acquisition and a ban you can test. Plus the firewall bouncer for servers with many websites, and the mistakes that make bans not work."
slug: crowdsec-with-caddy
authors: stefanpejcic
tags: [Security, CrowdSec, Caddy, Docker, OpenPanel, Tutorial]
---

CrowdSec needs two things to protect Caddy: it has to **read Caddy's access log** to find attackers, and it needs a **bouncer** that blocks them. The bouncer can be a module inside Caddy, or it can work in the server's firewall. For one Caddy in Docker the module is simpler. For a server with many websites the firewall is better, because banned addresses never reach the web server.

This guide has a working setup for both, and a test that shows the ban really works.

<!-- truncate -->

## Module or firewall?

| | Caddy module | Firewall bouncer |
|---|---|---|
| Blocks | HTTP requests to Caddy | All traffic from the IP, SSH too |
| Visitor gets | A `403` page | No answer |
| Custom Caddy build | Yes | No |
| Sites behind Cloudflare | Works, if Caddy knows the real visitor IP | Doesn't work, the connection comes from Cloudflare |

## On a hosting server: one click

[OpenPanel](/) uses Caddy in front of all websites, and installs CrowdSec with the firewall bouncer. Open **OpenAdmin > Security > CrowdSec** and click **Install**, or run:

```bash
opencli crowdsec install
```

It takes a minute or two and sets up everything that the rest of this guide does by hand:

- the access logs of all domains and the SSH log, and new domains when they are added,
- the rules for Caddy, common HTTP attacks, known vulnerabilities and WordPress,
- an allowlist with the server's own addresses, the CSF allow list and the login whitelist, so you don't lock yourself out.

```bash
opencli crowdsec status
```

```
CrowdSec 1.8.2 is running.
Firewall bouncer is running.
Sharing is on.
Blocked IPs: 4 found on this server, 15046 from CrowdSec blocklists.
```

On the page you can see who is banned and why, ban an address yourself or unblock one. It works next to the CSF firewall and doesn't change its rules. See the [CrowdSec documentation](/docs/admin/security/crowdsec/).

## With Docker: Caddy and the CrowdSec bouncer

For your own Caddy you need five files in one folder.

**1. `Dockerfile`**, because the bouncer is a [module](https://github.com/hslatman/caddy-crowdsec-bouncer) that has to be built into Caddy:

```dockerfile
FROM docker.io/library/caddy:2-builder AS builder
RUN xcaddy build --with github.com/hslatman/caddy-crowdsec-bouncer/http

FROM docker.io/library/caddy:2
COPY --from=builder /usr/bin/caddy /usr/bin/caddy
```

**2. `Caddyfile`**:

```caddy
{
	order crowdsec first
	crowdsec {
		api_url http://crowdsec:8080
		api_key {$CROWDSEC_API_KEY}
		ticker_interval 15s
	}
}

:80 {
	crowdsec
	log {
		output file /var/log/caddy/access.log
	}
	respond "hello"
}
```

The `crowdsec` line inside the site turns the blocking on. A site without it isn't protected. For a real site, replace `respond` with `reverse_proxy`.

**3. `crowdsec/acquis.yaml`** tells CrowdSec which logs to read:

```yaml
filenames:
  - /var/log/caddy/*.log
labels:
  type: caddy
```

**4. `compose.yml`**. Both containers share the volume with the logs:

```yaml
services:
  caddy:
    build: .
    ports:
      - "80:80"
    environment:
      CROWDSEC_API_KEY: ${CROWDSEC_API_KEY}
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy_logs:/var/log/caddy
    restart: unless-stopped

  crowdsec:
    image: docker.io/crowdsecurity/crowdsec:latest
    environment:
      COLLECTIONS: crowdsecurity/caddy crowdsecurity/http-cve
      BOUNCER_KEY_caddy: ${CROWDSEC_API_KEY}
    volumes:
      - ./crowdsec/acquis.yaml:/etc/crowdsec/acquis.yaml:ro
      - crowdsec_db:/var/lib/crowdsec/data
      - caddy_logs:/var/log/caddy:ro
    restart: unless-stopped

volumes:
  caddy_logs:
  crowdsec_db:
```

**5. `.env`** with a random key. `BOUNCER_KEY_caddy` registers it in CrowdSec, so you don't have to run `cscli bouncers add`:

```bash
echo "CROWDSEC_API_KEY=$(openssl rand -hex 32)" > .env
docker compose up -d --build
```

In the first seconds Caddy logs `connection refused` for CrowdSec's address. That's normal, it tries again until CrowdSec has started. If you publish HTTPS too, add port 443 and a volume for `/data`, where Caddy keeps the certificates.

## Check that it works

**Is the bouncer connected?** It should be in the list, with a time under *Last API pull*:

```bash
docker compose exec crowdsec cscli bouncers list
```

**Does CrowdSec read the logs?** Open the site a few times, then look at *Lines parsed*:

```bash
docker compose exec crowdsec cscli metrics show acquisition
```

**Does a ban work?** Ban an address that you can test from, for example your phone's, for 5 minutes:

```bash
docker compose exec crowdsec cscli decisions add --ip 203.0.113.5 --duration 5m --reason test
```

With `ticker_interval 15s` the site returned `403` within 20 seconds in our test, and `200` again after we deleted the ban:

```bash
docker compose exec crowdsec cscli decisions delete --ip 203.0.113.5
```

## When CrowdSec doesn't ban anyone

- **You test from a private address.** CrowdSec ignores `192.168.x.x`, `10.x.x.x` and similar addresses. We sent 40 requests for missing files from one, and all of them were counted under *Lines whitelisted*, without a ban. Test from outside your network.
- **Every visitor has the same IP.** If Caddy is behind Cloudflare or another proxy, set `trusted_proxies` in the Caddyfile so it reads the real address. Otherwise CrowdSec can ban the proxy, and all visitors with it.
- **Caddy doesn't write a log.** Caddy has no access log until you add `log` to the site.
- **The community blocklist is empty.** On a new installation it can take several hours until the first list arrives. Attackers seen in your own logs are banned in the meantime.

## FAQ

### Is CrowdSec free?

The engine, the bouncers and the community blocklist are free. In return, your server reports the addresses it bans. You can turn this off, in OpenPanel with `opencli crowdsec sharing off`.

### CrowdSec or Fail2Ban?

Fail2Ban only looks at the logs of your server. CrowdSec does that too, and also blocks addresses that attacked other servers before they get to yours.

### Do I still need a WAF?

They do different jobs. CrowdSec blocks an **address** because of what it did, a WAF blocks a **request** because of what's in it, also when it's the first one from that address. See [Coraza WAF with a dashboard](/blog/coraza-waf-gui).

### Can one Caddy have both CrowdSec and Coraza?

Both are modules for the same build, but when we tried on December 24, 2026, building the newest versions of the two together failed on a conflict between their dependencies. Each one alone worked. With the firewall bouncer there's no conflict, because CrowdSec isn't inside Caddy. That's the setup OpenPanel uses.

### Does CrowdSec stop AI crawlers?

Not the ones that behave like normal visitors. For those, [block or rate-limit AI bots](/blog/block-ai-bots-nginx-apache-wordpress) by their name.

## Summary

For one Caddy in Docker, build it with the CrowdSec module, share the log volume and test with a manual ban. For a server with many websites, use the firewall bouncer. On [OpenPanel](/features/security/) that is one click, and new domains are added to it by themselves.
