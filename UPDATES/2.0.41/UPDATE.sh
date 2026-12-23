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

# caddy-coraza with Coraza 3.9.0: pulled now, but caddy is not restarted here, that drops connections, so the admin gets a notification
CADDY_IMAGE_REF="docker.io/openpanel/caddy-coraza:latest"
if podman container exists caddy 2>/dev/null && [[ "$(podman inspect --format '{{.ImageName}}' caddy 2>/dev/null)" == *openpanel/caddy-coraza* ]]; then
    caddy_old=$(podman inspect --format '{{.Image}}' caddy 2>/dev/null)
    if ! timeout 300 podman pull -q "$CADDY_IMAGE_REF" </dev/null >/dev/null 2>&1; then
        echo "Could not pull $CADDY_IMAGE_REF now, caddy keeps running its current image."
    elif [ "$(podman image inspect --format '{{.Id}}' "$CADDY_IMAGE_REF" 2>/dev/null)" != "$caddy_old" ]; then
        # the same mounts as the caddy service, so a Caddyfile the new caddy refuses is caught before anyone recreates it
        if timeout 120 podman run --rm --network none \
                -v /etc/openpanel/caddy/Caddyfile:/etc/caddy/Caddyfile:ro \
                -v /etc/openpanel/caddy/:/etc/openpanel/caddy:ro \
                -v /etc/openpanel/caddy/ssl:/data/caddy/certificates:ro \
                -v /var/log/caddy/:/var/log/caddy/ \
                "$CADDY_IMAGE_REF" caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile </dev/null >/tmp/caddy-validate-2.0.41.log 2>&1; then
            rm -f /tmp/caddy-validate-2.0.41.log
            cmd="cd /root && podman-compose up -d --no-deps --force-recreate caddy"
            echo "The new caddy-coraza image is pulled. Recreate caddy when it suits you: $cmd"
            /usr/local/opencli/opencli sentinel --action=update \
                --title="Recreate caddy to use the updated WAF" \
                --message="OpenPanel 2.0.41 pulled a new caddy-coraza image with Coraza 3.9.0, which fixes security holes in the WAF (https://openpanel.com/docs/changelog/2.0.41/). Caddy was not restarted, to not drop connections during the update. When it suits you, run: $cmd. Websites are unavailable for a few seconds." \
                --severity=warning >/dev/null 2>&1 || true
        else
            echo "The new caddy-coraza image does not accept /etc/openpanel/caddy/Caddyfile, caddy keeps its current image. Details: /tmp/caddy-validate-2.0.41.log"
        fi
    fi
fi
