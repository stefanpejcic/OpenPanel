#!/bin/bash

# a cluster update runs this in a systemd unit, with these set podman keeps the containers recreated below in it and systemd kills them when it ends
unset INVOCATION_ID NOTIFY_SOCKET


# the openpanel container gets a broker on the host instead of the root podman socket, it runs only the opencli commands the panel uses
broker_ok=""
if [ -x /usr/local/opencli/opencli ] && /usr/local/opencli/opencli broker --check version >/dev/null 2>&1; then
    # the broker lets this user in, the OpenPanel container runs as it, made first so the socket dir can get its group
    id -u openpanel >/dev/null 2>&1 || useradd --system --user-group --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin openpanel
    if id -u openpanel >/dev/null 2>&1 && [ -f /root/.env ]; then
        sed -i '/^OPENPANEL_UID=/d; /^OPENPANEL_GID=/d' /root/.env
        printf 'OPENPANEL_UID="%s"\nOPENPANEL_GID="%s"\n' "$(id -u openpanel)" "$(id -g openpanel)" >> /root/.env
    fi
    cat > /etc/tmpfiles.d/openpanel-broker.conf <<'UNIT'
# the openpanel user only passes through to its sockets, the other dirs in here stay root-only
d /run/openpanel 0711 root root -
# socket dir of openpanel-broker.service, created at boot and kept so the openpanel container's mount stays valid
d /run/openpanel/broker 0750 root openpanel -
# sockets of openpanel-fsagent@<user>.socket, one per account
d /run/openpanel/fs 0750 root openpanel -
# the openpanel container mounts these read-only, a missing one would keep it from starting, existing ones are left as they are
d /etc/openpanel/openpanel/hooks - - - -
d /etc/openpanel/openpanel/custom_code - - - -
d /etc/openpanel/systemd - - - -
d /etc/openpanel/openadmin - - - -
d /etc/openpanel/modules - - - -
d /etc/openpanel/docker - - - -
d /etc/openpanel/backups - - - -
d /etc/openpanel/skeleton - - - -
UNIT
    systemd-tmpfiles --create /etc/tmpfiles.d/openpanel-broker.conf
    cat > /etc/systemd/system/openpanel-broker.service <<'UNIT'
[Unit]
Description=OpenPanel broker, runs the allowed opencli commands for the OpenPanel container
After=local-fs.target
# the panel asks for its domain and port at startup
Before=podman-compose@root.service

[Service]
# the dir is never removed, the panel container mounts it and wouldn't see a new one
ExecStartPre=/bin/mkdir -p /run/openpanel/broker
ExecStart=/usr/local/opencli/opencli broker
Restart=always
RestartSec=1
# a broker restart must not kill commands that are still running for the panel
KillMode=process
# nothing it runs reboots, loads kernel modules or touches hardware. No Protect*, Private* or NoNewPrivileges here: they give it
# its own mounts and keep newuidmap from working, podman started by it would then break
SystemCallFilter=~@reboot @swap @module @raw-io @obsolete
SystemCallErrorNumber=EPERM
SystemCallArchitectures=native
LockPersonality=yes
CapabilityBoundingSet=~CAP_SYS_BOOT CAP_SYS_MODULE CAP_SYS_RAWIO CAP_SYS_PACCT CAP_WAKE_ALARM

[Install]
WantedBy=multi-user.target
UNIT
    # each account's file agent, runs as the account in its user namespace and is started by its socket
    cat > /etc/systemd/system/openpanel-fsagent@.socket <<'UNIT'
[Unit]
Description=OpenPanel file agent socket of %i

[Socket]
# only the OpenPanel container (group openpanel) can connect, other accounts can't reach this account's agent
ListenStream=/run/openpanel/fs/%i.sock
SocketUser=root
SocketGroup=openpanel
SocketMode=0660
Accept=no

[Install]
WantedBy=sockets.target
UNIT
    cat > /etc/systemd/system/openpanel-fsagent@.service <<'UNIT'
[Unit]
Description=OpenPanel file agent of %i, the OpenPanel container reaches the account's files through it
Requires=openpanel-fsagent@%i.socket
After=openpanel-fsagent@%i.socket

[Service]
# as the account, inside its rootless user namespace: its own uid and subuids, nothing else on the server
User=%i
WorkingDirectory=/home/%i
Environment=OPENCLI_RAW=1
ExecStart=/bin/sh -c 'XDG_RUNTIME_DIR=/run/user/$(id -u) exec /usr/bin/podman unshare /usr/local/opencli/opencli fs-agent "$1"' sh %i
# it quits by itself after 10 idle minutes, the socket starts it again
Restart=on-failure
RestartSec=2
# no Protect*, Private* or NoNewPrivileges: podman unshare needs newuidmap and the account's own mounts
SystemCallFilter=~@reboot @swap @module @raw-io @obsolete
SystemCallErrorNumber=EPERM
SystemCallArchitectures=native
LockPersonality=yes
UNIT
    # root-run agent of the panel's write dirs outside homes, it runs nothing and can't chown or make setuid files
    cat > /etc/systemd/system/openpanel-fsagent-system.socket <<'UNIT'
[Unit]
Description=OpenPanel system file agent socket

[Socket]
# only the OpenPanel container (group openpanel) can connect
ListenStream=/run/openpanel/fs/.system.sock
SocketUser=root
SocketGroup=openpanel
SocketMode=0660
Accept=no

[Install]
WantedBy=sockets.target
UNIT
    cat > /etc/systemd/system/openpanel-fsagent-system.service <<'UNIT'
[Unit]
Description=OpenPanel system file agent, the OpenPanel container writes its dirs outside homes through it
Requires=openpanel-fsagent-system.socket
After=openpanel-fsagent-system.socket

[Service]
Environment=OPENCLI_RAW=1
# Landlock lets the agent read only what is there when it starts
ExecStartPre=+/bin/mkdir -p -m 755 /etc/openpanel/openpanel/grant.revoked
ExecStart=/usr/local/opencli/opencli fs-agent --system
# root, but it can only write the dirs it serves and runs nothing, in /home it opens only the files in SystemHomeFiles
ProtectSystem=strict
ReadWritePaths=-/etc/openpanel/caddy -/etc/openpanel/openpanel/core -/etc/openpanel/openpanel/websites -/etc/openpanel/ftp/users -/etc/bind/zones -/var/mail -/var/log/caddy -/usr/local/mail/openmail/docker-data/dms/config -/home
PrivateTmp=yes
NoNewPrivileges=yes
CapabilityBoundingSet=CAP_DAC_OVERRIDE CAP_DAC_READ_SEARCH CAP_FOWNER
# opencli also puts it under Landlock, it then can't even read anything else
PrivateDevices=yes
ProtectProc=invisible
ProtectClock=yes
ProtectHostname=yes
ProtectKernelLogs=yes
ProtectKernelModules=yes
ProtectKernelTunables=yes
ProtectControlGroups=yes
RestrictNamespaces=yes
RestrictRealtime=yes
RestrictSUIDSGID=yes
LockPersonality=yes
MemoryDenyWriteExecute=yes
# the mariadb client looks up who owns a domain
RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6
SystemCallArchitectures=native
SystemCallFilter=@system-service @sandbox
SystemCallErrorNumber=EPERM
# it quits by itself after 10 idle minutes, the socket starts it again
Restart=on-failure
RestartSec=2
UNIT
    systemctl daemon-reload
    # Landlock lets the system agent read only what is there when it starts, without this dir it refuses every login
    mkdir -p -m 755 /etc/openpanel/openpanel/grant.revoked
    # agents that already run have the previous unit and opencli, their sockets start them again
    systemctl stop 'openpanel-fsagent@*.service' openpanel-fsagent-system.service >/dev/null 2>&1
    systemctl enable --now openpanel-fsagent-system.socket >/dev/null 2>&1
    for f in /home/*/docker-compose.yml; do
        u=$(basename "$(dirname "$f")")
        id -u "$u" >/dev/null 2>&1 && systemctl enable --now "openpanel-fsagent@$u.socket" >/dev/null 2>&1
    done
    systemctl enable openpanel-broker >/dev/null 2>&1
    systemctl restart openpanel-broker
    for _ in $(seq 1 20); do
        if [ "$(OPENCLI_BROKER=/run/openpanel/broker/broker.sock timeout 20 /usr/local/opencli/opencli version 2>/dev/null)" = "$(/usr/local/opencli/opencli version 2>/dev/null)" ]; then
            broker_ok=1
            break
        fi
        sleep 1
    done
    [ -n "$broker_ok" ] && echo "Started openpanel-broker, the OpenPanel container uses it instead of the root podman socket" \
        || echo "openpanel-broker did not answer, the OpenPanel container keeps the root podman socket for now: systemctl status openpanel-broker"
else
    echo "opencli is older than 2.0.40, the OpenPanel container keeps the root podman socket - run opencli update --cli first, then this update again"
fi

# with the file agents answering the panel needs no file caps at all: homes go through each account's agent, its write dirs through the system one
fsagent_ok=""
if [ -n "$broker_ok" ] && timeout 60 /usr/local/opencli/opencli fs-agent --ping /run/openpanel/fs/.system.sock >/dev/null 2>&1; then
    fsagent_ok=1
    first=$(ls /run/openpanel/fs/ 2>/dev/null | grep -v '^\.' | head -1)
    # on a busy server the first start of an agent can take longer than one ping waits
    for _ in 1 2 3; do
        [ -n "$first" ] || break
        timeout 60 /usr/local/opencli/opencli fs-agent --ping "/run/openpanel/fs/$first" >/dev/null 2>&1 && fsagent_ok=1 && break
        fsagent_ok=""
        sleep 5
    done
    if [ -z "$fsagent_ok" ]; then
        echo "The file agent of ${first%.sock} did not answer, the OpenPanel container keeps its file caps for now: systemctl status openpanel-fsagent@${first%.sock}"
    fi
else
    [ -n "$broker_ok" ] && echo "The system file agent did not answer, the OpenPanel container keeps its file caps for now: systemctl status openpanel-fsagent-system"
fi
if [ -n "$fsagent_ok" ]; then
    # only the panel writes these, so they are simply its own
    for d in /etc/openpanel/*/archives /etc/openpanel/matomo/credentials /etc/openpanel/wordpress/screenshots /var/log/openpanel/user; do
        mkdir -p "$d" && chown -R openpanel:openpanel "$d"
    done
    # downloaded lists the panel keeps, an old empty one makes it download them
    for f in php/extensions_table.json openpanel/php/api_versions.json; do
        mkdir -p "$(dirname "/etc/openpanel/$f")"
        [ -s "/etc/openpanel/$f" ] || { echo '{}' > "/etc/openpanel/$f" && touch -d '2000-01-01' "/etc/openpanel/$f"; }
        chown openpanel:openpanel "/etc/openpanel/$f"
    done
    # gavran.env is made on first use as 0600 root:root by OpenAdmin, out of the panel's reach: made now so the chgrp below reaches
    # it, OpenAdmin keeps a file that exists (WriteFile keeps mode and group)
    mkdir -p /etc/openpanel/gavran
    [ -e /etc/openpanel/gavran/gavran.env ] || (umask 077; : > /etc/openpanel/gavran/gavran.env)
    # the webmail keys stay root's, opencli panel-svc logs in and signs with them; an earlier build of this update gave them to the group
    for k in openpanel/golub_sso.key openpanel/dovecot_master.key; do
        [ -e "/etc/openpanel/$k" ] && chgrp root "/etc/openpanel/$k" && chmod 600 "/etc/openpanel/$k"
    done
    # what the panel reads but only root may, its group gets read; opencli rewrites these in place, so owner and mode stay
    for f in openpanel/conf/openpanel.config openpanel/secret.key mysql/container_my.cnf gavran/gavran.env backups/backup.env gavran openpanel/core/users; do
        [ -e "/etc/openpanel/$f" ] && chgrp openpanel "/etc/openpanel/$f" && chmod g+rX,o-rwx "/etc/openpanel/$f"
    done
    # opencli made vhosts, default index.html files, trash indexes and snuffleupagus rules as root inside accounts' homes, the
    # panel now writes them as the account through its file agent: the root-owned ones go to the account (backup.env stays root)
    for c in /home/*/docker-compose.yml; do
        h=${c%/docker-compose.yml}; u=${h##*/}; o=$(stat -c %u:%g "$h")
        [ "${o%%:*}" = 0 ] && continue
        for d in "$h/docker-data/volumes/${u}_webserver_data/_data" "$h/docker-data/volumes/${u}_html_data/_data" "$h/.local/share/Trash" "$h/snuffleupagus"; do
            [ -d "$d" ] && find "$d" -xdev \( -name _backups -o -name .quarantine \) -prune -o -uid 0 -exec chown -h "$o" {} +
        done
        [ -f "$h/resource_usage.txt" ] && [ "$(stat -c %u "$h/resource_usage.txt")" = 0 ] && chown "$o" "$h/resource_usage.txt"
    done
fi

# the openpanel container loses mounts nothing uses (docker binary, socket and contexts, with podman-docker that socket is root's podman one, /lib/modules, host /proc, root's ssh keys), csf only gets read
# and it gets no caps at all once the file agents answer, else just chown/dac_override/fowner/fsetid, the bounding set means nothing it runs can gain more
# no no-new-privileges, on Ubuntu it stacks the crun apparmor profile and blocks signals between the panel's own processes
COMPOSE="${COMPOSE:-/root/docker-compose.yml}"
# the new container is made while the old one still serves, only the stop and start are downtime; false when the old one is back
recreate_panel() {
    local i shim out
    # podman-compose 1.0.6 (Ubuntu 24.04) ignores --no-deps and stops MySQL and Redis too when the config changed, so it gets a podman that only makes the panel
    shim=$(mktemp -d /root/.openpanel-podman.XXXXXX) || return 1
    cat > "$shim/podman" <<'SH'
#!/bin/bash
case "$1" in
    stop|rm|start|restart|kill|run|pod|build|pull) exit 0 ;;
    create) [[ " $* " == *" --name=openpanel "* ]] || exit 0 ;;
esac
exec podman "$@"
SH
    chmod 700 "$shim/podman"
    podman rm -f openpanel_old >/dev/null 2>&1
    podman rename openpanel openpanel_old >/dev/null 2>&1 || { rm -rf "$shim"; return 1; }
    out=$(cd /root && timeout 300 podman-compose --podman-path "$shim/podman" up --no-start --no-deps openpanel </dev/null 2>&1)
    rm -rf "$shim"
    if podman container exists openpanel; then
        podman stop -t 10 openpanel_old </dev/null >/dev/null 2>&1
        if podman start openpanel </dev/null >/dev/null 2>&1; then
            for i in $(seq 1 90); do
                # written once it answers
                if podman exec openpanel sh -c 'grep -q ^ready /run/openpanel.handover.*' </dev/null >/dev/null 2>&1; then
                    podman rm -f openpanel_old >/dev/null 2>&1
                    return 0
                fi
                sleep 1
            done
        fi
        echo "The new openpanel container did not get ready"
    else
        echo "The new openpanel container could not be created: $(grep -i '^error' <<< "$out" | tail -1)"
    fi
    podman rm -f -t 5 openpanel >/dev/null 2>&1
    podman rename openpanel_old openpanel >/dev/null 2>&1
    # its database and cache too, in case something stopped them
    podman start openpanel_mysql openpanel_redis </dev/null >/dev/null 2>&1
    podman start openpanel </dev/null >/dev/null 2>&1
    return 1
}
# only a panel from 2.0.40 on asks the broker for grants, its version is what the container starts from
panel_version=$(sed -n 's/^VERSION="\{0,1\}\([^"]*\)"\{0,1\}$/\1/p' /root/.env 2>/dev/null | head -1)
grants_ok=""
[ "$(printf '%s\n' 2.0.40 "$panel_version" | sort -V | head -1)" = 2.0.40 ] && grants_ok=1
# the panel had the root password of openpanel_mysql, so one that was taken over could set any account's password and log in as it.
# it gets a user of its own that can't read or write logins, the broker changes them; it reads the file when it starts
panel_db=""
if [ -n "$broker_ok" ] && [ -n "$grants_ok" ]; then
    panel_db=$(timeout 120 /usr/local/opencli/opencli db-panel-user </dev/null 2>&1 | tail -1)
    case "$panel_db" in
        changed|present) ;;
        *) echo "OpenPanel keeps its previous database login: $panel_db - run this later: opencli db-panel-user && podman restart openpanel"; panel_db="" ;;
    esac
fi
compose_backup="${COMPOSE_BACKUP:-/root/.docker-compose.yml.2.0.40.bak}"
if [ -f "$COMPOSE" ] && compose_copy=$(mktemp) && cp -p "$COMPOSE" "$compose_copy"; then
    hardened=$(python3 - "$COMPOSE" "$broker_ok" "$fsagent_ok" "$grants_ok" <<'PY' 2>/dev/null || echo "skip it could not be read"
import re, sys, yaml
path, broker_ok, fsagent_ok, grants_ok = sys.argv[1], sys.argv[2] == "1", sys.argv[3] == "1", sys.argv[4] == "1"
text = open(path, newline="").read()
def done(msg):
    print(msg); sys.exit()
try:
    services = yaml.safe_load(text)["services"]
except Exception:
    done("skip it is not valid yaml")
if not isinstance(services.get("openpanel"), dict):
    done("skip it has no openpanel service")

eol = "\r\n" if "\r\n" in text else "\n"
lines = text.replace("\r\n", "\n").split("\n")
start = next((i for i, l in enumerate(lines) if re.match(r"( +)openpanel:\s*(#.*)?$", l)), None)
if start is None:
    done("skip the openpanel service could not be found")
svc_pad = re.match(r" +", lines[start]).group()
end = next((i for i in range(start + 1, len(lines)) if re.match(svc_pad + r"[^ #]", lines[i]) or re.match(r"[^\s#]", lines[i])), len(lines))
block = lines[start + 1:end]
key_pad = next((re.match(r" +", l).group() for l in block if re.match(r" +[a-z_]+:", l)), svc_pad * 2)

drop = re.compile(r"\s*-\s*['\"]?(/usr/bin/docker:|(?:/var)?/run/docker\.sock:|/root/\.docker/?:|/lib/modules:|/proc:/host/proc|/root/\.ssh/?:)")
out, changed = [], False
for l in block:
    if drop.match(l) or re.match(r"\s*#\s*CSF\s*$", l):
        changed = True
        continue
    m = re.match(r"(\s*-\s*)['\"]?/run/podman/podman\.sock:/run/podman/podman\.sock(:ro)?['\"]?(\s.*)?$", l)
    if m and broker_ok:
        out.append(m.group(1) + "/run/openpanel/broker/:/run/openpanel/broker/:ro                                 # opencli broker, instead of the root podman socket")
        changed = True
        continue
    m = re.match(r"(\s*-\s*['\"]?/var/lib/csf/?:/var/lib/csf/?)(['\"]?)(\s.*)?$", l)
    if m:
        l = m.group(1) + ":ro" + m.group(2) + (m.group(3) or "")
        changed = True
    out.append(l)

svc = services["openpanel"]
file_caps = {"CHOWN", "DAC_OVERRIDE", "FOWNER", "FSETID"}
if fsagent_ok and svc.get("cap_add") and set(svc["cap_add"]) <= file_caps:
    # the caps phase 1 kept go, with nothing else in the list
    at = next(i for i, l in enumerate(out) if l.startswith(key_pad + "cap_add:"))
    stop = at + 1
    while stop < len(out) and (re.match(key_pad + r"\s+-", out[stop]) or not out[stop].strip()):
        stop += 1
    del out[at:stop]
    changed = True
# in here and not in the image, so opencli update can swap just the binary in the container of the previous version
env = svc.get("environment") or []
have = set(env) if isinstance(env, dict) else {str(e).split("=")[0] for e in env}
want = ([("HOME", "/tmp"), ("OPENCLI_BROKER", "/run/openpanel/broker/broker.sock")] if broker_ok else []) \
    + ([("OPENPANEL_GRANTS", "1")] if broker_ok and grants_ok else []) \
    + ([("OPENPANEL_FSAGENT", "/run/openpanel/fs")] if fsagent_ok else [])
want = [(k, v) for k, v in want if k not in have]
if want and env:
    env_at = next((i for i, l in enumerate(out) if re.match(key_pad + r"environment:\s*(#.*)?$", l)), None)
    if env_at is None:
        # without them the panel can't reach the broker, so the root podman socket stays too
        done("skip its environment could not be read")
    first = next(l for l in out[env_at + 1:] if l.strip() and not l.lstrip().startswith("#"))
    pad = re.match(r" *", first).group()
    out[env_at + 1:env_at + 1] = [pad + ('%s: "%s"' if isinstance(env, dict) else "- %s=%s") % kv for kv in want]
    changed = True
# root on the host runs or trusts what is in these, the panel only reads them
overlays = [("openpanel/hooks", "opencli hooks"), ("openpanel/custom_code", "startup script, custom css/js"), ("systemd", "boot scripts"),
            ("openadmin", "openadmin settings and logins"), ("modules", "openadmin plugins"), ("docker", "compose templates, selinux module"),
            ("backups", "backup destinations"), ("skeleton", "new account files")]
vols = [str(v) for v in (svc.get("volumes") or [])]
add = []
for d, why in overlays:
    target = "/etc/openpanel/" + d
    if broker_ok and not any(v.split(":")[1].rstrip("/") == target for v in vols if v.count(":") >= 1):
        add.append("%s/:%s/:ro" % (target, target))
        add[-1] = add[-1].ljust(83) + "# " + why
if fsagent_ok and not any(v.split(":")[1].rstrip("/") == "/run/openpanel/fs" for v in vols if v.count(":") >= 1):
    add.append("/run/openpanel/fs/:/run/openpanel/fs/:ro".ljust(83) + "# file agents, homes and the panel's write dirs")
if add:
    # only in volumes:, the tmpfs a first run of this update added has a "- /run" item too
    vol_at = next((i for i, l in enumerate(out) if re.match(key_pad + r"volumes:\s*(#.*)?$", l)), None)
    vol_end = len(out) if vol_at is None else next((i for i in range(vol_at + 1, len(out)) if re.match(key_pad + r"[^\s#-]", out[i])), len(out))
    last = None if vol_at is None else max((i for i in range(vol_at + 1, vol_end) if re.match(r"\s*-\s*['\"]?/", out[i])), default=None)
    if last is None:
        done("skip its volumes could not be found")
    item_pad = re.match(r"(\s*-\s*)", out[last]).group(1)
    out[last + 1:last + 1] = [item_pad + v for v in add]
    changed = True
extra = []
if broker_ok and "user" not in svc:
    extra += [key_pad + "# the panel runs as the openpanel user from /root/.env, root only while that isn't set",
              key_pad + 'user: "${OPENPANEL_UID:-0}:${OPENPANEL_GID:-0}"']
if want and not env:
    out = [l for l in out if not re.match(key_pad + r"environment:", l)]
    extra += [key_pad + "environment:"] + [key_pad + "  - %s=%s" % kv for kv in want]
if fsagent_ok and "group_add" not in svc:
    # the redis image's group owns its socket, dac_override used to get the panel in
    extra += [key_pad + "group_add:", key_pad + '  - "1000"']
if broker_ok and "tmpfs" not in svc:
    # without it later updates and settings changes would restart the container instead of switching without downtime
    extra += [key_pad + "# the panel writes the state of a version switch in here", key_pad + "tmpfs:", key_pad + "  - /run:mode=1777,size=16m"]
if "cap_drop" not in svc and "cap_add" not in svc:
    extra += [key_pad + "cap_drop:", key_pad + "  - ALL"]
    if not fsagent_ok:
        extra += [key_pad + "cap_add:"] + [key_pad + "  - " + c for c in ("CHOWN", "DAC_OVERRIDE", "FOWNER", "FSETID")]
if extra:
    changed = True
    # right after restart:, or at the end of the service
    at = next((i + 1 for i, l in enumerate(out) if l.startswith(key_pad + "restart:")), None)
    if at is None:
        at = len(out)
        while at > 0 and not out[at - 1].strip():
            at -= 1
    out[at:at] = extra
if not changed:
    done("present")

new = eol.join(lines[:start + 1] + out + lines[end:])
try:
    s = yaml.safe_load(new)["services"]["openpanel"]
    assert "ALL" in s.get("cap_drop", ["ALL"]) and s.get("volumes")
    assert not fsagent_ok or not s.get("cap_add")
    assert all(a.split("#")[0].strip() in s["volumes"] for a in add)
    e = s.get("environment") or {}
    e = e if isinstance(e, dict) else dict(str(x).partition("=")[::2] for x in e)
    assert all(str(e.get(k)) == v for k, v in want)
except Exception:
    done("skip the result was not valid")
# written back in place, the inode stays the same
with open(path, "r+", newline="") as f:
    f.write(new); f.truncate()
done("changed")
PY
)
    case "$hardened" in
        changed)
            mv -f "$compose_copy" "$compose_backup"
            echo "OpenPanel container: fewer mounts and capabilities in $COMPOSE, previous copy in $compose_backup"
            if podman container exists openpanel 2>/dev/null; then
                if recreate_panel; then
                    echo "Recreated the openpanel container with the new settings"
                    # opencli update --no-restart (OpenAdmin) asked for a restart that just happened; emptied and not removed, the container mounts this file
                    [ -f /root/openpanel_restart_needed ] && : > /root/openpanel_restart_needed
                    [ "$panel_db" = changed ] && echo "OpenPanel has its own database login now, without password hashes and 2FA keys" && panel_db=present
                else
                    echo "The openpanel container did not start with the new settings, going back to the previous $COMPOSE"
                    cat "$compose_backup" > "$COMPOSE"
                    [ "$panel_db" = changed ] && /usr/local/opencli/opencli db-panel-user --off </dev/null >/dev/null 2>&1 && panel_db=""
                    [ "$(podman inspect -f '{{.State.Running}}' openpanel 2>/dev/null)" = "true" ] \
                        || (cd /root && timeout 300 podman-compose up -d --no-deps --force-recreate openpanel </dev/null >/dev/null 2>&1)
                fi
            fi
            ;;
        present) rm -f "$compose_copy" ;;
        *) rm -f "$compose_copy"; echo "OpenPanel container settings not changed, $COMPOSE ${hardened#skip }" ;;
    esac
fi

# the backup service reads ${BACKUP_ENV_FILE:-./backup.env}: podman-compose in the OpenPanel container runs as the openpanel
# user, it gets a copy of root's 600 backup.env and without this the account's backup container couldn't start from the panel
yaml_ok() {
    python3 -c 'import sys, yaml; yaml.safe_load(open(sys.argv[1]))' "$1" >/dev/null 2>&1
}
# env_file of the backup service in compose file $1, one per line
backup_env_files() {
    python3 -c 'import sys, yaml
s = (yaml.safe_load(open(sys.argv[1])) or {}).get("services") or {}
e = (s.get("backup") or {}).get("env_file") or []
for i in ([e] if isinstance(e, (str, dict)) else e):
    print(i.get("path", "") if isinstance(i, dict) else i)' "$1" 2>/dev/null
}
backup_env_file() {
    local f tmp
    for f in /etc/openpanel/docker/compose/2.0/docker-compose.yml /home/*/docker-compose.yml; do
        [ -f "$f" ] || continue
        if ! yaml_ok "$f"; then
            grep -qE '^[[:space:]]*- \./backup\.env$' "$f" && echo "Skipped $f: it doesn't parse as yaml, its backup service still reads ./backup.env"
            continue
        fi
        backup_env_files "$f" | grep -qx './backup.env' || continue
        cp -p "$f" "$f.bak-2.0.40"
        tmp=$(mktemp)
        # any indent, OpenPanel writes the file back with its own; in place to keep owner, mode and bind mounts
        sed -E 's|^([[:space:]]*)- \./backup\.env$|\1- ${BACKUP_ENV_FILE:-./backup.env}|' "$f" > "$tmp" && cat "$tmp" > "$f"
        rm -f "$tmp"
        if yaml_ok "$f" && backup_env_files "$f" | grep -qxF '${BACKUP_ENV_FILE:-./backup.env}'; then
            rm -f "$f.bak-2.0.40"
            echo "Backup service of $f reads backup.env through OpenPanel's copy"
        else
            cat "$f.bak-2.0.40" > "$f" && rm -f "$f.bak-2.0.40"
            echo "Skipped $f: the env_file change didn't check out, left as it was"
        fi
    done
    return 0
}
backup_env_file

# a domain's mail dir is made by the mail server with its first mail, the backup service mounts it from the start
# and doesn't start while it's missing; new domains get it from domains-add
backup_mail_dirs() {
    local f src
    for f in /home/*/docker-compose.yml; do
        [ -f "$f" ] || continue
        while IFS= read -r src; do
            case "$src" in /var/mail/?*|/home/*/mail/?*) ;; *) continue ;; esac
            case "$src" in *..*) continue ;; esac
            [ -e "$src" ] && continue
            mkdir -p "$src" && chown root:mail "$src" 2>/dev/null; chmod 2755 "$src" && echo "Made $src, the backup service of $f mounts it"
        done < <(sed -n -E 's|^[[:space:]]*- (/[^:]*):/backup/emails/[^:]*:ro$|\1|p' "$f")
    done
    return 0
}
backup_mail_dirs

# grants: the broker signs logins, then it and the file agents act for an account only with its grant; on only once the
# running OpenPanel container carries grants (OPENPANEL_GRANTS in its environment) and the broker made its key
enable_grants() {
    [ -e /etc/openpanel/openpanel/grant.enforce ] && return 0
    local i
    for i in $(seq 1 20); do
        [ -s /etc/openpanel/openpanel/grant.pub ] && break
        sleep 1
    done
    if [ ! -s /etc/openpanel/openpanel/grant.pub ]; then
        echo "Grants not turned on: openpanel-broker made no key, check: systemctl status openpanel-broker"
        return 0
    fi
    local envs
    if podman container exists openpanel 2>/dev/null; then
        envs=$(podman inspect openpanel --format '{{range .Config.Env}}{{println .}}{{end}}' 2>/dev/null)
    else
        # not started yet (no accounts): what it will start with
        envs=$(sed -nE 's/^[[:space:]]*(- )?OPENPANEL_GRANTS(=|: )"?1"?[[:space:]]*$/OPENPANEL_GRANTS=1/p' "$COMPOSE" 2>/dev/null)
    fi
    if ! printf '%s\n' "$envs" | grep -qx 'OPENPANEL_GRANTS=1'; then
        echo "Grants not turned on: the OpenPanel container doesn't ask for them yet, run this update again once OpenPanel runs the new version"
        return 0
    fi
    touch /etc/openpanel/openpanel/grant.enforce && chmod 644 /etc/openpanel/openpanel/grant.enforce
    echo "Grants on: users log in again once, OpenPanel then reaches an account's files and commands only while it's logged in"
}
enable_grants

# the container wasn't recreated above, it still uses the login it started with
if [ "$panel_db" = changed ] && podman container exists openpanel 2>/dev/null; then
    if recreate_panel; then
        echo "OpenPanel has its own database login now, without password hashes and 2FA keys"
    else
        /usr/local/opencli/opencli db-panel-user --off </dev/null >/dev/null 2>&1
        podman restart -t 10 openpanel </dev/null >/dev/null 2>&1
        echo "OpenPanel did not start with its own database login, it uses the previous one"
    fi
fi

# Caddy never closes a domain log it has written to: where a domain was deleted and added back before 2.0.40 it still writes into
# the deleted file and the domain's access.log stays empty, only a restart lets go of it. Websites are away for a few seconds, so
# only where a domain that exists has such a log, and never with a config Caddy wouldn't start with
restart_caddy_deleted_logs() {
    local dir="${CADDY_DIR:-/etc/openpanel/caddy}" pid d stale=0
    [ "$(podman inspect -f '{{.State.Status}}' caddy 2>/dev/null)" = "running" ] || return 0
    pid=$(podman inspect -f '{{.State.Pid}}' caddy 2>/dev/null)
    [ "${pid:-0}" -gt 0 ] 2>/dev/null || return 0
    while IFS= read -r d; do
        [ -f "$dir/domains/$d.conf" ] || [ -f "$dir/suspended_domains/$d.conf" ] && stale=$((stale + 1))
    done < <(find "/proc/$pid/fd" -type l -printf '%l\n' 2>/dev/null | sed -n 's|^/var/log/caddy/domlogs/\([^/]*\)/access\.log (deleted)$|\1|p' | sort -u)
    [ "$stale" -gt 0 ] || return 0
    if ! timeout 120 podman exec caddy caddy validate --config /etc/caddy/Caddyfile </dev/null >/dev/null 2>&1; then
        echo "The access logs of $stale domain(s) stay empty until Caddy is restarted, not done now: it doesn't accept its config. Check: podman exec caddy caddy validate --config /etc/caddy/Caddyfile"
        return 0
    fi
    timeout 120 podman restart -t 10 caddy </dev/null >/dev/null 2>&1
    if [ "$(podman inspect -f '{{.State.Status}}' caddy 2>/dev/null)" = "running" ]; then
        echo "Restarted Caddy, the access logs of $stale domain(s) are written again"
    else
        echo "Caddy did not start again, check: podman logs caddy"
    fi
}
restart_caddy_deleted_logs

# Roundcube kept its database (contacts, identities, settings) inside the container on every mail server installed since 2.0.17: the PHP updates
# left it out to not lose it, and switching to Golub deleted it. It moves to docker-data/roundcube/db, and Roundcube starts on its current image
RC_DIR="${OPENMAIL_DIR:-/usr/local/mail/openmail}"
RC_LINE="./docker-data/roundcube/db:/var/roundcube/db"
rc_moved=""
move_roundcube_db() {
    local f="$RC_DIR/compose.yml" db="$RC_DIR/docker-data/roundcube/db" image running tmp
    [ -f "$f" ] && podman container exists openadmin_roundcube 2>/dev/null || return 0
    grep -q ':/var/roundcube/db' "$f" && return 0
    if ! grep -qE '^ *- .*autologin\.php:/var/www/html/public_html/autologin\.php' "$f"; then
        echo "Roundcube volumes in $f are not the default ones, its database was left inside the container. Add this one by hand: $RC_LINE"
        return 0
    fi
    if [ -e "$db/sqlite.db" ]; then
        echo "$db already has a database that $f doesn't use, Roundcube was left as it is"
        return 0
    fi
    # before anything stops, so webmail isn't away while it downloads; without it the current image is used again
    image=$(podman inspect -f '{{.ImageName}}' openadmin_roundcube 2>/dev/null)
    timeout 100 podman pull -q "$image" </dev/null >/dev/null 2>&1 || echo "Could not pull $image, Roundcube stays on the image it has"
    running=$(podman inspect -f '{{.State.Running}}' openadmin_roundcube 2>/dev/null)
    cp -p "$f" "$f.2.0.40-roundcube.bak"
    tmp=$(awk -v l="$RC_LINE" '{ print } !d && /^ *- .*autologin\.php:\/var\/www\/html\/public_html\/autologin\.php/ { match($0, /^ */); print substr($0, 1, RLENGTH) "- " l; d = 1 }' "$f") && printf '%s\n' "$tmp" > "$f"
    mkdir -p "$db"
    podman stop -t 10 openadmin_roundcube </dev/null >/dev/null 2>&1
    if ! (cd "$RC_DIR" && podman-compose config </dev/null >/dev/null 2>&1) || ! podman cp openadmin_roundcube:/var/roundcube/db/. "$db/" </dev/null || [ ! -s "$db/sqlite.db" ]; then
        cat "$f.2.0.40-roundcube.bak" > "$f"
        rm -f "$db/sqlite.db"
        [ "$running" = "true" ] && podman start openadmin_roundcube </dev/null >/dev/null 2>&1
        echo "Could not copy the Roundcube database out of the container, Roundcube was left as it is"
        return 0
    fi
    # www-data in the roundcube image
    chown -R 33:33 "$db"
    [ "$running" = "true" ] && rc_moved=1
    echo "Roundcube's database moved from its container to $db"
}
move_roundcube_db

# without a certificate for the domain at install, Roundcube got ${VAR:+alt} as its mail server, podman-compose passes that on as text and no login worked
fix_roundcube_host() {
    local f="$RC_DIR/compose.yml"
    grep -q 'ROUNDCUBEMAIL_DEFAULT_HOST=${OVERRIDE_HOSTNAME:+' "$f" 2>/dev/null || return 0
    grep -qE '^OVERRIDE_HOSTNAME=.+' "$RC_DIR/mailserver.env" && return 0
    local tmp
    cp -p "$f" "$f.2.0.40-host.bak"
    tmp=$(sed -E 's/(ROUNDCUBEMAIL_(DEFAULT_HOST|SMTP_SERVER)=)\$\{OVERRIDE_HOSTNAME:\+.*/\1mailserver/; s/(ROUNDCUBEMAIL_(DEFAULT|SMTP)_PORT=)\$\{OVERRIDE_HOSTNAME:\+.*/\1/' "$f") && printf '%s\n' "$tmp" > "$f"
    [ "$(podman inspect -f '{{.State.Running}}' openadmin_roundcube 2>/dev/null)" = "true" ] && rc_moved=1
    echo "Roundcube has the right mail server address now, webmail logins work again"
}
fix_roundcube_host
# roundcube keeps the database file writable for everyone, so the folder is closed instead
[ -d "$RC_DIR/docker-data/roundcube" ] && chmod 700 "$RC_DIR/docker-data/roundcube"

# podman copies the host's /etc/hosts into the webmail container: with "127.0.0.1 <hostname>" there it looked for the mail server
# in itself and webmail logins failed, when email was installed after the domain was set (2.0.40 pins it on install)
pin_webmail_host() {
    local dir="${OPENMAIL_DIR:-/usr/local/mail/openmail}" hosts="${HOSTS_FILE:-/etc/hosts}" f host ip c tmp
    f="$dir/compose.yml"
    [ -f "$f" ] && ! grep -q 'extra_hosts:' "$f" || return 0
    host=$(sed -n 's|.*ROUNDCUBEMAIL_DEFAULT_HOST=ssl://\([A-Za-z0-9.-]*\).*|\1|p' "$f" | head -1)
    [ -n "$host" ] || return 0
    awk -v h="$host" '$1 ~ /^127\./ { for (i = 2; i <= NF && $i !~ /^#/; i++) if ($i == h) f = 1 } END { exit !f }' "$hosts" || return 0
    ip=$(curl -4 -sf -m 5 https://ip.openpanel.com || curl -4 -sf -m 5 https://ifconfig.me/ip)
    [[ "$ip" =~ ^[0-9]+(\.[0-9]+){3}$ ]] || ip=$(ip -4 route get 1.1.1.1 2>/dev/null | sed -n 's/.* src \([0-9.]*\).*/\1/p')
    [ -n "$ip" ] || return 0
    cp -p "$f" "$f.2.0.40.bak"
    tmp=$(awk -v h="$host" -v ip="$ip" '{ print } /container_name: openadmin_(roundcube|golub)[[:space:]]*$/ { match($0, /^ */); s = substr($0, 1, RLENGTH); print s "extra_hosts: # opencli domain"; print s "  - \"" h ":" ip "\"" }' "$f") && printf '%s\n' "$tmp" > "$f"
    if ! (cd "$dir" && podman-compose config </dev/null >/dev/null 2>&1); then
        cat "$f.2.0.40.bak" > "$f"
        echo "Could not add $host to the webmail container, $f is unchanged"
        return 0
    fi
    for c in roundcube golub; do
        [ "$(podman inspect -f '{{.State.Status}}' "openadmin_$c" 2>/dev/null)" = "running" ] || continue
        # podman-compose recreates the mail server along with it because the file changed, mail is away for about 20 seconds
        podman rm -f -t 5 "openadmin_$c" </dev/null >/dev/null 2>&1
        (cd "$dir" && podman-compose up -d --no-deps "$c" </dev/null >/dev/null 2>&1)
        if [ "$(podman inspect -f '{{.State.Status}}' "openadmin_$c" 2>/dev/null)" = "running" ]; then
            echo "Webmail logins work again, it reaches the mail server at $host (the mail server was restarted)"
        else
            echo "Webmail did not start again, run: cd $dir && podman-compose up -d --no-deps $c"
        fi
    done
}
pin_webmail_host

if [ -n "$rc_moved" ]; then
    # the old container has the only other copy of the database, it goes away only now that the copy is on the host
    podman rm -f -t 5 openadmin_roundcube </dev/null >/dev/null 2>&1
    # podman-compose recreates the mail server along with it because the file changed, mail is away for about 20 seconds
    (cd "$RC_DIR" && timeout 120 podman-compose up -d --no-deps roundcube </dev/null >/dev/null 2>&1)
    if [ "$(podman inspect -f '{{.State.Status}}' openadmin_roundcube 2>/dev/null)" = "running" ]; then
        echo "Roundcube now runs PHP $(podman exec openadmin_roundcube php -r 'echo PHP_VERSION;' </dev/null 2>/dev/null) (the mail server was restarted)"
    else
        echo "Roundcube did not start again, run: cd $RC_DIR && podman-compose up -d roundcube"
    fi
fi

# an update over both 2.0.37 and 2.0.38 left their background image updates waiting for each other forever: they are stopped and the fixed scripts run again
image_units() { systemctl list-units --no-legend --plain "openpanel-php-update-*" 2>/dev/null | awk '$3 == "active" {print $1}'; }
# true when all of them only sleep and check, checked twice since the wait loop looks the same between two images
all_waiting() {
    local u p
    for u in $1; do
        p=$(cat "/sys/fs/cgroup$(systemctl show -p ControlGroup --value "$u")/cgroup.procs" 2>/dev/null | xargs -r ps -o comm= -p 2>/dev/null)
        [ -n "$p" ] && ! grep -qvxE "bash|sleep|systemctl|grep" <<< "$p" || return 1
    done
}
units=$(image_units)
if [ "$(wc -w <<< "$units")" -ge 2 ] && all_waiting "$units" && sleep 5 && all_waiting "$units" && [ "$units" = "$(image_units)" ]; then
    echo "The image updates of 2.0.37 and 2.0.38 wait for each other, running them again..."
    systemctl stop $units
    for v in 2.0.37 2.0.38; do
        tmp=$(mktemp)
        if wget --timeout=15 --tries=2 -q -O "$tmp" "${UPDATES_RAW:-https://raw.githubusercontent.com/stefanpejcic/OpenPanel/refs/heads/main/UPDATES}/$v/UPDATE.sh"; then
            timeout 100 bash "$tmp" </dev/null
        else
            echo "Failed to download the $v update, run it by hand: wget -O - https://raw.githubusercontent.com/stefanpejcic/OpenPanel/refs/heads/main/UPDATES/$v/UPDATE.sh | bash"
        fi
        rm -f "$tmp"
    done
fi

# opencli wrote subdomain records into the parent zone without the dot at the end, so DNS had them as sub.example.com.example.com
if [ -x /usr/local/opencli/opencli ] && grep -qs '^zone' /etc/bind/named.conf.local; then
    timeout 300 /usr/local/opencli/opencli domains-dns repair </dev/null || echo "Some DNS zones were not repaired, run: opencli domains-dns repair"
fi
