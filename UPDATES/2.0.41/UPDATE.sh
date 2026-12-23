#!/bin/bash

# accounts could reach the DNS server of the system containers' networks, opencli blocks that with nft rules of its own
# and sentinel sets them again every 5 minutes and after a reboot, this only does it right away
if ! grep -aq openpanel_dns_guard /usr/local/opencli/opencli 2>/dev/null; then
    echo "opencli is too old to protect the DNS server of the system containers - run: opencli update --cli"
elif timeout 60 /usr/local/opencli/opencli sentinel --dns-guard </dev/null >/dev/null 2>&1 && nft list table inet openpanel_dns_guard >/dev/null 2>&1; then
    echo "Accounts can't reach the DNS server of the system containers anymore"
else
    echo "The DNS server of the system containers is not protected yet, sentinel tries again every 5 minutes: opencli sentinel --dns-guard"
fi

# Coraza 3.9 answers 400 to a request with more than 100 files, older versions had no limit; written in place, caddy mounts this one file
RULES="${RULES:-/etc/openpanel/caddy/coraza_rules.conf}"
if [ -s "$RULES" ] && ! grep -q '^[[:space:]]*SecUploadFileLimit' "$RULES"; then
    printf '\n# more files in one request than this get a 400, the default of 100 is too low for app uploads\nSecUploadFileLimit 1000\n' >> "$RULES"
fi

# OWASP CRS 4.32.0 closes ways around the rules, servers otherwise get it on the 1st of the month; it reloads caddy, sites stay up
if [ -d /etc/openpanel/caddy/coreruleset/.git ]; then
    if timeout 300 /usr/local/opencli/opencli waf update </dev/null >/tmp/waf-update-2.0.41.log 2>&1; then
        echo "WAF rules (OWASP CRS) updated"
        rm -f /tmp/waf-update-2.0.41.log
    else
        echo "WAF rules (OWASP CRS) could not be updated now, run: opencli waf update (details: /tmp/waf-update-2.0.41.log)"
    fi
fi

# connections waiting on a caddy that stops go to the one that replaces it instead of being reset, new servers have it from the installer
SYSCTL_CONF="${SYSCTL_CONF:-/etc/sysctl.d/90-openpanel.conf}"
if [ -e /proc/sys/net/ipv4/tcp_migrate_req ] && ! grep -qs '^[[:space:]]*net.ipv4.tcp_migrate_req' "$SYSCTL_CONF"; then
    printf '\n# connections waiting on a web server process that stops go to the one that replaces it instead of being reset, used by Caddy updates and reloads\nnet.ipv4.tcp_migrate_req = 1\n' >> "$SYSCTL_CONF"
    sysctl -qw net.ipv4.tcp_migrate_req=1 2>/dev/null || echo "Could not set net.ipv4.tcp_migrate_req, run: sysctl --system"
fi

# caddy-coraza with Coraza 3.9.0: a second caddy serves the websites while this one is replaced, caddy is left alone when that's not possible
if podman container exists caddy 2>/dev/null && [[ "$(podman inspect --format '{{.ImageName}}' caddy 2>/dev/null)" == *openpanel/caddy-coraza* ]]; then
    if ! timeout 900 /usr/local/opencli/opencli update --caddy --no-downtime </dev/null; then
        echo "Caddy still runs the old image. To update it, run when it suits you: opencli update --caddy"
        /usr/local/opencli/opencli sentinel --action=update \
            --title="Update caddy to use the new WAF version" \
            --message="Caddy could not be updated without downtime and still runs the old image. The new one has Coraza 3.9.0, which fixes security holes in the WAF (https://openpanel.com/docs/changelog/2.0.41/). When it suits you, run: opencli update --caddy. Websites can be unavailable for a few seconds, and the old image comes back by itself if the new one does not work." \
            --severity=warning >/dev/null 2>&1 || true
    fi
fi
