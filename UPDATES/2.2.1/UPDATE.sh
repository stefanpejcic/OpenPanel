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

# an idle Redis or Valkey wakes up 10 times a second for its own upkeep, with hz 2 it uses about 80% less CPU and answers requests as fast as before
# in the compose files it counts once the container is recreated, the running ones get it now without a restart; another hz set by the user stays
ACCOUNTS_ROOT="${ACCOUNTS_ROOT:-}"
calm_idle_caches() {
    python3 - "$ACCOUNTS_ROOT" "${COMPOSE_TEMPLATES:-/etc/openpanel/docker/compose/2.0}" <<'PY' || echo "hz of Redis and Valkey could not be set in the compose files of accounts"
import glob, os, re, stat, sys

LIST = re.compile(r'(?m)^( +command: *\[ *"(?:redis|valkey)-server".*?) *\]( *)$')
SHELL = re.compile(r'(?m)^( +command: *\[ *"sh", *"-c", *".*docker-entrypoint\.sh (?:redis|valkey)-server)(?= )(.*)$')
done = 0
for path in sorted(glob.glob(sys.argv[1] + "/home/*/docker-compose.yml")) + [sys.argv[2] + "/docker-compose.yml"]:
    try:
        # accounts own these files, a link in their place is not followed
        fd = os.open(path, os.O_RDWR | os.O_NOFOLLOW | os.O_NONBLOCK)
    except OSError:
        continue
    with os.fdopen(fd, "r+b") as f:
        st = os.fstat(fd)
        if not stat.S_ISREG(st.st_mode) or st.st_size > 1 << 20:
            continue
        old = f.read().decode("utf-8", "surrogateescape")
        new = LIST.sub(lambda m: m[0] if "--hz" in m[0] else m[1] + ', "--hz", "2"]' + m[2], old)
        new = SHELL.sub(lambda m: m[0] if "--hz" in m[0] else m[1] + " --hz 2" + m[2], new)
        if new != old:
            # in place so the owner and mode stay, the new text is never shorter
            f.seek(0)
            f.write(new.encode("utf-8", "surrogateescape"))
            done += 1
if done:
    print(f"Redis and Valkey use less CPU when idle: {done} compose files updated")
PY
    local pid uid
    for pid in $(pgrep -x 'redis-server|valkey-server'); do
        uid=$(sed -nE 's/.*user-([0-9]+)\.slice.*/\1/p' "/proc/$pid/cgroup" 2>/dev/null | head -n1)
        [ -S "/run/user/${uid:-none}/podman/podman.sock" ] && echo "$uid $(cat "/proc/$pid/comm")"
    done | sort -u | sed 's/-server$//' | xargs -r -P 8 -L 1 bash -c 'timeout 20 podman --url "unix:///run/user/$0/podman/podman.sock" exec "$1" sh -c "c=\$(command -v $1-cli) && [ \"\$(\$c config get hz | tail -n1)\" = 10 ] && \$c config set hz 2" >/dev/null 2>&1; true'
}
calm_idle_caches

# every health check starts a podman process, on a server with 45 accounts that took a quarter of a CPU core when idle; new accounts check every 5 minutes
# a service that stops answering shows Unhealthy after 2 failed checks, existing accounts keep their compose file; only the shipped values are changed
# JIT takes memory and gives nothing to a usual website, new accounts have it off since November 2026, this turns it off in php.ini of the older ones
# only the two shipped lines together, other values were set by the user; PHP reads it on its next start, a reload now would cut off requests in progress
fewer_checks_no_jit() {
    python3 - "$ACCOUNTS_ROOT" "${COMPOSE_TEMPLATES:-/etc/openpanel/docker/compose/2.0}" "${PHP_INI_DIR:-/etc/openpanel/php/ini}" <<'PY' || echo "Health checks of new accounts and JIT in php.ini files could not be changed"
import glob, os, re, stat, sys

root, templates, ini_dir = sys.argv[1:4]


def rewrite(name, change, dir_fd=None):
    try:
        # accounts own their files, a link in their place is not followed
        fd = os.open(name, os.O_RDWR | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=dir_fd)
    except OSError:
        return False
    with os.fdopen(fd, "r+b") as f:
        st = os.fstat(fd)
        if not stat.S_ISREG(st.st_mode) or st.st_size > 1 << 20:
            return False
        old = f.read()
        new = change(old)
        if new == old:
            return False
        # in place, php.ini is mounted into running containers as a single file
        f.seek(0)
        f.write(new)
        f.truncate()
        return True


def health(text):
    for service in (b"mysql", b"mariadb", b"postgres", b"redis", b"valkey", b"elasticsearch", b"opensearch", b"memcached", b"mongodb"):
        m = re.search(rb"(?ms)^  " + service + rb":\n.*?(?=^  [\w-]+:|^\S|\Z)", text)
        if not m or not re.search(rb"(?m)^      interval: (60|120)s$", m[0]):
            continue
        block = re.sub(rb"(?m)^(      interval: )(?:60|120)s$", rb"\g<1>300s", m[0])
        block = re.sub(rb"(?m)^(      retries: )(?:3|5|10)$", rb"\g<1>2", block)
        text = text[:m.start()] + block + text[m.end():]
    return text


SIZE = re.compile(rb"(?m)^(opcache\.jit_buffer_size *= *)100M(?=\s*$)")
MODE = re.compile(rb"(?m)^(opcache\.jit *= *)tracing(?=\s*$)")


def no_jit(text):
    if not SIZE.search(text) or not MODE.search(text):
        return text
    text = text.replace(b"; JIT (tracing) enabled for CPU-heavy workloads; requires opcache.enable=1",
                        b"; JIT off: no gain for typical CMS sites, and ionCube disables it anyway. Enable with opcache.jit=tracing + opcache.jit_buffer_size=64M")
    return MODE.sub(rb"\g<1>disable", SIZE.sub(rb"\g<1>0", text))


if rewrite(templates + "/docker-compose.yml", health):
    print("Databases and caches of new accounts are checked every 5 minutes instead of every 1 or 2")
for path in glob.glob(ini_dir + "/8.*.ini"):
    rewrite(path, no_jit)
accounts = 0
for path in sorted(glob.glob(root + "/home/*/php.ini")):
    try:
        folder = os.open(path, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    except OSError:
        continue
    changed = [n for n in os.listdir(folder) if re.fullmatch(r"8\.\d+\.ini", n) and rewrite(n, no_jit, folder)]
    os.close(folder)
    accounts += bool(changed)
if accounts:
    print(f"PHP JIT turned off for {accounts} accounts, it applies after the next restart of their PHP")
PY
}
fewer_checks_no_jit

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
