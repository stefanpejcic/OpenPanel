#!/bin/bash

# every MariaDB and MySQL reserves asynchronous disk requests when it starts, about 30 databases use up the default of 65536
# and the next ones start with slower disk access; only a limit, it takes no memory by itself, new servers have it from the installer
# applies right away and no database is restarted; a higher value, or one the admin set in any sysctl file, stays
SYSCTL_CONF="${SYSCTL_CONF:-/etc/sysctl.d/90-openpanel.conf}"
SYSCTL_FILES="${SYSCTL_FILES:-/etc/sysctl.conf /etc/sysctl.d/*.conf}"
AIO_MAX=1048576
raise_aio_limit() {
    local now used
    now=$(sysctl -n fs.aio-max-nr 2>/dev/null)
    [[ "$now" =~ ^[0-9]+$ ]] && [ "$now" -lt "$AIO_MAX" ] || return 0
    # shellcheck disable=SC2086
    grep -qsE '^[[:space:]]*-?fs[./]aio-max-nr[[:space:]]*=' "$SYSCTL_CONF" $SYSCTL_FILES && return 0
    used=$(sysctl -n fs.aio-nr 2>/dev/null)
    printf '\n# every MariaDB and MySQL reserves asynchronous disk requests when it starts, the default of 65536 is used up by about 30 databases and the next ones start with slower disk access\n# only a limit, it takes no memory by itself\nfs.aio-max-nr = %s\n' "$AIO_MAX" >> "$SYSCTL_CONF"
    if ! sysctl -qw fs.aio-max-nr="$AIO_MAX" 2>/dev/null; then
        echo "Could not raise fs.aio-max-nr, run: sysctl --system"
        return 0
    fi
    echo "Limit of asynchronous disk requests raised from $now to $AIO_MAX, there is room for the databases of all accounts"
    # less than one database needs was left
    if [[ "$used" =~ ^[0-9]+$ ]] && [ $((now - used)) -lt 2048 ]; then
        echo "The old limit was used up, databases that started without it get faster disk access after their next restart"
    fi
}
raise_aio_limit
