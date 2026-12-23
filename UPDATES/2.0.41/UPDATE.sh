#!/bin/bash

# a domain and its www name added as two domains make the Caddyfile invalid, caddy then doesn't start again and refuses every reload
# first here, the steps below reload and replace caddy
if grep -aq www-pairs /usr/local/opencli/opencli 2>/dev/null; then
    timeout 300 /usr/local/opencli/opencli domains-add-bg www-pairs </dev/null || echo "Caddy still refuses its configuration, see why with: podman exec caddy caddy validate --config /etc/caddy/Caddyfile"
else
    echo "opencli is too old to check for domains added with and without www - run: opencli update --cli"
fi

# accounts could reach the DNS server of the system containers' networks, opencli blocks that with nft rules of its own
# and sentinel sets them again every 5 minutes and after a reboot, this only does it right away
if ! grep -aq openpanel_dns_guard /usr/local/opencli/opencli 2>/dev/null; then
    echo "opencli is too old to protect the DNS server of the system containers - run: opencli update --cli"
elif timeout 60 /usr/local/opencli/opencli sentinel --dns-guard </dev/null >/dev/null 2>&1 && nft list table inet openpanel_dns_guard >/dev/null 2>&1; then
    echo "Accounts can't reach the DNS server of the system containers anymore"
else
    echo "The DNS server of the system containers is not protected yet, sentinel tries again every 5 minutes: opencli sentinel --dns-guard"
fi

# phpMyAdmin login links work once and expire, written in place because the container mounts this one file
PMA_PHP="${PMA_PHP:-/etc/openpanel/mysql/phpmyadmin/pma.php}"
PMA_URL=https://raw.githubusercontent.com/stefanpejcic/openpanel-configuration/c934ff0d1b24ec652aa480ff0c0b960782737f3b/mysql/phpmyadmin/pma.php
if [ -f "$PMA_PHP" ] && ! grep -q pmaTokenFirstUse "$PMA_PHP"; then
    pma_new=$(mktemp)
    if curl -fsSL --max-time 30 --retry 3 -o "$pma_new" "$PMA_URL" && grep -q pmaTokenFirstUse "$pma_new" && tail -1 "$pma_new" | grep -q '^exit;'; then
        cat "$pma_new" > "$PMA_PHP" && echo "phpMyAdmin login links work once and expire"
    else
        echo "pma.php could not be downloaded, phpMyAdmin login links stay as they were: $PMA_URL"
    fi
    rm -f "$pma_new"
fi

# http://IP:8888 isn't encrypted, servers whose domain serves phpMyAdmin on 2053 don't need it open
if grep -aq pma-port /usr/local/opencli/opencli 2>/dev/null; then
    timeout 180 /usr/local/opencli/opencli domain-bg pma-port --no-wait </dev/null
fi

# the running file agent may be from before /etc/bind/zones was there and then sees no zone, the new one notices that by itself
systemctl try-restart openpanel-fsagent-system.service 2>/dev/null

# addresses with suspended outgoing mail could still send over 465 and 587, from webmail and mail apps
SEND_LIST="${SEND_LIST:-/usr/local/mail/openmail/docker-data/dms/config/postfix-send-access.cf}"
if grep -qs REJECT "$SEND_LIST"; then
    if timeout 60 /usr/local/opencli/opencli email-setup-bg send-access </dev/null; then
        echo "Addresses with suspended outgoing mail can't send from webmail and mail apps anymore"
    else
        echo "Addresses with suspended outgoing mail may still send, start the mail server and run: opencli email-setup-bg send-access"
    fi
fi

# CrowdSec also lets the IPs from OpenAdmin's login whitelist through, this copies them now and makes systemd watch the list
if command -v cscli >/dev/null 2>&1; then
    timeout 120 /usr/local/opencli/opencli crowdsec refresh </dev/null >/dev/null 2>&1 || echo "The login whitelist could not be copied into CrowdSec, run: opencli crowdsec refresh"
fi

# Coraza 3.9 answers 400 to a request with more than 100 files, older versions had no limit; written in place, caddy mounts this one file
RULES="${RULES:-/etc/openpanel/caddy/coraza_rules.conf}"
if [ -s "$RULES" ] && ! grep -q '^[[:space:]]*SecUploadFileLimit' "$RULES"; then
    printf '\n# more files in one request than this get a 400, the default of 100 is too low for app uploads\nSecUploadFileLimit 1000\n' >> "$RULES"
fi

# opencli before 2.0.32 turned off the Java request rules when the WAF was enabled, the only ones that catch Log4Shell in a header
# before the rules update below, that keeps turned off rulesets off and reloads caddy
CRS_DIR="${CRS_DIR:-/etc/openpanel/caddy/coreruleset}"
JAVA_RULES="$CRS_DIR/rules/REQUEST-944-APPLICATION-ATTACK-JAVA.conf"
if [ -f "$JAVA_RULES.disabled" ]; then
    if [ -f "$JAVA_RULES" ]; then rm -f "$JAVA_RULES.disabled"; else mv "$JAVA_RULES.disabled" "$JAVA_RULES"; fi
    git -C "$CRS_DIR" update-index --no-assume-unchanged rules/REQUEST-944-APPLICATION-ATTACK-JAVA.conf 2>/dev/null
    echo "WAF rules against Log4Shell (REQUEST-944-APPLICATION-ATTACK-JAVA) turned on"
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

# OPcache of 256 MB for new accounts, 128 MB was full with 6 WordPress sites on one PHP version. Only the templates that still have
# the old default, php.ini files of existing accounts stay as they are
PHP_INI_DIR="${PHP_INI_DIR:-/etc/openpanel/php/ini}"
opcache_changed=""
for f in "$PHP_INI_DIR"/*.ini; do
    grep -qsE '^[[:space:]]*opcache\.memory_consumption[[:space:]]*=[[:space:]]*128[[:space:]]*$' "$f" || continue
    sed -i -E 's/^([[:space:]]*opcache\.memory_consumption[[:space:]]*=[[:space:]]*)128[[:space:]]*$/\1256/' "$f" && opcache_changed="$opcache_changed $(basename "$f" .ini)"
done
[ -z "$opcache_changed" ] || echo "OPcache for new accounts raised from 128 to 256 MB, PHP:$opcache_changed"

# lets users change the OPcache size on the PHP options page, a list the admin changed stays as it is
PHP_OPTIONS="${PHP_OPTIONS:-/etc/openpanel/php/options.txt}"
if [ "$(md5sum < "$PHP_OPTIONS" 2>/dev/null)" = "ce4a6208c9edbce97e04cfe6112d51a0  -" ]; then
    sed -i 's/^open_basedir$/opcache.memory_consumption\nopen_basedir/' "$PHP_OPTIONS" && echo "opcache.memory_consumption added to the PHP options users can change"
fi

# connections waiting on a caddy that stops go to the one that replaces it instead of being reset, new servers have it from the installer
SYSCTL_CONF="${SYSCTL_CONF:-/etc/sysctl.d/90-openpanel.conf}"
if [ -e /proc/sys/net/ipv4/tcp_migrate_req ] && ! grep -qs '^[[:space:]]*net.ipv4.tcp_migrate_req' "$SYSCTL_CONF"; then
    printf '\n# connections waiting on a web server process that stops go to the one that replaces it instead of being reset, used by Caddy updates and reloads\nnet.ipv4.tcp_migrate_req = 1\n' >> "$SYSCTL_CONF"
    sysctl -qw net.ipv4.tcp_migrate_req=1 2>/dev/null || echo "Could not set net.ipv4.tcp_migrate_req, run: sysctl --system"
fi

# MariaDB took twice the RAM in every account with transparent huge pages on "always", servers on never or madvise stay as they are
# the databases aren't restarted for it, each one gives the memory back the next time it restarts
THP="${THP:-/sys/kernel/mm/transparent_hugepage/enabled}"
THP_CONF="${THP_CONF:-/etc/tmpfiles.d/openpanel-thp.conf}"
if [ -w "$THP" ] && [ ! -e "$THP_CONF" ] && grep -qF '[always]' "$THP"; then
    cat > "$THP_CONF" <<'CONF'
# with "always" the kernel gives databases 2 MB at a time however little they need, MariaDB took twice the RAM in every account
# "madvise" leaves that to programs that ask for it, set it back to always here if one large database matters more than RAM
w /sys/kernel/mm/transparent_hugepage/enabled - - - - madvise
CONF
    systemd-tmpfiles --create "$THP_CONF"
    if grep -qF '[madvise]' "$THP"; then
        echo "Transparent huge pages set to madvise, databases use less RAM after their next restart"
    else
        echo "Could not set transparent huge pages to madvise, run: systemd-tmpfiles --create $THP_CONF"
    fi
fi

# caddy-coraza with Coraza 3.9.0: a second caddy serves the websites while this one is replaced, and the old image comes back when the new one doesn't work
if [[ "$(podman inspect --format '{{.ImageName}}' caddy 2>/dev/null)" == *openpanel/caddy-coraza* ]]; then
    timeout 900 /usr/local/opencli/opencli update --caddy </dev/null || echo "Caddy still runs the old image, try again with: opencli update --caddy"
fi
