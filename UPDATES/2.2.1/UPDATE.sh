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

# cron jobs of accounts are started by one opencli command every minute, a cron container and docker-proxy per account took about 50 MB each
# an account that can't be moved keeps its cron container and its jobs run like before; copies of the old files are in core/users/<account>/cron-before-migrate
CRON_FILE="${CRON_FILE:-/etc/cron.d/openpanel}"
OPENCLI_BIN="${OPENCLI_BIN:-/usr/local/opencli/opencli}"
COMPOSE_TEMPLATES="${COMPOSE_TEMPLATES:-/etc/openpanel/docker/compose/2.0}"
SYSTEMD_DIR="${SYSTEMD_DIR:-/etc/systemd/system}"
CRON_MOVE_LOG="${CRON_MOVE_LOG:-/var/log/openpanel/admin/cron-move.log}"
CRON_MOVE_WAIT="${CRON_MOVE_WAIT:-200}"

# all accounts depend on the system cron now, systemd starts it again if it ends for any reason except systemctl stop
keep_cron_running() {
    local unit dir
    for unit in cron crond; do
        # on RHEL systems cron is only another name of crond
        [ "$(systemctl show -p Id --value "$unit.service" 2>/dev/null)" = "$unit.service" ] && [ "$(systemctl show -p LoadState --value "$unit.service" 2>/dev/null)" = loaded ] || continue
        dir="$SYSTEMD_DIR/$unit.service.d"
        [ -e "$dir/openpanel.conf" ] && return 0
        mkdir -p "$dir" && printf '# cron jobs of all accounts depend on it\n[Unit]\nStartLimitIntervalSec=0\n\n[Service]\nRestart=always\nRestartSec=5\n' > "$dir/openpanel.conf" \
            && systemctl daemon-reload && echo "The system cron is started again by systemd if it ever stops by itself"
        return 0
    done
}

# an update script may take 5 minutes, the move itself goes on after that
show_cron_move() {
    local i
    for ((i = 0; i < CRON_MOVE_WAIT; i += 2)); do
        systemctl is-active --quiet openpanel-move-crons.service || break
        sleep 2
    done
    if systemctl is-active --quiet openpanel-move-crons.service; then
        echo "Cron jobs of accounts are still being moved, the result and the saved memory will be in $CRON_MOVE_LOG"
        return 0
    fi
    # only what this run wrote
    tail -c +"$(($1 + 1))" "$CRON_MOVE_LOG" 2>/dev/null | grep -E 'NOT moved|^Nothing was moved|^Moved |^Memory saved'
    return 0
}

move_crons() {
    local tmp before
    # an older opencli doesn't know the command, the update runs this script again later
    if ! grep -qa 'opencli docker-crons migrate' "$OPENCLI_BIN" 2>/dev/null; then
        echo "Cron jobs of accounts were not moved, opencli is too old, run: opencli update --cli"
        return 1
    fi
    if [ ! -f "$CRON_FILE" ]; then
        echo "Cron jobs of accounts were not moved, $CRON_FILE is missing, run: opencli update --cron"
        return 1
    fi
    if ! grep -qE '^[^#]*opencli docker-crons' "$CRON_FILE"; then
        # a last line without a newline would be joined with ours
        [ -z "$(tail -c1 "$CRON_FILE")" ] || echo >> "$CRON_FILE"
        printf '\n# CRON JOBS OF ACCOUNTS\n* * * * * root /usr/local/bin/opencli docker-crons >> /var/log/openpanel/admin/cron.log 2>&1\n' >> "$CRON_FILE"
    fi
    # in the background, it waits for running jobs and takes longer than an update script may on servers with many accounts
    if systemctl is-active --quiet openpanel-move-crons.service; then
        echo "Cron jobs of accounts are being moved already, see $CRON_MOVE_LOG"
    elif before=$(stat -c %s "$CRON_MOVE_LOG" 2>/dev/null || echo 0); systemd-run --quiet --collect --unit=openpanel-move-crons /bin/bash -c '"$0" docker-crons migrate --all >> "$1" 2>&1' "$OPENCLI_BIN" "$CRON_MOVE_LOG"; then
        echo "Moving cron jobs of accounts, the ones that can't be moved keep their cron container: $CRON_MOVE_LOG"
        show_cron_move "$before"
    else
        "$OPENCLI_BIN" docker-crons migrate --all || echo "Accounts listed above as not moved keep their cron container"
    fi

    # new accounts have no cron container to start or to limit, written in place so the files keep their owner and mode
    tmp=$(mktemp) || return 0
    if grep -qsx 'cron' "$COMPOSE_TEMPLATES/autostart.services"; then
        grep -vx 'cron' "$COMPOSE_TEMPLATES/autostart.services" > "$tmp"
        cat "$tmp" > "$COMPOSE_TEMPLATES/autostart.services"
    fi
    if grep -qsE '^CRON_(CPU|RAM|PIDS)=' "$COMPOSE_TEMPLATES/.env"; then
        grep -vE '^(CRON_(CPU|RAM|PIDS)=|# CRONJOBS[[:space:]]*$)' "$COMPOSE_TEMPLATES/.env" > "$tmp" && [ -s "$tmp" ] && cat "$tmp" > "$COMPOSE_TEMPLATES/.env"
    fi
    rm -f "$tmp"
    return 0
}
keep_cron_running
move_crons || exit 1
