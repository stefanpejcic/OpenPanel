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

# clamav only scans, the panel and opencli do the quarantine, so its /home mount goes read-only; a parser bug in a scanned upload then can't write to every account
COMPOSE="${COMPOSE:-/root/docker-compose.yml}"
clamav_home_rw() {
    awk '/^  [^ #]/{f=($1=="clamav:")} f && /^[ \t]*-[ \t]*\/home\/?:\/home\/?[ \t]*$/{found=1} END{exit !found}' "$COMPOSE"
}
if [ -f "$COMPOSE" ] && clamav_home_rw; then
    cp -p "$COMPOSE" "$COMPOSE.bak-2.0.35"
    tmp=$(mktemp)
    if awk '/^  [^ #]/{f=($1=="clamav:")} f && /^[ \t]*-[ \t]*\/home\/?:\/home\/?[ \t]*$/{sub(/\/home\/?:\/home\/?/, "&:ro")} {print}' "$COMPOSE" > "$tmp" && [ -s "$tmp" ]; then
        cat "$tmp" > "$COMPOSE"
        echo "ClamAV now mounts /home read-only ($COMPOSE, previous copy in $COMPOSE.bak-2.0.35)."
        if podman container exists clamav 2>/dev/null; then
            # --no-deps: without it podman-compose 1.0.6 can remove other services of the stack
            (cd "$(dirname "$COMPOSE")" && timeout 300 podman-compose up -d --no-deps --force-recreate clamav >/dev/null 2>&1) \
                || echo "Could not recreate clamav, run: cd /root && podman-compose up -d --no-deps --force-recreate clamav"
        fi
    fi
    rm -f "$tmp"
fi
