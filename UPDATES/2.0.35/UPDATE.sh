#!/bin/bash

# account templates move from docker/compose/1.0 to 2.0, 1.0 stays as a symlink so older scripts and admins' own ones keep working
CT=/etc/openpanel/docker/compose
if [ -d "$CT/1.0" ] && [ ! -L "$CT/1.0" ] && [ ! -e "$CT/2.0" ]; then
    mv "$CT/1.0" "$CT/2.0" && ln -s 2.0 "$CT/1.0" && echo "Moved $CT/1.0 to $CT/2.0, $CT/1.0 is now a symlink to it"
elif [ -d "$CT/2.0" ] && [ ! -e "$CT/1.0" ]; then
    ln -s 2.0 "$CT/1.0"
fi

# Use-After-Rebirth (CVE-2026-143204, CVE-2026-143466): 2.0.34 added a temporary sysctl mitigation until the OSes shipped fixed kernels, this takes it out
# only lines that 2.0.34 actually wrote go back, to the running kernel's defaults, then sysctl --system so values an admin set in other files still win
UAR_CONF=/etc/sysctl.d/90-openpanel-cve-2026-143204.conf
# only on a kernel built after the fix: the build date from uname -v, Debian puts it in parentheses, Ubuntu and RHEL at the end.
# A kernel built before 2026-12-01, or one whose date can't be read, keeps the mitigation, it still needs the new kernel and a reboot
uar_built=$(uname -v | grep -oE '\([0-9]{4}-[0-9]{2}-[0-9]{2}\)' | tail -1 | tr -d '()')
[ -n "$uar_built" ] || uar_built=$(uname -v | grep -oE '[A-Z][a-z]{2} +[0-9]{1,2} [0-9:]{8} [A-Z]+ [0-9]{4}$' | xargs -r -I{} date -u -d {} +%F 2>/dev/null)
if [ -f "$UAR_CONF" ] && head -1 "$UAR_CONF" | grep -q '^# OpenPanel 2.0.34: CVE-2026-143204' && [[ -z "$uar_built" || "$uar_built" < 2026-12-01 ]]; then
    uar_msg="The running kernel $(uname -r) (built ${uar_built:-on an unknown date}) is older than the fix for CVE-2026-143204 and CVE-2026-143466, so the temporary mitigation in $UAR_CONF stays. Install the kernel update, remove the file (rm $UAR_CONF) and reboot. More: https://openpanel.com/blog/linux-kernel-use-after-rebirth-openpanel"
    echo "$uar_msg"
    opencli sentinel --action=update --title="Kernel update needed for CVE-2026-143204" --message="$uar_msg" --severity=warning >/dev/null 2>&1 || true
elif [ -f "$UAR_CONF" ] && head -1 "$UAR_CONF" | grep -q '^# OpenPanel 2.0.34: CVE-2026-143204'; then
    uar_kcfg=/boot/config-$(uname -r)
    uar_cfg() { grep -m1 "^$1=" "$uar_kcfg" 2>/dev/null | cut -d= -f2; }
    uar_lines=$(grep -E '^[a-z._]+ = ' "$UAR_CONF")
    rm -f "$UAR_CONF"

    # RHEL kernels default to 1, Ubuntu and Debian to 0
    uar_oops=$(uar_cfg CONFIG_PANIC_ON_OOPS_VALUE)
    if [ -z "$uar_oops" ]; then
        [ "$(uar_cfg CONFIG_PANIC_ON_OOPS)" = "y" ] && uar_oops=1 || uar_oops=0
    fi
    sysctl -qw kernel.panic_on_oops="$uar_oops" 2>/dev/null

    # 2.0.34 only wrote panic = 10 where it was 0
    if echo "$uar_lines" | grep -q '^kernel.panic = '; then
        uar_panic=$(uar_cfg CONFIG_PANIC_TIMEOUT)
        sysctl -qw kernel.panic="${uar_panic:-0}" 2>/dev/null
    fi

    # 131072 is the default since kernel 6.9, on older kernels the higher value was set by the admin and isn't known anymore, so 81920 stays until reboot
    if echo "$uar_lines" | grep -q '^net.core.optmem_max = '; then
        uar_kv=$(uname -r | cut -d- -f1)
        if [ "$(printf '%s\n' 6.9 "$uar_kv" | sort -V | head -1)" = "6.9" ]; then
            sysctl -qw net.core.optmem_max=131072 2>/dev/null
        fi
    fi

    sysctl --system >/dev/null 2>&1
    echo "Removed the temporary CVE-2026-143204 / CVE-2026-143466 kernel mitigation from 2.0.34 ($UAR_CONF) and restored the kernel defaults."
    echo "If this server still runs an unpatched kernel, update the kernel and reboot: https://openpanel.com/blog/linux-kernel-use-after-rebirth-openpanel"
fi

# plugins folder and plugins.yml for Settings > Modules > Plugins, OpenAdmin falls back to this copy when github can't be reached
CONFIG_RAW="${CONFIG_RAW:-https://raw.githubusercontent.com/stefanpejcic/openpanel-configuration/refs/heads/main}"
mkdir -p /etc/openpanel/openpanel/plugins
tmp=$(mktemp)
if wget --timeout=15 --tries=2 -q -O "$tmp" "$CONFIG_RAW/openpanel/plugins/plugins.yml" && grep -q "^plugins:" "$tmp"; then
    cat "$tmp" > /etc/openpanel/openpanel/plugins/plugins.yml
    chmod 644 /etc/openpanel/openpanel/plugins/plugins.yml
else
    echo "Failed to download $CONFIG_RAW/openpanel/plugins/plugins.yml"
fi
rm -f "$tmp"

# clamav on servers installed before 2026-12-04: clamd listened on 0.0.0.0:3310 in the host network, so any account's container could ask it about other accounts' files or SHUTDOWN it
# the entrypoint keeps its TCP port on localhost (scans use the unix socket), and /home goes read-only since the panel and opencli do the quarantine
COMPOSE="${COMPOSE:-/root/docker-compose.yml}"
CLAMAV_EP='    entrypoint: ["/bin/sh", "-c", "grep -q '"'"'^TCPAddr '"'"' /etc/clamav/clamd.conf || echo '"'"'TCPAddr 127.0.0.1'"'"' >> /etc/clamav/clamd.conf; exec /init"]'
if [ -f "$COMPOSE" ] && grep -q '^  clamav:' "$COMPOSE"; then
    tmp=$(mktemp)
    awk -v ep="$CLAMAV_EP" '
        /^  [^ #]/ { f = ($1 == "clamav:") }
        f && /^    entrypoint:/ { hasep = 1 }
        f && /^[ \t]*-[ \t]*CLAMD_CONF_TCPAddr=/ { next }
        f && /^[ \t]*-[ \t]*\/home\/?:\/home\/?[ \t]*$/ { sub(/\/home\/?:\/home\/?/, "&:ro") }
        { lines[++n] = $0; inblk[n] = f }
        END {
            for (i = 1; i <= n; i++) {
                print lines[i]
                # entrypoint right after container_name, only when the block has none
                if (inblk[i] && !hasep && !done && lines[i] ~ /^    container_name:/) { print ep; done = 1 }
            }
        }' "$COMPOSE" > "$tmp"
    if [ -s "$tmp" ] && ! cmp -s "$tmp" "$COMPOSE"; then
        cp -p "$COMPOSE" "$COMPOSE.bak-2.0.35"
        cat "$tmp" > "$COMPOSE"
        echo "ClamAV: clamd's TCP port stays on localhost and /home is mounted read-only ($COMPOSE, previous copy in $COMPOSE.bak-2.0.35)."
        if podman container exists clamav 2>/dev/null; then
            # --no-deps: without it podman-compose 1.0.6 can remove other services of the stack
            (cd "$(dirname "$COMPOSE")" && timeout 300 podman-compose up -d --no-deps --force-recreate clamav >/dev/null 2>&1) \
                || echo "Could not recreate clamav, run: cd /root && podman-compose up -d --no-deps --force-recreate clamav"
        fi
    fi
    rm -f "$tmp"
fi

# clamav had no fixed IP (network_mode: ${CLAMAV_DB_AUTOUPDATE}), so when it started before bind9 it could take 172.20.0.2 and openpanel_dns didn't start
# it goes on openpanel_network with 172.20.0.8 (or the next free one), which has internet for freshclam; CLAMAV_DB_AUTOUPDATE="none" stays as it is, there's no conflict without a network
COMPOSE="${COMPOSE:-/root/docker-compose.yml}"
clamav_mode=$(grep -m1 '^CLAMAV_DB_AUTOUPDATE=' /root/.env 2>/dev/null | cut -d= -f2 | tr -d '"'"'"' ')
if [ -f "$COMPOSE" ] && [ "$clamav_mode" != "none" ] && grep -q '^  clamav:' "$COMPOSE" \
        && awk '/^  [^ #]/ { f = ($1 == "clamav:") } f && /^    network_mode:/ { m = 1 } f && /^    networks:/ { n = 1 } END { exit !(m && !n) }' "$COMPOSE"; then
    # 172.20.0.8 like on new installs, or the first free address after it when an admin's own service already has it:
    # free in the compose and on the running containers
    used=" $(grep -oE 'ipv4_address:[[:space:]]*172\.20\.0\.[0-9]+' "$COMPOSE" | grep -oE '[0-9]+$' | tr '\n' ' ') "
    for c in $(podman ps -a --format '{{.Names}}' 2>/dev/null); do
        [ "$c" = clamav ] && continue
        used="$used$(podman inspect -f '{{range .NetworkSettings.Networks}} {{.IPAddress}}{{end}} ' "$c" 2>/dev/null | grep -oE ' 172\.20\.0\.[0-9]+' | cut -d. -f4 | tr '\n' ' ') "
    done
    clamav_ip=""
    for i in $(seq 8 254); do
        [[ "$used" == *" $i "* ]] || { clamav_ip="172.20.0.$i"; break; }
    done
    if [ -z "$clamav_ip" ]; then
        echo "ClamAV: no free IP on openpanel_network, clamav keeps its network_mode. Give it a free fixed IP on openpanel_network in $COMPOSE."
    else
        tmp=$(mktemp)
        awk -v ip="$clamav_ip" '
            /^  [^ #]/ { f = ($1 == "clamav:") }
            f && /^    network_mode:/ {
                print "    # fixed IP, a dynamic one could take 172.20.0.2 from bind9 if clamav starts first"
                print "    networks:"
                print "      openpanel_network:"
                print "        ipv4_address: " ip
                next
            }
            { print }' "$COMPOSE" > "$tmp"
        if [ -s "$tmp" ] && ! cmp -s "$tmp" "$COMPOSE"; then
            cp -p "$COMPOSE" "$COMPOSE.bak-2.0.35-clamav-ip"
            cat "$tmp" > "$COMPOSE"
            echo "ClamAV: fixed IP $clamav_ip on openpanel_network ($COMPOSE, previous copy in $COMPOSE.bak-2.0.35-clamav-ip)."
            if podman container exists clamav 2>/dev/null; then
                (cd "$(dirname "$COMPOSE")" && timeout 300 podman-compose up -d --no-deps --force-recreate clamav >/dev/null 2>&1) \
                    || echo "Could not recreate clamav, run: cd /root && podman-compose up -d --no-deps --force-recreate clamav"
            fi
            # bind9 is recreated only when clamav had taken its IP: not running, or running without 172.20.0.2
            if podman container exists openpanel_dns 2>/dev/null; then
                dns_ips=$(podman inspect -f '{{.State.Status}}{{range .NetworkSettings.Networks}} {{.IPAddress}}{{end}} ' openpanel_dns 2>/dev/null)
                if [[ "$dns_ips" != running* || "$dns_ips" != *" 172.20.0.2 "* ]]; then
                    (cd "$(dirname "$COMPOSE")" && timeout 300 podman-compose up -d --no-deps --force-recreate bind9 >/dev/null 2>&1) \
                        && echo "DNS: openpanel_dns recreated with 172.20.0.2." \
                        || echo "Could not recreate openpanel_dns, run: cd /root && podman-compose up -d --no-deps --force-recreate bind9"
                fi
            fi
        fi
        rm -f "$tmp"
    fi
fi

# newer default versions for services accounts create from now on, they fix CVEs the vulnerability feed reports
# (https://openpanel.com/security/vulnerabilities/): a value moves only while it is still the old default,
# a version the admin picked stays, and accounts that already exist keep the versions in their own files
TPL=/etc/openpanel/docker/compose
bump() { # file, old, new: replace one exact string if it is there
    [ -f "$1" ] && grep -qF -- "$2" "$1" || return 1
    LC_ALL=C OLD="$2" NEW="$3" perl -pi -e 's/\Q$ENV{OLD}\E/$ENV{NEW}/g' "$1" || return 1
    # the heading only once, before the first change, so a second run prints nothing here
    [ -n "$bumped" ] || echo "Default service versions for new accounts:"
    bumped=1
    echo "  $1: $2 -> $3"
}
bumped=""
for kv in POSTGRES_VERSION=17.4-alpine3.21:17.12-alpine VALKEY_VERSION=9.0-alpine:9.2-alpine \
          ELASTICSEARCH_VERSION=9.3.2:9.5.7 OPENSEARCH_VERSION=2.11.0:2.19.8 \
          REDIS_VERSION=8.6.2-alpine:8.6.9-alpine MEMCACHED_VERSION=1.6.41-alpine:1.6.46-alpine; do
    var=${kv%%=*}; old=${kv#*=}; old=${old%%:*}; new=${kv##*:}
    bump "$TPL/2.0/.env" "$var=\"$old\"" "$var=\"$new\""
done
bump "$TPL/2.0/docker-compose.yml" 'postgres:${POSTGRES_VERSION:-latest}' 'postgres:${POSTGRES_VERSION:-17.12-alpine}'
bump "$TPL/2.0/docker-compose.yml" 'valkey/valkey:${VALKEY_VERSION:-8.0-alpine}' 'valkey/valkey:${VALKEY_VERSION:-9.2-alpine}'
bump "$TPL/2.0/docker-compose.yml" 'elasticsearch:${ELASTICSEARCH_VERSION:-9.3.2}' 'elasticsearch:${ELASTICSEARCH_VERSION:-9.5.7}'
bump "$TPL/2.0/docker-compose.yml" 'opensearchproject/opensearch:${OPENSEARCH_VERSION:-2.11.0}' 'opensearchproject/opensearch:${OPENSEARCH_VERSION:-2.19.8}'
bump "$TPL/2.0/docker-compose.yml" 'redis:${REDIS_VERSION:-8.6.2-alpine}' 'redis:${REDIS_VERSION:-8.6.9-alpine}'
bump "$TPL/2.0/docker-compose.yml" 'memcached:${MEMCACHED_VERSION:-1.6.41-alpine}' 'memcached:${MEMCACHED_VERSION:-1.6.46-alpine}'
# node 18 and python 3.10 are past end of life
bump "$TPL/nodejs.yml" 'node:${SERVICE_NAME_NODE_TAG:-18-slim}' 'node:${SERVICE_NAME_NODE_TAG:-24-slim}'
bump "$TPL/python.yml" 'python:${SERVICE_NAME_PY_TAG:-3.10-slim}' 'python:${SERVICE_NAME_PY_TAG:-3.13-slim}'
# the panel reads the app list from github, this copy is its fallback
bump /etc/openpanel/docker/templates/applications.yml 'image: flowiseai/flowise:3.1.3' 'image: flowiseai/flowise:latest'
bump /etc/openpanel/docker/templates/applications.yml 'image: ghost:6-alpine' 'image: ghost:alpine'

# caddy-coraza 2.11.9-r2 (x/net 0.64.0) and redis 8.6.9 for the panel's own cache: the images are pulled now,
# but caddy and redis are not restarted here, a restart drops connections, so the admin gets a notification
# to recreate them when it suits them
COMPOSE="${COMPOSE:-/root/docker-compose.yml}"
recreate=()
if [ -f "$COMPOSE" ] && grep -q '^    image: redis:8.6.2-alpine' "$COMPOSE"; then
    cp -p "$COMPOSE" "$COMPOSE.bak-2.0.35-redis"
    LC_ALL=C perl -pi -e 's/^    image: redis:8\.6\.2-alpine\s*$/    image: redis:8.6.9-alpine\n/' "$COMPOSE"
    if timeout 300 podman pull -q docker.io/library/redis:8.6.9-alpine >/dev/null 2>&1; then
        podman container exists openpanel_redis 2>/dev/null && recreate+=(openpanel_redis)
    else
        echo "Could not pull redis:8.6.9-alpine now, it is pulled when redis is recreated."
    fi
    echo "redis: $COMPOSE now uses redis:8.6.9-alpine (previous copy in $COMPOSE.bak-2.0.35-redis)."
fi

CADDY_IMAGE_REF="docker.io/openpanel/caddy-coraza:latest"
if podman container exists caddy 2>/dev/null && [[ "$(podman inspect --format '{{.ImageName}}' caddy 2>/dev/null)" == *openpanel/caddy-coraza* ]]; then
    caddy_old=$(podman inspect --format '{{.Image}}' caddy 2>/dev/null)
    if ! timeout 300 podman pull -q "$CADDY_IMAGE_REF" >/dev/null 2>&1; then
        echo "Could not pull $CADDY_IMAGE_REF now, caddy keeps running its current image."
    elif [ "$(podman image inspect --format '{{.Id}}' "$CADDY_IMAGE_REF" 2>/dev/null)" != "$caddy_old" ]; then
        # the same mounts as the caddy service (custom SSL certificates in /data/caddy/certificates too), so a Caddyfile the new caddy refuses is caught before anyone recreates it
        if timeout 120 podman run --rm --network none \
                -v /etc/openpanel/caddy/Caddyfile:/etc/caddy/Caddyfile:ro \
                -v /etc/openpanel/caddy/:/etc/openpanel/caddy:ro \
                -v /etc/openpanel/caddy/ssl:/data/caddy/certificates:ro \
                -v /var/log/caddy/:/var/log/caddy/ \
                "$CADDY_IMAGE_REF" caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/tmp/caddy-validate-2.0.35.log 2>&1; then
            rm -f /tmp/caddy-validate-2.0.35.log
            recreate+=(caddy)
        else
            echo "The new caddy-coraza image does not accept /etc/openpanel/caddy/Caddyfile, caddy keeps its current image. Details: /tmp/caddy-validate-2.0.35.log"
        fi
    fi
fi

if [ ${#recreate[@]} -gt 0 ]; then
    svc="${recreate[*]}"
    cmd="cd /root && podman-compose up -d --no-deps --force-recreate $svc"
    note=""
    [[ " $svc " == *" openpanel_redis "* ]] && note=" Recreating openpanel_redis signs everyone out of OpenPanel, it holds the sessions."
    echo "New images for $svc are pulled. Recreate them when it suits you: $cmd"
    opencli sentinel --action=update \
        --title="Recreate $svc to use the updated images" \
        --message="OpenPanel 2.0.35 pulled updated images for $svc with security fixes (https://openpanel.com/security/vulnerabilities/). They were not restarted, to not drop connections during the update. When it suits you, run: $cmd.$note" \
        --severity=warning >/dev/null 2>&1 || true
fi

# expose_php = Off: PHP no longer sends "X-Powered-By: PHP/x.y" with its exact version, in the template in /etc/openpanel/php/ini and every
# account's php.ini/<version>.ini (mounted into php-fpm-<version> and into openlitespeed's lsphp). Only the shipped "expose_php = On" line is changed,
# it is the template's default so it can't be told apart from one set on purpose.
# running containers aren't reloaded, PHP reads it on its next start
# changes $1, exit 1 when there's nothing to change
expose_php_off() {
    local f="$1" tmp
    [ -f "$f" ] || return 1
    grep -qE '^[[:space:]]*expose_php[[:space:]]*=[[:space:]]*On[[:space:]]*$' "$f" || return 1
    tmp=$(mktemp)
    sed -E 's/^([[:space:]]*expose_php[[:space:]]*=[[:space:]]*)On[[:space:]]*$/\1Off/' "$f" > "$tmp"
    # in place: the file is a single-file bind mount into the running containers
    cat "$tmp" > "$f"
    rm -f "$tmp"
}
for f in /etc/openpanel/php/ini/*.ini; do
    expose_php_off "$f" && echo "expose_php = Off in $f"
done
for dir in /home/*; do
    [ -d "$dir/php.ini" ] || continue
    changed=""
    for f in "$dir"/php.ini/*.ini; do
        expose_php_off "$f" && changed="$changed $(basename "$f" .ini)"
    done
    [ -n "$changed" ] || continue
    echo "expose_php = Off for $(basename "$dir"):$changed"
done

# PHP images: openpanel/php-fpm 5.6 - 8.1 are built from source with security backports now (https://openpanel.com/security/vulnerabilities/#php-backports)
# and 8.2+ have new php.net releases, so every PHP version the accounts use, and phpMyAdmin, go through docker-update like in 2.0.27:
# only the new build of the same image is pulled (--no-php-move), running containers are recreated and the user's webserver reloaded.
# On a server with many accounts this takes longer than the time opencli update gives this script, so it runs in its own unit,
# one image update at a time (flock), waiting for the other units instead left two of them waiting for each other forever; newest PHP first
# true when this update goes to version $1 or newer, opencli writes the new version to /root/.env before it runs these scripts
updating_to() {
    local v
    v=$(sed -nE 's/^VERSION="?([0-9.]+).*/\1/p' /root/.env 2>/dev/null | head -n1)
    [ -n "$v" ] && [ "$(printf '%s\n%s\n' "$1" "$v" | sort -V | head -n1)" = "$1" ]
}
if updating_to 2.0.38; then
    echo "phpMyAdmin and PHP images are updated by the 2.0.37 and 2.0.38 updates, not pulled here too."
elif opencli docker-update --help 2>&1 | grep -q -- "--no-php-move"; then
    php_images=$(grep -hoE "^[[:space:]]+image:[[:space:]]*['\"]?(docker\.io/)?(shinsenter/php:[0-9.]+-fpm|openpanel/php-fpm:[0-9.]+)" /home/*/docker-compose.yml 2>/dev/null \
        | sed -E "s/^[[:space:]]+image:[[:space:]]*['\"]?(docker\.io\/)?//" | sort -u | sort -t: -k2 -rV | tr '\n' ' ')
    if podman container exists phpmyadmin 2>/dev/null; then
        pma_image=$(podman inspect -f '{{.ImageName}}' phpmyadmin 2>/dev/null)
        php_images="${pma_image:-phpmyadmin:latest} $php_images"
    fi
    if [ -n "${php_images// /}" ]; then
        PHP_LOG=/var/log/openpanel/updates/2.0.35-php.log
        mkdir -p "$(dirname "$PHP_LOG")"
        # without INVOCATION_ID (and NOTIFY_SOCKET, like OpenAdmin unsets them) podman puts conmon of the containers docker-update recreates (phpmyadmin, openpanel) in their own scope,
        # with it they stay in this unit's cgroup and systemd kills them when the unit ends
        PHP_RUN='unset INVOCATION_ID NOTIFY_SOCKET; for image in '"$php_images"'; do echo "Updating $image..."; opencli docker-update "$image" -y --no-php-move || echo "Not all containers on $image were updated, run again later: opencli docker-update $image -y --no-php-move"; done; echo "PHP update finished."'
        echo "Updating phpMyAdmin and PHP images in the background ($php_images), follow it with: tail -f $PHP_LOG"
        if ! systemd-run --unit="openpanel-php-update-$$" --collect --quiet --setenv=HOME=/root \
                -p StandardOutput="append:$PHP_LOG" -p StandardError="append:$PHP_LOG" \
                /usr/bin/flock -o /run/openpanel-image-update.lock /bin/bash -c "$PHP_RUN" 2>/dev/null; then
            setsid nohup /usr/bin/flock -o /run/openpanel-image-update.lock /bin/bash -c "$PHP_RUN" >> "$PHP_LOG" 2>&1 </dev/null &
        fi
    fi
else
    echo "opencli docker-update has no --no-php-move, PHP images not updated - run opencli update --cli first, then this update again."
fi

# vsftpd enters an FTP folder as the FTP user and follows symlinks, so an account could point its FTP folder at another account's docker-data
# docker-data goes 0750 with the account's group (its FTP users' group), the home stays open since phpmyadmin (uid 33) reads pma.token, .env and the mysql socket from it
if command -v python3 >/dev/null 2>&1; then
    # fchmod on a handle opened without following links, the account could swap docker-data for a symlink meanwhile
    python3 -I - <<'PYEOF'
import os, stat, glob
for dd in glob.glob('/home/*/docker-data'):
    home = os.path.dirname(dd)
    try:
        hfd = os.open(home, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
        try:
            fd = os.open('docker-data', os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=hfd)
            try:
                st, hst = os.fstat(fd), os.fstat(hfd)
                if st.st_gid == hst.st_gid:
                    os.fchmod(fd, (stat.S_IMODE(st.st_mode) | 0o050) & ~0o007)
            finally:
                os.close(fd)
        finally:
            os.close(hfd)
    except OSError:
        pass
PYEOF
else
    echo "python3 not found, run opencli files-fix_permissions <USERNAME> for each account to close docker-data to other accounts."
fi

# servers installed before the installer set these to 600 had them readable by every local user: the panel database password, admin password hashes and TOTP secrets, the license key and mail password hashes
for f in /etc/openpanel/mysql/host_my.cnf /etc/openpanel/mysql/container_my.cnf /etc/openpanel/openadmin/users.db /etc/openpanel/openpanel/conf/openpanel.config; do
    [ -f "$f" ] && [ ! -L "$f" ] && chmod 600 "$f"
done
DMS_CFG=/usr/local/mail/openmail/docker-data/dms/config
[ -d "$DMS_CFG" ] && find "$DMS_CFG" -maxdepth 1 -type f \( -name 'postfix-*.cf' -o -name 'dovecot-*.cf' \) -exec chmod 600 {} +
# domlogs, waf logs and stats of every domain, the admin panel's access log and each account's activity log, only root reads them
[ -d /var/log/caddy ] && chmod 750 /var/log/caddy
[ -d /var/log/openpanel/admin ] && chmod 750 /var/log/openpanel/admin
[ -d /etc/openpanel/openpanel/core/users ] && chmod 700 /etc/openpanel/openpanel/core/users

# webmail logs in to dovecot through the public IP, so the mailserver sees every webmail login as the podman gateway, a couple of failed ones (a deleted mailbox still open in Roundcube) and fail2ban banned it, which locked webmail for all users
# opencli puts the mailserver network in fail2ban's ignoreip and lifts a ban already on the gateway, email-server start does the same from now on
if podman container exists openadmin_mailserver 2>/dev/null; then
    if opencli email-server 2>/dev/null | grep -q fail2ban-ignore; then
        timeout 120 opencli email-server fail2ban-ignore || echo "Could not update fail2ban for the mailserver, run: opencli email-server fail2ban-ignore"
    else
        echo "opencli has no email-server fail2ban-ignore, run opencli update --cli first, then: opencli email-server fail2ban-ignore"
    fi
fi

# 2.0.35 added 358 strings that had no translation yet, they are translated now, so the installed locales are downloaded again
# opencli update --translations fetches every installed locale from openpanel-translations and restarts the panel so it loads them
if [ -d /etc/openpanel/openpanel/translations ]; then
    if opencli update --help 2>/dev/null | grep -q -- '--translations'; then
        timeout 300 opencli update --translations || echo "Could not update translations, run: opencli update --translations"
    else
        echo "opencli has no update --translations, run opencli update --cli first, then: opencli update --translations"
    fi
fi
