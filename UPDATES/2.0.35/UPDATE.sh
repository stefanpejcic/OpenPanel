#!/bin/bash

# Use-After-Rebirth (CVE-2026-143204, CVE-2026-143466): 2.0.34 added a temporary sysctl mitigation until the OSes shipped fixed kernels, this takes it out
# only lines that 2.0.34 actually wrote go back, to the running kernel's defaults, then sysctl --system so values an admin set in other files still win
UAR_CONF=/etc/sysctl.d/90-openpanel-cve-2026-143204.conf
if [ -f "$UAR_CONF" ] && head -1 "$UAR_CONF" | grep -q '^# OpenPanel 2.0.34: CVE-2026-143204'; then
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

# caddy faces the internet with the host network, NET_ADMIN there would let it change the host's firewall and routes, and bind to a dedicated IP doesn't need it
# phpmyadmin only runs pma.php, read-only keeps a compromised phpmyadmin from rewriting it on the host
if [ -f "$COMPOSE" ]; then
    tmp=$(mktemp)
    awk '
        /^  [^ #]/ { svc = $1 }
        svc == "caddy:" && /^[ \t]*-[ \t]*NET_ADMIN[ \t]*$/ { next }
        svc == "phpmyadmin:" && /pma\.php:\/var\/www\/html\/pma\.php[ \t]*$/ { sub(/pma\.php[ \t]*$/, "pma.php:ro") }
        { lines[++n] = $0; owner[n] = svc }
        END {
            for (i = 1; i <= n; i++) {
                # a cap_add left with no entries goes too
                if (owner[i] == "caddy:" && lines[i] ~ /^    cap_add:[ \t]*$/ && lines[i+1] !~ /^      -/) continue
                print lines[i]
            }
        }' "$COMPOSE" > "$tmp"
    if [ -s "$tmp" ] && ! cmp -s "$tmp" "$COMPOSE"; then
        changed=$(diff "$COMPOSE" "$tmp")
        [ -f "$COMPOSE.bak-2.0.35" ] || cp -p "$COMPOSE" "$COMPOSE.bak-2.0.35"
        cat "$tmp" > "$COMPOSE"
        for svc in caddy phpmyadmin; do
            if echo "$changed" | grep -q "$( [ $svc = caddy ] && echo NET_ADMIN || echo pma.php)" && podman container exists "$svc" 2>/dev/null; then
                echo "Recreating $svc with the updated $COMPOSE"
                (cd "$(dirname "$COMPOSE")" && timeout 300 podman-compose up -d --no-deps --force-recreate "$svc" >/dev/null 2>&1) \
                    || echo "Could not recreate $svc, run: cd /root && podman-compose up -d --no-deps --force-recreate $svc"
            fi
        done
    fi
    rm -f "$tmp"
fi
