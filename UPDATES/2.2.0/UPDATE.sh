#!/bin/bash

# each account's file agent is a small binary of its own now and has no podman process above it, about 2 MB instead of 19 MB
# agents that run keep working, they stop after 10 idle minutes and start from the new unit; without the binary the new unit runs opencli like before
FSAGENT_UNIT="${FSAGENT_UNIT:-/etc/systemd/system/openpanel-fsagent@.service}"
FSAGENT_BIN="${FSAGENT_BIN:-/usr/local/opencli/opencli-fsagent}"
FSAGENT_SOCKETS="${FSAGENT_SOCKETS:-/run/openpanel/fs}"
OPENCLI_RELEASE="${OPENCLI_RELEASE:-https://github.com/stefanpejcic/opencli/releases/latest/download}"

# the opencli that started this update may be from before the binary and then didn't download it
get_fsagent() {
    "$FSAGENT_BIN" --version >/dev/null 2>&1 && return 0
    local asset="opencli-fsagent-amd64" sum
    [ "$(uname -m)" = "aarch64" ] && asset="opencli-fsagent-arm64"
    sum=$(curl -fsSL --retry 3 -m 60 "$OPENCLI_RELEASE/SHA256SUMS" | awk -v f="$asset" '$2 == f {print $1}')
    if [ -n "$sum" ] && curl -fsSL --retry 3 -m 300 "$OPENCLI_RELEASE/$asset" -o "$FSAGENT_BIN.new" && [ "$(sha256sum "$FSAGENT_BIN.new" | awk '{print $1}')" = "$sum" ] \
        && chmod 755 "$FSAGENT_BIN.new" && "$FSAGENT_BIN.new" --version >/dev/null 2>&1; then
        mv -f "$FSAGENT_BIN.new" "$FSAGENT_BIN"
        return 0
    fi
    rm -f "$FSAGENT_BIN.new"
    return 1
}

# true when the agent of this account starts and answers
fsagent_answers() {
    timeout 60 /usr/local/opencli/opencli fs-agent --ping "$FSAGENT_SOCKETS/$1.sock" >/dev/null 2>&1
}

update_fsagent_unit() {
    [ -f "$FSAGENT_UNIT" ] || return 0
    if ! get_fsagent; then
        echo "The file agent binary could not be downloaded, the file agents stay as they are, run later: opencli update --cli"
        return 0
    fi
    local new old u sock idle="" bad=""
    new=$(mktemp) && old=$(mktemp) || return 0
    cat > "$new" <<'UNIT'
[Unit]
Description=OpenPanel file agent of %i, the OpenPanel container reaches the account's files through it
Requires=openpanel-fsagent@%i.socket
After=openpanel-fsagent@%i.socket

[Service]
# as the account, inside its rootless user namespace: its own uid and subuids, nothing else on the server
User=%i
WorkingDirectory=/home/%i
Environment=OPENCLI_RAW=1
# only for moving itself under user-<uid>.slice so the account's limits count, it drops this before it reads anything of the account
AmbientCapabilities=CAP_DAC_OVERRIDE
# opencli-fsagent joins podman's namespace of the account, without a working one it's opencli under podman unshare
ExecStart=/bin/sh -c 'export XDG_RUNTIME_DIR=/run/user/$$(id -u); b=/usr/local/opencli/opencli-fsagent; [ -x $$b ] && $$b --version >/dev/null 2>&1 && exec $$b start "$$1"; exec setpriv --inh-caps=-all --ambient-caps=-all /usr/bin/podman unshare /usr/local/opencli/opencli fs-agent "$$1"' sh %i
# it quits by itself after 10 idle minutes, the socket starts it again
Restart=on-failure
RestartSec=2
# no Protect*, Private* or NoNewPrivileges: podman unshare needs newuidmap, and both ways need the account's own mounts
SystemCallFilter=~@reboot @swap @module @raw-io @obsolete
SystemCallErrorNumber=EPERM
SystemCallArchitectures=native
LockPersonality=yes
UNIT
    if cmp -s "$new" "$FSAGENT_UNIT"; then
        rm -f "$new" "$old"
        return 0
    fi
    cp "$FSAGENT_UNIT" "$old"
    install -m 644 "$new" "$FSAGENT_UNIT" && systemctl daemon-reload

    # an agent that runs is not stopped, it could be in the middle of an upload, so the new unit is tried on up to 3 accounts without one
    for sock in "$FSAGENT_SOCKETS"/*.sock; do
        u=$(basename "$sock" .sock)
        [ -S "$sock" ] && [ -d "/run/user/$(id -u "$u" 2>/dev/null)" ] || continue
        systemctl is-active --quiet "openpanel-fsagent@$u.service" && continue
        idle="$idle $u"
        [ "$(wc -w <<<"$idle")" -ge 3 ] && break
    done
    for u in $idle; do
        fsagent_answers "$u" && continue
        # with the old unit too it's this account that is broken, not the new agent
        install -m 644 "$old" "$FSAGENT_UNIT" && systemctl daemon-reload
        systemctl stop "openpanel-fsagent@$u.service" 2>/dev/null
        systemctl reset-failed "openpanel-fsagent@$u.service" "openpanel-fsagent@$u.socket" 2>/dev/null
        systemctl start "openpanel-fsagent@$u.socket"
        if fsagent_answers "$u"; then
            bad=$u
            break
        fi
        install -m 644 "$new" "$FSAGENT_UNIT" && systemctl daemon-reload
    done
    if [ -n "$bad" ]; then
        # agents that were started from the new unit go too, their sockets start them again
        for u in $idle; do systemctl stop "openpanel-fsagent@$u.service" 2>/dev/null; done
        echo "The new file agent of $bad did not answer, the previous one is back and works: journalctl -u openpanel-fsagent@$bad"
    else
        echo "File agents of the accounts use less memory now, running ones switch after 10 idle minutes"
    fi
    rm -f "$new" "$old"
}
update_fsagent_unit

# swappiness=200 took file cache of active accounts first, max takes only program memory, kernels without it (6.12) keep 200
# a script changed by the admin is left alone
RECLAIM_SH="${RECLAIM_SH:-/etc/openpanel/systemd/reclaim.sh}"
update_reclaim() {
    [ "$(sha256sum "$RECLAIM_SH" 2>/dev/null | awk '{print $1}')" = 8e4b2407b42b71b9f5687b3d5b98a5f4fb3093f7772d13c98d8c4040188bc041 ] || return 0
    local new; new=$(mktemp) || return 0
    awk '
        /# swappiness=200 asks for anon only/ { print "        # a short reclaim just fails quietly"; next }
        { sub(/swappiness=200"/, "swappiness=$SWAPPINESS\""); print }
        /^MIN_ANON_MB=/ { print "SWAPPINESS=" }
        /^    id=\$\{cg##/ {
            print "    # max takes anon only, older kernels (6.12) refuse it and with 200 they take file cache first"
            print "    if [ -z \"$SWAPPINESS\" ]; then"
            print "        SWAPPINESS=200"
            print "        echo \"0 swappiness=max\" 2>/dev/null > \"$cg/memory.reclaim\" && SWAPPINESS=max"
            print "    fi"
        }' "$RECLAIM_SH" > "$new"
    bash -n "$new" && install -m 755 "$new" "$RECLAIM_SH" && echo "Idle accounts: only program memory is compressed now, file cache stays"
    rm -f "$new"
}
update_reclaim

# kernel settings most distributions have on already, Debian leaves ptrace_scope and kptr_restrict off; a value is only raised, a stricter one stays
SYSCTL_CONF="${SYSCTL_CONF:-/etc/sysctl.d/90-openpanel.conf}"
harden_sysctl() {
    local k v add=""
    for k in fs.protected_symlinks fs.protected_hardlinks kernel.yama.ptrace_scope kernel.kptr_restrict kernel.dmesg_restrict; do
        v=$(sysctl -n "$k" 2>/dev/null)
        # a key already in our file was put there on install or by the admin
        [ "$v" = 0 ] && ! grep -qE "^[[:space:]]*-?$k[[:space:]]*=" "$SYSCTL_CONF" 2>/dev/null || continue
        sysctl -qw "$k=1" 2>/dev/null && add="$add$k = 1"$'\n'
    done
    [ -n "$add" ] || return 0
    printf '\n# hardening, off by default in this distribution\n%s' "$add" >> "$SYSCTL_CONF"
    echo "Kernel hardening turned on: $(grep -oE '^[^ ]+' <<<"$add" | paste -sd' ')"
}
harden_sysctl

# accounts from before 2.0.36 kept the older memory settings: MariaDB without jemalloc, Elasticsearch and OpenSearch with a fixed 512 MB heap,
# the cron container without a memory target, and Varnish in compose files with a different indentation, which 2.0.36 skipped
# only lines still at an old default are changed, in the accounts and in the template for new ones, nothing is restarted, previous copies go to /root/openpanel-2.2.0-accounts
python3 - <<'PY' || echo "The memory settings of MariaDB, Varnish, Elasticsearch, OpenSearch and cron in the accounts could not be updated."
import copy, glob, os, stat
import yaml

BACKUP = os.environ.get("ACCOUNTS_BACKUP", "/root/openpanel-2.2.0-accounts")
ROOT = os.environ.get("ACCOUNTS_ROOT", "")
# a name without a path is found on amd64 and arm64, where the folders differ
JEMALLOC = "libjemalloc.so.2"
MALLOC = "narenas:1,dirty_decay_ms:1000,muzzy_decay_ms:0"
HEAP = "-Xms512m -Xmx512m"
GOMEMLIMIT = "${CRON_GOMEMLIMIT:-16MiB}"

OLD_ENTRY = [yaml.safe_load(e) for e in (
    r'''["/bin/sh", "-c", "cp /etc/varnish/default.vcl.template /etc/varnish/default.vcl && B=$$(getent ahostsv4 \"$$WEB_SERVER\" | awk 'NR==1{print $$1}') && sed -i \"s|VARNISH_BACKEND_HOST|$${B:-$$WEB_SERVER}|g\" /etc/varnish/default.vcl && exec /usr/local/bin/docker-varnish-entrypoint \"$$@\"", "varnish"]''',
    r'''["/bin/sh", "-c", "cp /etc/varnish/default.vcl.template /etc/varnish/default.vcl && B=$$(getent ahostsv4 \"$$WEB_SERVER\" | awk 'NR==1{print $$1}') && sed -i \"s|VARNISH_BACKEND_HOST|$${B:-$$WEB_SERVER}|g\" /etc/varnish/default.vcl && exec /usr/local/bin/docker-varnish-entrypoint"]''',
    r'''/bin/sh -c "cp /etc/varnish/default.vcl.template /etc/varnish/default.vcl && sed -i 's|VARNISH_BACKEND_HOST|'"$WEB_SERVER"'|g' /etc/varnish/default.vcl && /usr/local/bin/docker-varnish-entrypoint"''',
)]
NEW_ENTRY = r'''["/bin/sh", "-c", "M=$$(cat /sys/fs/cgroup/memory.max 2>/dev/null); case \"$$M\" in ''|*[!0-9]*) M=524288000;; esac; export VARNISH_SIZE=$$((M * 6 / 10 / 1048576))M; cp /etc/varnish/default.vcl.template /etc/varnish/default.vcl && B=$$(getent ahostsv4 \"$$WEB_SERVER\" | awk 'NR==1{print $$1}') && sed -i \"s|VARNISH_BACKEND_HOST|$${B:-$$WEB_SERVER}|g\" /etc/varnish/default.vcl && exec /usr/local/bin/docker-varnish-entrypoint \"$$@\"", "varnish"]'''
NEW_CMD = '["-p", "thread_pools=1", "-p", "thread_pool_min=10", "-p", "vsl_space=16M"]'
OLD_CMDS = [["-n", "/var/lib/varnish"], yaml.safe_load(NEW_CMD), ["-n", "/var/lib/varnish"] + yaml.safe_load(NEW_CMD)]
JAVA = {
    "elasticsearch": ("ES_JAVA_OPTS", r'''["sh", "-c", "for d in data config logs; do [ \"$$(stat -c %u $$d)\" = 1000 ] || chown -R 1000:0 $$d; done; M=$$(cat /sys/fs/cgroup/memory.max 2>/dev/null); case \"$$M\" in ''|*[!0-9]*) M=1073741824;; esac; export ES_JAVA_OPTS=\"-Xms64m -Xmx$$((M / 2 / 1048576))m -XX:G1PeriodicGCInterval=30000\"; exec chroot --userspec=1000:0 --skip-chdir / /usr/local/bin/docker-entrypoint.sh eswrapper"]''',
        r'''["sh", "-c", "M=$$(cat /sys/fs/cgroup/memory.max 2>/dev/null); case \"$$M\" in ''|*[!0-9]*) M=1073741824;; esac; export ES_JAVA_OPTS=\"-Xms64m -Xmx$$((M / 2 / 1048576))m -XX:G1PeriodicGCInterval=30000\"; exec /usr/local/bin/docker-entrypoint.sh eswrapper"]'''),
    "opensearch": ("OPENSEARCH_JAVA_OPTS", r'''["sh", "-c", "for d in data config logs; do [ \"$$(stat -c %u $$d)\" = 1000 ] || chown -R 1000:1000 $$d; done; M=$$(cat /sys/fs/cgroup/memory.max 2>/dev/null); case \"$$M\" in ''|*[!0-9]*) M=1073741824;; esac; export OPENSEARCH_JAVA_OPTS=\"-Xms64m -Xmx$$((M / 2 / 1048576))m -XX:G1PeriodicGCInterval=30000\"; exec chroot --userspec=1000:1000 --skip-chdir / ./opensearch-docker-entrypoint.sh opensearch"]''',
        r'''["sh", "-c", "M=$$(cat /sys/fs/cgroup/memory.max 2>/dev/null); case \"$$M\" in ''|*[!0-9]*) M=1073741824;; esac; export OPENSEARCH_JAVA_OPTS=\"-Xms64m -Xmx$$((M / 2 / 1048576))m -XX:G1PeriodicGCInterval=30000\"; exec ./opensearch-docker-entrypoint.sh opensearch"]'''),
}


# first and last line of a node, a block collection's own end mark is already at the next key
OLD_MONGO = ["CMD-SHELL", 'mongosh --quiet --norc --eval "db.adminCommand({ping: 1}).ok" | grep -q 1']
NEW_MONGO = r"""['CMD-SHELL', 'bash -c "exec 3<>/dev/tcp/127.0.0.1/27017 && printf ''\63\0\0\0\1\0\0\0\0\0\0\0\335\7\0\0\0\0\0\0\0\36\0\0\0\20ping\0\1\0\0\0\2\44db\0\6\0\0\0admin\0\0'' >&3 && timeout 3 head -c 38 <&3 | grep -q ok"']"""
# new installs had this for a day, MongoDB 8.3 does not answer HTTP
HTTP_MONGO = yaml.safe_load(r"""['CMD-SHELL', 'bash -c "exec 3<>/dev/tcp/127.0.0.1/27017 && echo GET / HTTP/1.0 >&3 && echo >&3 && timeout 3 grep -q MongoDB <&3"']""")


def last(n):
    if isinstance(n, yaml.CollectionNode) and not n.flow_style and n.value:
        c = n.value[-1]
        return last(c[1] if isinstance(c, tuple) else c)
    return n.end_mark.line - (1 if n.end_mark.column == 0 and n.end_mark.line > n.start_mark.line else 0)


def pairs(n):
    if not isinstance(n, yaml.MappingNode) or n.flow_style:
        return None
    d = {k.value: (k, v) for k, v in n.value}
    return d if len(d) == len(n.value) else None


# where a variable is in environment, written as a mapping or as a list
def env_line(env, name):
    if env is None or env.flow_style:
        return None
    if isinstance(env, yaml.MappingNode):
        for k, v in env.value:
            if k.value == name:
                return k.start_mark.line, last(v), k.start_mark.column, v.value, False
    elif isinstance(env, yaml.SequenceNode):
        for v in env.value:
            if isinstance(v, yaml.ScalarNode) and v.value.startswith(name + "="):
                return v.start_mark.line, last(v), env.start_mark.column, v.value[len(name) + 1:], True
    return None


def set_env(env, name, value):
    env = copy.deepcopy(env)
    if isinstance(env, dict):
        env.pop(name, None) if value is None else env.__setitem__(name, value)
    else:
        env = [e for e in env if not str(e).startswith(name + "=")] + ([] if value is None else [name + "=" + value])
    return env


# lines to put in place of others as (first, last, new lines) and the service as it has to look after it, None when it isn't an old default
def mariadb(p, svc):
    env = p.get("environment", (None, None))[1]
    img = str(svc.get("image", "")).replace("docker.io/", "").replace("library/", "")
    at = env_line(env, "MYSQL_ROOT_PASSWORD")
    if not img.startswith("mariadb:") or "ubi" in img or not at or env_line(env, "LD_PRELOAD"):
        return None
    ind = " " * at[2]
    new = [ind + "# glibc malloc keeps every per-thread arena after a connection spike, jemalloc gives it back",
           ind + ("- LD_PRELOAD=" if at[4] else "LD_PRELOAD: ") + JEMALLOC]
    svc["environment"] = set_env(svc["environment"], "LD_PRELOAD", JEMALLOC)
    return [(at[1] + 1, at[1], new)]


def cron(p, svc):
    env = p.get("environment", (None, None))[1]
    img = str(svc.get("image", "")).replace("docker.io/", "")
    at = env_line(env, "DOCKER_HOST")
    if img.split(":")[0] != "mcuadros/ofelia" or not at or at[3] != "tcp://docker-proxy:2375" or env_line(env, "GOMEMLIMIT"):
        return None
    ind = " " * at[2]
    new = [ind + "# ofelia frees unused memory at 16 MB already, not a hard limit",
           ind + ("- GOMEMLIMIT=" + GOMEMLIMIT if at[4] else 'GOMEMLIMIT: "%s"' % GOMEMLIMIT)]
    svc["environment"] = set_env(svc["environment"], "GOMEMLIMIT", GOMEMLIMIT)
    return [(at[1] + 1, at[1], new)]


def varnish(p, svc):
    if svc.get("entrypoint") not in OLD_ENTRY or svc.get("command") not in OLD_CMDS:
        return None
    at = env_line(p.get("environment", (None, None))[1], "VARNISH_SIZE")
    if not at or "MALLOC_CONF" in str(svc["environment"]):
        return None
    out = []
    for key, new in (("entrypoint", NEW_ENTRY), ("command", NEW_CMD)):
        k, v = p[key]
        out.append((k.start_mark.line, last(v), [" " * k.start_mark.column + key + ": " + new]))
        svc[key] = yaml.safe_load(new)
    out.append((at[0], at[1], [" " * at[2] + ('- MALLOC_CONF=' + MALLOC if at[4] else 'MALLOC_CONF: "%s"' % MALLOC)]))
    svc["environment"] = set_env(set_env(svc["environment"], "VARNISH_SIZE", None), "MALLOC_CONF", MALLOC)
    return out


def java(p, svc, name):
    var, cmd, before = JAVA[name]
    if "user" in svc or "entrypoint" in svc:
        return None
    pad = " " * p["image"][0].start_mark.column
    new = [pad + "# the image is shared by all accounts and its files belong to nobody here, so root takes over the volumes and the service runs as 1000", pad + 'user: "0:0"', pad + "command: " + cmd]
    # an account that already has the small heap only needs the new command
    if svc.get("command") == yaml.safe_load(before):
        at = p["command"]
        svc["user"], svc["command"] = "0:0", yaml.safe_load(cmd)
        return [(at[0].start_mark.line, last(at[1]), new)]
    env = p.get("environment", (None, None))[1]
    at = env_line(env, var)
    if not at or at[3] != HEAP or len(env.value) < 2 or "command" in svc:
        return None
    end = last(env)
    svc["environment"] = set_env(svc["environment"], var, None)
    svc["user"], svc["command"] = "0:0", yaml.safe_load(cmd)
    return [(at[0], at[1], []), (end + 1, end, new)]


def mongodb(p, svc):
    hc = pairs(p["healthcheck"][1]) if "healthcheck" in p else {}
    if "test" not in hc or svc["healthcheck"]["test"] not in (OLD_MONGO, HTTP_MONGO):
        return None
    k, v = hc["test"]
    svc["healthcheck"]["test"] = yaml.safe_load(NEW_MONGO)
    pad = " " * k.start_mark.column
    return [(k.start_mark.line, last(v), [pad + "# mongosh needs 100 MB and seconds of CPU for every check, this is the ping command as bytes, it needs no login", pad + "test: " + NEW_MONGO])]


def norm(svc):
    svc = dict(svc)
    if isinstance(svc.get("environment"), list):
        svc["environment"] = sorted(map(str, svc["environment"]))
    return svc


def compose(t, count):
    for name in ("mariadb", "varnish", "elasticsearch", "opensearch", "cron", "mongodb"):
        try:
            want = yaml.safe_load(t)
            svc = want["services"][name]
            p = pairs(pairs(pairs(yaml.compose(t, Loader=yaml.SafeLoader))["services"][1])[name][1])
            edits = {"mariadb": mariadb, "varnish": varnish, "cron": cron, "mongodb": mongodb}.get(name, lambda p, s: java(p, s, name))(p, svc) if p else None
            if not edits:
                continue
            lines = t.split("\n")
            for a, b, new in sorted(edits, key=lambda e: (e[0], e[1]), reverse=True):
                lines[a:b + 1] = new
            n = "\n".join(lines)
            got = yaml.safe_load(n)
            want["services"][name], got["services"][name] = norm(svc), norm(got["services"][name])
            # anything else that came out different means the file isn't written the way this expects
            if got == want:
                t = n
                count[name] = count.get(name, 0) + 1
        except Exception:
            continue
    return t


# accounts own their files, so no symlinks or hard links, and written in place to keep the owner, mode and bind mounts
def edit(path, count):
    try:
        fd = os.open(ROOT + path, os.O_RDWR | os.O_NOFOLLOW | os.O_NONBLOCK)
    except OSError:
        return
    with os.fdopen(fd, "r+b") as f:
        st = os.fstat(fd)
        if not stat.S_ISREG(st.st_mode) or st.st_nlink != 1 or st.st_size > 1 << 20:
            return
        data = f.read()
        try:
            text = data.decode()
        except UnicodeDecodeError:
            return
        crlf = "\r\n" in text
        new = compose(text.replace("\r\n", "\n"), count)
        if new == text.replace("\r\n", "\n"):
            return
        keep = BACKUP + path
        os.makedirs(BACKUP, mode=0o700, exist_ok=True)
        os.makedirs(os.path.dirname(keep), exist_ok=True)
        if not os.path.exists(keep):
            with open(keep, "wb") as b:
                b.write(data)
        f.seek(0)
        f.write((new.replace("\n", "\r\n") if crlf else new).encode())
        f.truncate()


homes = [h[len(ROOT):] for h in sorted(glob.glob(ROOT + "/home/*")) if os.path.isdir(h) and not os.path.islink(h)]
count, tpl = {}, {}
for d in ("/etc/openpanel/docker/compose/1.0", "/etc/openpanel/docker/compose/2.0"):
    edit(d + "/docker-compose.yml", tpl)
for h in homes:
    edit(h + "/docker-compose.yml", count)
# half a core is too little for MongoDB to start on a busy server, only new accounts get the whole one
try:
    with open(ROOT + "/etc/openpanel/docker/compose/2.0/.env", "r+") as f:
        old = f.read()
        new = old.replace('MONGODB_CPU="0.5"', 'MONGODB_CPU="1.0"')
        if new != old:
            f.seek(0)
            f.write(new)
            f.truncate()
except OSError:
    pass
if count:
    print("Lower memory use set in the accounts: %s. It applies the next time the service's container is created again, nothing was restarted." % ", ".join("%s in %d" % (k, v) for k, v in count.items()))
if tpl:
    print("Also set in the template for new accounts: %s." % ", ".join(tpl))
if count or tpl:
    print("Previous copies are in %s." % BACKUP)
PY

# the ports of MySQL, MariaDB and PostgreSQL are open only while remote access to them is on
# no database is restarted, an account gets it the next time its database container is created again, previous copies go to /root/openpanel-2.2.0-dbport
move_db_ports() {
    python3 - <<'PY'
import copy, glob, os, re, stat
import yaml

ROOT = os.environ.get("ACCOUNTS_ROOT", "")
BACKUP = os.environ.get("DBPORT_BACKUP", "/root/openpanel-2.2.0-dbport")
LOADER = getattr(yaml, "CSafeLoader", yaml.SafeLoader)
SERVICES = {"mysql": "MYSQL", "mariadb": "MYSQL", "postgres": "POSTGRES"}


# accounts own their files, so no symlinks or hard links, and written in place to keep the owner and mode
def opened(path):
    fd = os.open(ROOT + path, os.O_RDWR | os.O_NOFOLLOW | os.O_NONBLOCK)
    st = os.fstat(fd)
    if not stat.S_ISREG(st.st_mode) or st.st_nlink != 1 or st.st_size > 1 << 20:
        os.close(fd)
        raise OSError("not a plain file")
    return os.fdopen(fd, "r+b")


def save(f, path, old, new):
    keep = BACKUP + path
    os.makedirs(BACKUP, mode=0o700, exist_ok=True)
    os.makedirs(os.path.dirname(keep), exist_ok=True)
    if not os.path.exists(keep):
        with open(os.open(keep, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "wb") as b:
            b.write(old)
    f.seek(0)
    f.write(new)
    f.truncate()
    f.flush()


# only a service with nothing but the port line of our template, one that was changed keeps its port
def compose(text, dbs):
    want = yaml.load(text, LOADER)
    lines, used = text.split("\n"), set()
    root = yaml.compose(text, LOADER)
    services = next(v for k, v in root.value if k.value == "services")
    edits = []
    for name, svc in services.value:
        db = SERVICES.get(name.value)
        if db not in dbs or not isinstance(svc, yaml.MappingNode) or svc.flow_style or want["services"][name.value].get("ports") != ["${%s_PORT}" % db]:
            continue
        key, ports = next(p for p in svc.value if p[0].value == "ports")
        last = ports.value[0].end_mark.line
        edits.append((key.start_mark.line, last, '%sports: "${%s_PUBLISH:-}"' % (" " * key.start_mark.column, db)))
        want["services"][name.value]["ports"] = "${%s_PUBLISH:-}" % db
        used.add(db)
    for a, b, new in sorted(edits, reverse=True):
        lines[a:b + 1] = [new]
    out = "\n".join(lines)
    # anything else that came out different means the file isn't written the way this expects
    if not edits or yaml.load(out, LOADER) != want:
        return text, set()
    return out, used


# "" when remote access is off, None when the port isn't set
def publish(env, db):
    found = re.findall(r'^%s_PORT=[ \t]*["\']?([^"\'\s#]+)' % db, env, re.M)
    if not found:
        return None
    return "" if found[-1].startswith("127.0.0.1:") else "${%s_PORT}" % db


def set_env(env, db, value):
    line = '%s_PUBLISH="%s"' % (db, value)
    env, n = re.subn(r"^%s_PUBLISH=.*$" % db, lambda m: line, env, flags=re.M)
    if n:
        return env
    # next to the port, the last one is the one that counts
    at = list(re.finditer(r"^%s_PORT=.*$" % db, env, re.M))[-1].end()
    return env[:at] + "\n" + line + env[at:]


def move(folder, template=False):
    try:
        with opened(folder + "/docker-compose.yml") as c, opened(folder + "/.env") as e:
            cold, eold = c.read(), e.read()
            crlf = b"\r\n" in cold, b"\r\n" in eold
            ctext, env = cold.decode().replace("\r\n", "\n"), eold.decode().replace("\r\n", "\n")
            values = {db: publish(env, db) for db in ("MYSQL", "POSTGRES")}
            cnew, used = compose(ctext, [db for db in values if values[db] is not None])
            if not used:
                return False
            for db in sorted(used):
                # new accounts start with remote access off
                env = set_env(env, db, "" if template else values[db])
            # .env first, it changes nothing until the compose file uses it
            save(e, folder + "/.env", eold, (env.replace("\n", "\r\n") if crlf[1] else env).encode())
            save(c, folder + "/docker-compose.yml", cold, (cnew.replace("\n", "\r\n") if crlf[0] else cnew).encode())
            return True
    except Exception:
        return False


# the panel wrote this file with 4 spaces once a user added a container, opencli found no services in it then (Tor, image updates, move of a domain)
def two_spaces(folder):
    try:
        with opened(folder + "/docker-compose.yml") as c:
            old = c.read()
            text = old.decode()
            if not re.search(r"^services:[ \t]*\n    [^ \n]", text, re.M):
                return False
            new = re.sub(r"^ +", lambda m: " " * (len(m.group()) // 2), text, flags=re.M)
            if yaml.load(new, LOADER) != yaml.load(text, LOADER):
                return False
            save(c, folder + "/docker-compose.yml", old, new.encode())
            return True
    except Exception:
        return False


for d in ("/etc/openpanel/docker/compose/1.0", "/etc/openpanel/docker/compose/2.0"):
    move(d, True)
homes = [h[len(ROOT):] for h in sorted(glob.glob(ROOT + "/home/*")) if os.path.isdir(h) and not os.path.islink(h)]
n = sum(move(h) for h in homes)
for h in homes:
    two_spaces(h)
if n:
    print("Databases of %d accounts keep their port closed while remote access is off. It applies the next time the database container is created again, nothing was restarted. Previous copies are in %s." % (n, BACKUP))
PY
}

# the older OpenPanel can't open the port in the new files, it keeps running after an update with --no-restart or while a restore isn't done
panel_sets_db_ports() {
    ! podman container exists openpanel 2>/dev/null || podman exec openpanel grep -q SetDatabasePort /openpanel </dev/null 2>/dev/null
}

DBPORT_CRON="${DBPORT_CRON:-/etc/cron.d/openpanel-dbport}"
DBPORT_LATER="${DBPORT_LATER:-/usr/local/sbin/openpanel-dbport}"
update_db_ports() {
    if panel_sets_db_ports; then
        rm -f "$DBPORT_CRON" "$DBPORT_LATER"
        move_db_ports || echo "The database ports of the accounts could not be changed, they stay as they were."
        return 0
    fi
    [ -f "$DBPORT_CRON" ] && return 0
    # accounts work as before until then, both files are removed when it's done
    { echo '#!/bin/bash'; echo 'export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin'; declare -f move_db_ports panel_sets_db_ports update_db_ports; declare -p DBPORT_CRON DBPORT_LATER; echo update_db_ports; } > "$DBPORT_LATER"
    chmod 700 "$DBPORT_LATER"
    echo "*/10 * * * * root $DBPORT_LATER 2>&1 | logger -t openpanel-dbport" > "$DBPORT_CRON"
    echo "Database ports of the accounts are changed after OpenPanel is restarted to the new version."
}
update_db_ports

# ClamAV starts with a scan and stops 10 minutes after the last one now, a panel that depends on it would start it on every recreate,
# also one the admin turned off. CLAMAV_IDLE_STOP=0 in .env keeps it running all the time and keeps the dependency
CLAMAV_COMPOSE="${CLAMAV_COMPOSE:-/root/docker-compose.yml}"
CLAMAV_ENV="${CLAMAV_ENV:-/root/.env}"
clamav_on_demand() {
    grep -qE '^[[:space:]]*-[[:space:]]*clamav[[:space:]]*$' "$CLAMAV_COMPOSE" 2>/dev/null || return 0
    local idle state tmp
    idle=$(grep -E '^CLAMAV_IDLE_STOP=' "$CLAMAV_ENV" 2>/dev/null | tail -n1 | cut -d= -f2- | tr -d "\"' \r")
    state=$(podman inspect --type container clamav --format '{{.State.Running}} {{.HostConfig.RestartPolicy.Name}}' 2>/dev/null)
    [ "$idle" = 0 ] && [ "$state" != "false no" ] && return 0
    tmp=$(mktemp) || return 0
    # written into the same file, its owner and mode stay
    if sed -E 's/^([[:space:]]*)-[[:space:]]*clamav[[:space:]]*$/\1#- clamav/' "$CLAMAV_COMPOSE" > "$tmp" && [ -s "$tmp" ]; then
        cat "$tmp" > "$CLAMAV_COMPOSE"
        [ "$state" = "false no" ] || echo "ClamAV: runs only while files are scanned now, to keep it running all the time set CLAMAV_IDLE_STOP=0 in $CLAMAV_ENV"
    fi
    rm -f "$tmp"
}
# without this line opencli keeps ClamAV running all the time
if [ -f "$CLAMAV_ENV" ] && ! grep -q '^CLAMAV_IDLE_STOP=' "$CLAMAV_ENV"; then
    [ -z "$(tail -c1 "$CLAMAV_ENV")" ] || echo >> "$CLAMAV_ENV"
    printf '# minutes without a scan after which ClamAV stops, the next scan starts it again, 0 keeps it running all the time\nCLAMAV_IDLE_STOP=10\n' >> "$CLAMAV_ENV"
fi
clamav_on_demand

# many short ImunifyAV scans in a row stopped the unit that passes their results to notifications until the next reboot
IMUNIFY_UNIT="${IMUNIFY_UNIT:-/etc/systemd/system/openpanel-imunify-notify.service}"
IMUNIFY_SPOOL="${IMUNIFY_SPOOL:-/var/spool/openpanel-imunify/new}"
fix_imunify_notify() {
    [ -f "$IMUNIFY_UNIT" ] || return 0
    grep -q '^StartLimitIntervalSec=0' "$IMUNIFY_UNIT" && return 0
    # results that waited for more than a day are old news, nobody gets an email about them now
    [ -d "$IMUNIFY_SPOOL" ] && find "$IMUNIFY_SPOOL" -maxdepth 1 -type f -name '*.json' -mmin +1440 -delete
    sed -i -e 's/^\[Service\]$/StartLimitIntervalSec=0\n\n[Service]/' -e '/^ExecStart=/a ExecStartPost=/bin/sleep 2' "$IMUNIFY_UNIT"
    systemctl daemon-reload
    systemctl reset-failed openpanel-imunify-notify.path openpanel-imunify-notify.service 2>/dev/null
    systemctl restart openpanel-imunify-notify.path || echo "ImunifyAV notifications could not be started, run 'opencli imunify hook' by hand."
}
fix_imunify_notify

# the direction of the text comes from each user's language now, the dir option isn't read anymore
PANEL_CONFIG="${PANEL_CONFIG:-/etc/openpanel/openpanel/conf/openpanel.config}"
drop_dir_option() {
    grep -qE '^[[:space:]]*dir[[:space:]]*=' "$PANEL_CONFIG" 2>/dev/null || return 0
    local tmp
    tmp=$(mktemp) || return 0
    # written into the same file, its owner and mode stay
    sed -E '/^[[:space:]]*dir[[:space:]]*=/d' "$PANEL_CONFIG" > "$tmp" && [ -s "$tmp" ] && cat "$tmp" > "$PANEL_CONFIG"
    rm -f "$tmp"
}
drop_dir_option

# new look of the pages for suspended and empty websites and of the welcome mail of a mailbox, a file that was changed on this server stays as it is
PAGES_DIR="${PAGES_DIR:-/etc/openpanel}"
PAGES_RAW="${PAGES_RAW:-https://raw.githubusercontent.com/stefanpejcic/openpanel-configuration/main}"
new_pages() {
    local file sums tmp
    tmp=$(mktemp) || return 0
    while read -r file sums; do
        [ -f "$PAGES_DIR/$file" ] && [ ! -L "$PAGES_DIR/$file" ] || continue
        case " $sums " in *" $(sha256sum "$PAGES_DIR/$file" | cut -d' ' -f1) "*) ;; *) continue ;; esac
        # written into the same file, its owner and mode stay
        curl -fsSL --retry 3 -m 60 "$PAGES_RAW/$file" -o "$tmp" && grep -q '</html>' "$tmp" && cat "$tmp" > "$PAGES_DIR/$file"
    done <<'PAGES'
nginx/default_page.html 49b01e6188a165112f068b28544280eecab6cbdefc91d4b4d4ec5e90c42d3536 58ca55d6b6dfda80c1e7143bf771304a77fbd968526bf3ab3931fa707f29ec37
caddy/templates/suspended_domain.html 9c104a529a9a442a6f56784a755a62206f3da530d30d9137e60aac80bd979b7a
caddy/templates/suspended_user.html 1f079e49ce85050625a8f6e1dcc26e19923704a1695e6772e9ea3a918b254a20
caddy/templates/suspended/billing.html b64c8fbcc8829e22595f89436b71bd37aeffb2644da0cf8f1e2434f0b5c1fadc
caddy/templates/suspended/dmca.html fae5989276311f6fb798db0230a78aa94dfabd2f983ca256563eec65ab4fa48c
caddy/templates/suspended/phishing.html 2b5cf5b1cb578d983c8d8cd7240c8e6e23e5a30902da79cb644b518f3c6f5189
openpanel/custom_code/welcome.html 24a99ab2b10c08dbb98845bd55cac4b62206d3b9f8687f22a91d7c6736be6025
PAGES
    rm -f "$tmp"
}
new_pages

# the setup of OpenAdmin opens after a login only on new servers, this one is already in use even when it has no domain or address for alerts yet
SETUP_SKIP="${SETUP_SKIP:-/etc/openpanel/openadmin/config/quick_start.dismissed}"
skip_setup() {
    [ -e "$SETUP_SKIP" ] || { mkdir -p "$(dirname "$SETUP_SKIP")" && : > "$SETUP_SKIP"; }
}
skip_setup

# Golub 0.5.1 and Gavran 0.3.1 have the design of the panel, servers that use them get the new version, nothing else is switched
MAIL_COMPOSE="${MAIL_COMPOSE:-/usr/local/mail/openmail/compose.yml}"
ROOT_COMPOSE="${ROOT_COMPOSE:-/root/docker-compose.yml}"
ROOT_ENV="${ROOT_ENV:-/root/.env}"
GOLUB_NEW="${GOLUB_NEW:-0.5.1}"
GAVRAN_NEW="${GAVRAN_NEW:-0.3.1}"

# Gavran and Golub read the name, logos and icon from Settings > OpenPanel > Branding at /brand, here only the mount is added, OpenAdmin does the rest
mount_brand() {
    mkdir -p "${BRAND_APPS:-/etc/openpanel/openpanel/brand-apps}"
    python3 - "$ROOT_COMPOSE" gavran "$MAIL_COMPOSE" golub <<'PY'
import sys
import yaml

LINE = "/etc/openpanel/openpanel/brand-apps:/brand:ro"


def add(path, name):
    with open(path) as f:
        text = f.read()
    want = yaml.safe_load(text)
    svc = (want.get("services") or {}).get(name)
    if not isinstance(svc, dict) or any("/brand" == str(v).split(":")[1:2][0] for v in svc.get("volumes") or [] if isinstance(v, str) and ":" in v):
        return
    root = yaml.compose(text)
    node = next(v for k, v in root.value if k.value == "services")
    node = next(v for k, v in node.value if k.value == name)
    if node.flow_style:
        return
    lines = text.split("\n")
    vol = next(((k, v) for k, v in node.value if k.value == "volumes"), None)
    if vol:
        first = vol[1].value[0].start_mark
        if vol[1].flow_style:
            return
        # before the first one, in its style
        lines.insert(first.line, lines[first.line][:first.column] + LINE)
    else:
        key = node.value[0][0].start_mark
        pad = " " * key.column
        lines[key.line:key.line] = [pad + "volumes:", pad + "  - " + LINE]
    svc["volumes"] = [LINE] + list(svc.get("volumes") or [])
    new = "\n".join(lines)
    if yaml.safe_load(new) != want:
        return
    with open(path, "r+") as f:
        f.write(new)
        f.truncate()


for path, name in zip(sys.argv[1::2], sys.argv[2::2]):
    try:
        add(path, name)
    except Exception:
        pass
PY
}
mount_brand

# true for a plain version below the second one, a word like stable or a version the admin raised stays
older() {
    [[ "$1" =~ ^[0-9]+(\.[0-9]+)*$ ]] && [ "$1" != "$2" ] && [ "$(printf '%s\n' "$1" "$2" | sort -V | head -n1)" = "$1" ]
}

# true when the container runs and is not on its second start already
stays_up() {
    sleep "${STAYS_UP_WAIT:-5}"
    [ "$(podman inspect --type container "$1" --format '{{.State.Running}} {{.RestartCount}}' </dev/null 2>/dev/null)" = "true 0" ]
}

# starts one service and leaves the rest alone: podman-compose 1.3 (Debian) ignores --no-deps and recreates what the service depends on
# after any change in the file, without the hash of the running containers it sees no change
up_only() {
    local podman rc
    podman=$(mktemp -p "${WRAP_DIR:-/root}" .podman-XXXXXX) || return 1
    printf '#!/bin/sh\n[ "$1" = ps ] && case "$*" in *config-hash*) exit 0;; esac\nexec podman "$@"\n' > "$podman"
    chmod 700 "$podman"
    (cd "$1" && podman-compose --podman-path "$podman" up -d --no-deps "$2" </dev/null >/dev/null 2>&1)
    rc=$?
    rm -f "$podman"
    return $rc
}

update_golub() {
    local image="ghcr.io/stefanpejcic/golub" old tmp dir
    dir=$(dirname "$MAIL_COMPOSE")
    old=$(grep -oE "^[[:space:]]+image:[[:space:]]*[\"']?$image:[0-9.]+" "$MAIL_COMPOSE" 2>/dev/null | head -n1 | sed 's/.*://')
    older "$old" "$GOLUB_NEW" || return 0
    local runs=""
    podman inspect --type container openadmin_golub --format '{{.State.Running}}' </dev/null 2>/dev/null | grep -qx true && runs=1
    # downloaded first, webmail is away only while the container changes
    if [ -n "$runs" ] && ! podman pull -q "$image:$GOLUB_NEW" </dev/null >/dev/null 2>&1; then
        echo "Golub $GOLUB_NEW could not be downloaded, webmail stays on $old. Run later: opencli email-webmail client golub"
        return 0
    fi
    tmp=$(mktemp) || return 0
    # written into the same file, its owner and mode stay
    if sed -E "s#^([[:space:]]+image:[[:space:]]*[\"']?$image:)${old//./\\.}([\"'[:space:]]|\$)#\1$GOLUB_NEW\2#" "$MAIL_COMPOSE" > "$tmp" && [ -s "$tmp" ]; then
        cat "$tmp" > "$MAIL_COMPOSE"
        if [ -n "$runs" ]; then
            podman rm -f -t 10 openadmin_golub </dev/null >/dev/null 2>&1
            if up_only "$dir" golub && stays_up openadmin_golub; then
                echo "Webmail: Golub updated from $old to $GOLUB_NEW"
            else
                sed -E "s#^([[:space:]]+image:[[:space:]]*[\"']?$image:)${GOLUB_NEW//./\\.}([\"'[:space:]]|\$)#\1$old\2#" "$MAIL_COMPOSE" > "$tmp" && [ -s "$tmp" ] && cat "$tmp" > "$MAIL_COMPOSE"
                podman rm -f openadmin_golub </dev/null >/dev/null 2>&1
                up_only "$dir" golub
                echo "Golub $GOLUB_NEW did not start, webmail is back on $old"
            fi
        fi
    fi
    rm -f "$tmp"
}
update_golub

update_gavran() {
    local image="ghcr.io/stefanpejcic/gavran" ver tmp now new
    grep -qF "$image:\${GAVRAN_VERSION" "$ROOT_COMPOSE" 2>/dev/null || return 0
    ver=$(grep -E '^GAVRAN_VERSION=' "$ROOT_ENV" 2>/dev/null | tail -n1 | cut -d= -f2- | tr -d "\"' \r")
    if older "$ver" "$GAVRAN_NEW"; then
        tmp=$(mktemp) || return 0
        sed -E "s/^(GAVRAN_VERSION=[\"']?)${ver//./\\.}/\1$GAVRAN_NEW/" "$ROOT_ENV" > "$tmp" && [ -s "$tmp" ] && cat "$tmp" > "$ROOT_ENV"
        rm -f "$tmp"
        ver="$GAVRAN_NEW"
    fi
    # only where it's in use, turning the module on downloads it too and makes the secrets
    grep -q '^GAVRAN_EMBED_SECRET=' "${GAVRAN_SECRETS:-/etc/openpanel/gavran/gavran.env}" 2>/dev/null || return 0
    grep -E '^enabled_modules=' "$PANEL_CONFIG" 2>/dev/null | cut -d= -f2- | tr -d "\"' \r" | tr ',' '\n' | grep -qx gavran || return 0
    now=$(podman inspect --type container gavran --format '{{.Image}}' </dev/null 2>/dev/null) || return 0
    podman pull -q "$image:${ver:-stable}" </dev/null >/dev/null 2>&1 || { echo "The new Gavran could not be downloaded, the one that runs stays."; return 0; }
    new=$(podman image inspect "$image:${ver:-stable}" --format '{{.Id}}' </dev/null 2>/dev/null)
    [ -n "$new" ] && [ "$now" != "$new" ] || return 0
    podman rm -f -t 10 gavran </dev/null >/dev/null 2>&1
    if up_only "$(dirname "$ROOT_COMPOSE")" gavran && stays_up gavran; then
        echo "Gavran updated to $(podman image inspect "$new" --format '{{index .Labels "org.opencontainers.image.version"}}' </dev/null 2>/dev/null | grep . || echo "$GAVRAN_NEW")"
    else
        echo "The new Gavran did not start, check: podman logs gavran"
    fi
}
update_gavran

# OpenAdmin turns this into one notification about Graphite, Golub and Gavran and renames the file, so it never asks twice
NEW_LOOK_OFFER="${NEW_LOOK_OFFER:-/etc/openpanel/openadmin/config/new_look.offer}"
offer_new_look() {
    [ -e "$NEW_LOOK_OFFER" ] || [ -e "${NEW_LOOK_OFFER}ed" ] || { mkdir -p "$(dirname "$NEW_LOOK_OFFER")" && : > "$NEW_LOOK_OFFER"; }
}
offer_new_look
