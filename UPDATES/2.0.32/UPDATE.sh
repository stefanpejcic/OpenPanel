#!/bin/bash

# AI assistant: reasoning effort setting, empty leaves it out of requests so the model's default applies
OPENPANEL_CONFIG=/etc/openpanel/openpanel/conf/openpanel.config
if [ -f "$OPENPANEL_CONFIG" ] && grep -q "^\[AI\]" "$OPENPANEL_CONFIG" && ! grep -q "^ai_reasoning_effort=" "$OPENPANEL_CONFIG"; then
    echo "Adding ai_reasoning_effort to the [AI] section of $OPENPANEL_CONFIG..."
    sed -i "/^\[AI\]/a ai_reasoning_effort=" "$OPENPANEL_CONFIG"
fi

# Golub webmail: added next to Roundcube in the mail compose, Roundcube stays the default until the admin switches with: opencli email-webmail client golub
MAIL_DIR=/usr/local/mail/openmail
MAIL_COMPOSE=$MAIL_DIR/compose.yml
MAIL_ENV=$MAIL_DIR/mailserver.env
if [ -f "$MAIL_COMPOSE" ] && ! grep -q '^  golub:' "$MAIL_COMPOSE"; then
    echo "Adding the Golub webmail service to $MAIL_COMPOSE..."
    cp -a "$MAIL_COMPOSE" "$MAIL_COMPOSE.bak-2.0.32"
    golub_block=$(mktemp)
    cat > "$golub_block" <<'BLOCK'
  # alternative webmail, only one of roundcube and golub runs since both use port 8080; switch with: opencli email-webmail client golub
  golub:
    image: ghcr.io/stefanpejcic/golub:0.3.3
    container_name: openadmin_golub
    env_file: golub.env
    restart: always
    depends_on:
      - mailserver
    environment:
      # opencli rewrites these to the hostname with implicit TLS once the mailserver has a certificate
      - GOLUB_IMAP_HOST=mailserver
      - GOLUB_IMAP_TLS=none
      - GOLUB_SMTP_HOST=mailserver
      - GOLUB_SMTP_TLS=none
      - GOLUB_TRUST_PROXY=127.0.0.0/8,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16
    ports:
      - "8080:8080"
    networks:
      - network

BLOCK
    # with a hostname roundcube connects over TLS to it and has it pinned to the public IP, golub does the same
    # roundcube's ssl://<hostname> is what works on this server, OVERRIDE_HOSTNAME can be missing from mailserver.env when the mailserver has a certificate (#1421)
    mail_host=$(grep -m1 -oP 'ROUNDCUBEMAIL_DEFAULT_HOST=ssl://\K[^[:space:]"]+' "$MAIL_COMPOSE" 2>/dev/null)
    [ -n "$mail_host" ] || mail_host=$(grep '^OVERRIDE_HOSTNAME=' "$MAIL_ENV" 2>/dev/null | cut -d= -f2-)
    if [ -n "$mail_host" ]; then
        sed -i -e "s|GOLUB_IMAP_HOST=mailserver|GOLUB_IMAP_HOST=$mail_host|" -e "s|GOLUB_SMTP_HOST=mailserver|GOLUB_SMTP_HOST=$mail_host|" \
               -e "s|GOLUB_IMAP_TLS=none|GOLUB_IMAP_TLS=implicit|" -e "s|GOLUB_SMTP_TLS=none|GOLUB_SMTP_TLS=implicit|" "$golub_block"
        pin=$(grep -A1 'extra_hosts: # opencli domain' "$MAIL_COMPOSE" | sed -n 2p)
        if [ -n "$pin" ]; then
            sed -i "/container_name: openadmin_golub/a\\    extra_hosts: # opencli domain\\n$pin" "$golub_block"
        fi
    fi
    # goes right before postfwd, or before the top-level networks: when there is no postfwd
    if grep -q '^  postfwd:' "$MAIL_COMPOSE"; then
        anchor='^  postfwd:'
    else
        anchor='^networks:'
    fi
    awk -v anchor="$anchor" -v block="$golub_block" '
        !done && $0 ~ anchor { while ((getline l < block) > 0) print l; done = 1 }
        { print }
    ' "$MAIL_COMPOSE" > "$MAIL_COMPOSE.tmp" && mv "$MAIL_COMPOSE.tmp" "$MAIL_COMPOSE"
    rm -f "$golub_block"
fi
# servers that got the golub block from an earlier 2.0.32 beta move up to 0.3.3; only the golub container is recreated, never the mailserver
if [ -f "$MAIL_COMPOSE" ] && grep -qE 'ghcr.io/stefanpejcic/golub:0\.(1|2|3|3\.[0-2])$' "$MAIL_COMPOSE"; then
    echo "Updating Golub webmail to 0.3.3 in $MAIL_COMPOSE..."
    sed -i -E 's#ghcr.io/stefanpejcic/golub:0\.(1|2|3|3\.[0-2])$#ghcr.io/stefanpejcic/golub:0.3.3#' "$MAIL_COMPOSE"
    if podman ps --format '{{.Names}}' | grep -qx openadmin_golub; then
        # pull first so golub is down only for the restart itself
        podman pull -q ghcr.io/stefanpejcic/golub:0.3.3 >/dev/null
        podman stop -t 10 openadmin_golub >/dev/null
        podman rm -f openadmin_golub >/dev/null
        (cd "$MAIL_DIR" && podman-compose up -d --no-deps golub >/dev/null 2>&1)
    fi
fi
if [ -f "$MAIL_ENV" ] && ! grep -q '^WEBMAIL_CLIENT=' "$MAIL_ENV"; then
    printf '\n# webmail client for the users: roundcube or golub, change it with: opencli email-webmail client golub\nWEBMAIL_CLIENT=roundcube\n' >> "$MAIL_ENV"
fi

# mail relay: with PERMIT_DOCKER=connected-networks the mailserver trusts its podman network, and users' containers reach it from that network's gateway,
# so any website could send mail to any address through 10.89.0.x:25 without a login. none makes them log in, like on the public IP; Roundcube and Golub already do.
# the env file covers the next recreate, postconf + reload takes the container networks out of mynetworks now without restarting the mailserver
if [ -f "$MAIL_ENV" ] && grep -q '^PERMIT_DOCKER=connected-networks' "$MAIL_ENV"; then
    echo "Mail server: requiring a login for mail sent from container networks (PERMIT_DOCKER=none)..."
    sed -i 's/^PERMIT_DOCKER=connected-networks.*/PERMIT_DOCKER=none/' "$MAIL_ENV"
    if podman ps --format '{{.Names}}' | grep -qx openadmin_mailserver; then
        subnets=" $(for net in $(podman inspect openadmin_mailserver --format '{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}'); do
            podman network inspect "$net" --format '{{range .Subnets}}{{.Subnet}} {{end}}'
        done | tr '\n' ' ') "
        current=$(podman exec openadmin_mailserver postconf -h mynetworks | tr ',' ' ')
        keep=""
        for entry in $current; do
            case "$subnets" in *" $entry "*) ;; *) keep="$keep $entry" ;; esac
        done
        keep="${keep# }"
        if [ -n "$keep" ] && [ "$keep" != "$(echo $current)" ]; then
            podman exec openadmin_mailserver postconf -e "mynetworks = $keep" && podman exec openadmin_mailserver postfix reload >/dev/null 2>&1
        fi
    fi
fi

# the webmail feature isn't only Roundcube anymore
FEATURES_JSON="/etc/openpanel/openadmin/config/features.json"
if [ -f "$FEATURES_JSON" ] && grep -q '"Webmail (Roundcube)"' "$FEATURES_JSON"; then
    echo "Renaming the webmail feature in $FEATURES_JSON..."
    sed -i -e 's/"title": "Webmail (Roundcube)"/"title": "Webmail"/' \
        -e 's/auto-login to webmail (Roundcube) for email accounts. The Roundcube service must be configured separately./auto-login to webmail (Roundcube or Golub) for email accounts. The webmail service must be configured separately./' "$FEATURES_JSON"
fi

# docker-proxy: deny rules so nothing on the socket-proxy network can create containers, change them or copy files in or out
# the rules are a haproxy template mounted over the image's own, only the compose template for new accounts gets the mount
CONFIG_RAW="${CONFIG_RAW:-https://raw.githubusercontent.com/stefanpejcic/openpanel-configuration/refs/heads/main}"
PROXY_TPL=/etc/openpanel/docker/socket-proxy/haproxy.cfg.template
PROXY_MOUNT="$PROXY_TPL:/usr/local/etc/haproxy/haproxy.cfg.template:ro"
tpl_tmp=$(mktemp)
if wget --timeout=15 --tries=2 -q -O "$tpl_tmp" "$CONFIG_RAW/docker/socket-proxy/haproxy.cfg.template" </dev/null && grep -q "containers/(create|prune)" "$tpl_tmp"; then
    mkdir -p "$(dirname "$PROXY_TPL")"
    cat "$tpl_tmp" > "$PROXY_TPL"
    chmod 644 "$PROXY_TPL"
    echo "Updated $PROXY_TPL"
else
    echo "Could not download the docker-proxy rules, docker-proxy was left as it is. Run this update again later."
fi
rm -f "$tpl_tmp"

# adds the mount after docker-proxy's last volume with that line's indent, checked with the yaml parser, prints "added", "present" or "skip"
proxy_mount() {
    python3 - "$1" "$PROXY_MOUNT" <<'PY' 2>/dev/null || echo skip
import re, sys, yaml
path, mount = sys.argv[1], sys.argv[2]
text = open(path).read()
def proxy_vols(t):
    svc = ((yaml.safe_load(t) or {}).get("services") or {}).get("docker-proxy") or {}
    return [str(v) for v in (svc.get("volumes") or [])]
try:
    vols = proxy_vols(text)
except Exception:
    print("skip"); sys.exit()
if mount in vols:
    print("present"); sys.exit()
lines = text.split("\n")
ind = lambda l: len(l) - len(l.lstrip())
skip = lambda l: not l.strip() or l.lstrip().startswith("#")
# the docker-proxy block, its volumes key, then the last item of that list
top = [i for i, l in enumerate(lines) if re.match(r"^services:\s*$", l)]
if len(top) != 1:
    print("skip"); sys.exit()
first = next((j for j in range(top[0] + 1, len(lines)) if not skip(lines[j])), None)
if first is None:
    print("skip"); sys.exit()
# depends_on in cron and backup has a docker-proxy: line too, only the one at the service indent counts
start = [i for i, l in enumerate(lines) if re.match(r"^\s+['\"]?docker-proxy['\"]?:\s*$", l) and ind(l) == ind(lines[first])]
if len(start) != 1:
    print("skip"); sys.exit()
s0 = start[0]
end = next((j for j in range(s0 + 1, len(lines)) if not skip(lines[j]) and ind(lines[j]) <= ind(lines[s0])), len(lines))
vk = [j for j in range(s0 + 1, end) if re.match(r"^\s*volumes:\s*$", lines[j])]
if len(vk) != 1:
    print("skip"); sys.exit()
items = []
for j in range(vk[0] + 1, end):
    l = lines[j]
    if skip(l):
        continue
    if not l.lstrip().startswith("-") or ind(l) < ind(lines[vk[0]]):
        break
    items.append(j)
if not items:
    print("skip"); sys.exit()
i = items[-1]
indent = re.match(r"^(\s*-\s*)", lines[i]).group(1)
lines.insert(i + 1, indent + mount)
new = "\n".join(lines)
try:
    if mount not in proxy_vols(new):
        print("skip"); sys.exit()
except Exception:
    print("skip"); sys.exit()
open(path + ".op-2032", "w").write(new)
print("added")
PY
}

patch_proxy_compose() {
    local f="$1" res
    res=$(proxy_mount "$f")
    case "$res" in
        added)
            cp -p "$f" "$f.bak-2.0.32"
            # in place so the file keeps its owner and mode
            cat "$f.op-2032" > "$f"
            rm -f "$f.op-2032"
            echo "Added the docker-proxy rules mount to $f"
            return 0 ;;
        present) return 1 ;;
        *)
            rm -f "$f.op-2032"
            echo "Could not add the docker-proxy rules mount to $f (custom docker-proxy setup?), left as it is."
            return 1 ;;
    esac
}

if [ -s "$PROXY_TPL" ]; then
    patch_proxy_compose /etc/openpanel/docker/compose/1.0/docker-compose.yml >/dev/null || true
fi

# the Docker socket for users' own containers is off unless the admin turns it on (OpenAdmin > Settings > OpenPanel, or docker_socket=yes)
if [ -f "$OPENPANEL_CONFIG" ] && ! grep -q "^docker_socket=" "$OPENPANEL_CONFIG"; then
    if grep -q "^\[DOCKER\]" "$OPENPANEL_CONFIG"; then
        sed -i "/^\[DOCKER\]/a docker_socket=no" "$OPENPANEL_CONFIG"
    else
        printf '\n[DOCKER]\ndocker_socket=no\n' >> "$OPENPANEL_CONFIG"
    fi
    echo "Added docker_socket=no to $OPENPANEL_CONFIG"
fi

# WordPress auto-update defaults for new sites (OpenAdmin > Settings > OpenPanel), so opencli config update can change them before OpenAdmin saves the settings once
# the values are what WordPress does on its own, so adding them changes nothing for new sites
if [ -f "$OPENPANEL_CONFIG" ]; then
    grep -q "^\[USERS\]" "$OPENPANEL_CONFIG" || printf '\n[USERS]\n' >> "$OPENPANEL_CONFIG"
    # each one goes right under [USERS], so the list is walked backwards to keep the template's order
    for kv in wp_auto_update_lock=no wp_auto_update_themes=false wp_auto_update_plugins=false wp_auto_update_core=minor; do
        if ! grep -q "^${kv%%=*}=" "$OPENPANEL_CONFIG"; then
            sed -i "/^\[USERS\]/a $kv" "$OPENPANEL_CONFIG"
            echo "Added $kv to $OPENPANEL_CONFIG"
        fi
    done
fi

# the mu-plugin copied into new WordPress sites applies WP_AUTO_UPDATE_PLUGINS and WP_AUTO_UPDATE_THEMES, WordPress only reads WP_AUTO_UPDATE_CORE itself
# without the new copy those two settings do nothing on sites installed after the update
MU_PLUGIN=/etc/openpanel/wordpress/mu-plugin.php
# sha256 of the only earlier stock mu-plugin.php, a file that differs from it was edited by the admin and is left alone
MU_PLUGIN_OLD_SHA=795265944c3af21d397ff1ef2290f06cad96c48b55abb138d1685ef324d3a80e
if [ -f "$MU_PLUGIN" ] && ! grep -q "auto_update_plugin" "$MU_PLUGIN"; then
    if [ "$(sha256sum "$MU_PLUGIN" | cut -d' ' -f1)" != "$MU_PLUGIN_OLD_SHA" ]; then
        echo "$MU_PLUGIN was changed on this server and was left as it is. For automatic plugin and theme updates on new WordPress sites, add the auto_update_plugin and auto_update_theme filters from $CONFIG_RAW/wordpress/mu-plugin.php to it."
    else
        mu_tmp=$(mktemp)
        if wget --timeout=15 --tries=2 -q -O "$mu_tmp" "$CONFIG_RAW/wordpress/mu-plugin.php" </dev/null && grep -q "auto_update_plugin" "$mu_tmp" && grep -q "^<?php" "$mu_tmp"; then
            # in place so the file keeps its owner and mode
            cat "$mu_tmp" > "$MU_PLUGIN"
            echo "Updated $MU_PLUGIN"
        else
            echo "Could not download the WordPress mu-plugin, automatic plugin and theme updates for new sites won't work until this update runs again."
        fi
        rm -f "$mu_tmp"
    fi
fi

# containers set up before this keep what they have, list them so the admin can look
for f in /home/*/docker-compose.yml; do
    [ -f "$f" ] || continue
    python3 - "$f" <<'PY' 2>/dev/null
import os, sys, yaml
path = sys.argv[1]
ctx = os.path.basename(os.path.dirname(path))
try:
    services = (yaml.safe_load(open(path)) or {}).get("services") or {}
except Exception:
    sys.exit()
def is_socket(v):
    src = (v.get("source", "") if isinstance(v, dict) else str(v).split(":")[0]).strip()
    return src.startswith(("/run/user/", "/var/run/user/", "/run/podman")) or "podman.sock" in src or "docker.sock" in src
for name, svc in services.items():
    svc = svc or {}
    if name != "docker-proxy" and any(is_socket(v) for v in (svc.get("volumes") or [])):
        print(f"Warning: {ctx}'s container {name} mounts the podman socket, it can control and mount anything in that account. Remove it from {path} if it isn't needed.")
    nets = svc.get("networks") or []
    if name not in ("cron", "backup", "docker-proxy") and "socket-proxy" in (list(nets) if isinstance(nets, (list, dict)) else []):
        print(f"Warning: {ctx}'s container {name} is on the socket-proxy network, only cron and backup should be. Remove it from that network in {path}.")
PY
done

# varnish: the stable image runs as user varnish since 9.x, which can't write /etc/varnish/default.vcl, so varnish exits and sites behind it get 502 (#1403)
# existing accounts and the templates for new accounts get user: root (root of the account's rootless user), and a varnish that was set up is recreated
# the files are in the account's home, so each one is opened once with O_NOFOLLOW and read, backed up and rewritten through that fd:
# a symlink an account puts in place of the file or of its .bak-2.0.32 can't make root read or write another file
# varnish_fix <compose|vcl> <file> prints "added", "present", "none" or "skip"
varnish_fix() {
    python3 - "$1" "$2" <<'PY' 2>/dev/null || echo skip
import os, re, stat, sys, yaml
kind, path = sys.argv[1], sys.argv[2]
def done(s):
    print(s); sys.exit()
try:
    fd = os.open(path, os.O_RDWR | os.O_NOFOLLOW | os.O_NONBLOCK)
except FileNotFoundError:
    done("none")
except OSError:
    done("skip")
f = os.fdopen(fd, "r+b")
st = os.fstat(fd)
if not stat.S_ISREG(st.st_mode) or st.st_nlink != 1:
    done("skip")
data = f.read()
text = data.decode()
if kind == "vcl":
    # the old template had return (miss) in vcl_hit, which current Varnish doesn't compile
    new = re.sub(r"return[ \t]*\([ \t]*miss[ \t]*\)[ \t]*;.*", "return (pass);  # past ttl and grace, fetch from the backend", text)
    if new == text:
        done("present")
else:
    def svc(t):
        return ((yaml.safe_load(t) or {}).get("services") or {}).get("varnish")
    try:
        v = svc(text)
    except Exception:
        done("skip")
    if not isinstance(v, dict):
        done("none")
    if "user" in v:
        done("present")
    lines = text.split("\n")
    ind = lambda l: len(l) - len(l.lstrip())
    start = [i for i, l in enumerate(lines) if re.match(r"^\s+varnish:\s*$", l)]
    img = [i for s in start for i in range(s + 1, len(lines))
           if re.match(r"^\s+image:\s*['\"]?varnish:", lines[i]) and ind(lines[i]) > ind(lines[s])
           and all(not lines[k].strip() or lines[k].lstrip().startswith("#") or ind(lines[k]) > ind(lines[s]) for k in range(s + 1, i))]
    if len(img) != 1:
        done("skip")
    i = img[0]
    lines.insert(i + 1, " " * ind(lines[i]) + "user: root")
    new = "\n".join(lines)
    try:
        if (svc(new) or {}).get("user") != "root":
            done("skip")
    except Exception:
        done("skip")
# the copy from the first run is kept, O_EXCL also refuses a symlink left under that name
try:
    b = os.open(path + ".bak-2.0.32", os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
except FileExistsError:
    b = None
if b is not None:
    with os.fdopen(b, "wb") as bf:
        bf.write(data)
        os.fchown(b, st.st_uid, st.st_gid)
        os.fchmod(b, stat.S_IMODE(st.st_mode))
# in place: the file keeps its owner and mode, and default.vcl is bind mounted into varnish
f.seek(0)
f.truncate()
f.write(new.encode())
f.close()
print("added")
PY
}

# new accounts are copied from these and the update doesn't download them again
[ "$(varnish_fix compose /etc/openpanel/docker/compose/1.0/docker-compose.yml)" = added ] && echo "Set user: root for varnish in the compose template for new accounts"
[ "$(varnish_fix vcl /etc/openpanel/varnish/default.vcl)" = added ] && echo "Replaced return (miss) in /etc/openpanel/varnish/default.vcl"

for f in /home/*/docker-compose.yml; do
    [ -f "$f" ] || continue
    ctx=$(basename "$(dirname "$f")")
    changed=0
    case "$(varnish_fix compose "$f")" in
        added)
            echo "Set user: root for varnish in $f"
            changed=1 ;;
        skip)
            echo "Could not set user: root for varnish in $f, add it under the varnish service by hand if Varnish Caching is used." ;;
    esac
    vcl="$(dirname "$f")/default.vcl"
    case "$(varnish_fix vcl "$vcl")" in
        added)
            echo "Replaced return (miss) in $vcl"
            changed=1 ;;
        skip)
            echo "Could not check $vcl for return (miss), replace it with return (pass) by hand if Varnish Caching is used." ;;
    esac
    [ "$changed" = 1 ] || continue
    uid=$(id -u "$ctx" 2>/dev/null) || continue
    sock="unix:///run/user/$uid/podman/podman.sock"
    # only accounts that have a varnish container, the others get the fixed files when they turn Varnish Caching on
    CONTAINER_HOST="$sock" timeout 30 podman --remote container exists varnish </dev/null 2>/dev/null || continue
    echo "Recreating varnish for $ctx..."
    CONTAINER_HOST="$sock" timeout 60 podman --remote rm -f varnish >/dev/null 2>&1 </dev/null
    (cd "$(dirname "$f")" && CONTAINER_HOST="$sock" timeout 300 podman-compose up -d --no-deps varnish) >/dev/null 2>&1 </dev/null
    # a VCL that doesn't compile makes varnish restart over and over, it has to keep the same restart count for a few seconds
    sleep 3
    a=$(CONTAINER_HOST="$sock" timeout 30 podman --remote inspect -f '{{.State.Running}} {{.RestartCount}}' varnish 2>/dev/null </dev/null)
    sleep 4
    b=$(CONTAINER_HOST="$sock" timeout 30 podman --remote inspect -f '{{.State.Running}} {{.RestartCount}}' varnish 2>/dev/null </dev/null)
    if [ "${a%% *}" != "true" ] || [ "$a" != "$b" ]; then
        echo "varnish for $ctx does not stay up after the change, see its logs with: podman logs varnish as $ctx (previous files: $f.bak-2.0.32, $vcl.bak-2.0.32)"
    fi
done

# backups: offen/docker-volume-backup v2.51.0 uploads archives smaller than AWS_PART_SIZE to S3 instead of failing, and uploads faster (#1301)
# v2 is a moving tag, every account that has the image pulls it again into its own rootless store and a running, idle backup container is recreated on it
# a backup container that isn't running needs nothing more, activating it is a compose up that creates it from the pulled image
BACKUP_IMAGE=docker.io/offen/docker-volume-backup:v2
BACKUP_LOCK=/var/run/lock/dockervolumebackup.lock
bpod() {
    local t="$1"; shift
    CONTAINER_HOST="$bsock" timeout "$t" podman --remote "$@" </dev/null
}
for f in /home/*/docker-compose.yml; do
    [ -f "$f" ] || continue
    grep -qE '^\s+image: *(docker\.io/)?offen/docker-volume-backup:v2\s*$' "$f" || continue
    home_dir=$(dirname "$f")
    ctx=$(basename "$home_dir")
    bsock="unix:///run/user/$(stat -c '%u' "$home_dir" 2>/dev/null)/podman/podman.sock"
    [ -S "${bsock#unix://}" ] || continue
    # an account that never ran a backup doesn't have the image, it pulls the current one when it does
    bpod 30 image exists "$BACKUP_IMAGE" || continue
    if ! bpod 300 pull -q "$BACKUP_IMAGE" >/dev/null 2>&1; then
        echo "Could not pull $BACKUP_IMAGE for $ctx, run this update again later."
        continue
    fi
    [ "$(bpod 20 inspect -f '{{.State.Running}}' backup 2>/dev/null)" = true ] || continue
    new_id=$(bpod 20 image inspect -f '{{.Id}}' "$BACKUP_IMAGE" 2>/dev/null)
    [ -n "$new_id" ] && [ "$(bpod 20 inspect -f '{{.Image}}' backup 2>/dev/null)" != "$new_id" ] || continue
    # same check as the panel: the lock file stays after every run, only a held lock means a backup is in progress
    if bpod 20 exec backup sh -c "test -f $BACKUP_LOCK && ! flock -n $BACKUP_LOCK true" >/dev/null 2>&1; then
        echo "A backup is running for $ctx, its backup container stays on the old image until it's restarted. Run this update again when the backup is done."
        continue
    fi
    bpod 30 rm -f backup >/dev/null 2>&1
    (cd "$home_dir" && CONTAINER_HOST="$bsock" timeout 120 podman-compose up -d --no-deps backup) >/dev/null 2>&1 </dev/null
    if [ "$(bpod 20 inspect -f '{{.Image}}' backup 2>/dev/null)" = "$new_id" ]; then
        echo "Updated the backup container for $ctx"
    else
        echo "The backup container for $ctx didn't come back after the image update, start it with: cd $home_dir && podman-compose up -d --no-deps backup (as $ctx)"
    fi
done

# .NET applications are new in 2.0.32: the compose template the installer reads, and the module under OpenAdmin > Settings > Modules
CONFIG_RAW="${CONFIG_RAW:-https://raw.githubusercontent.com/stefanpejcic/openpanel-configuration/refs/heads/main}"
DOTNET_TPL=/etc/openpanel/docker/compose/dotnet.yml
dotnet_tmp=$(mktemp)
if wget --timeout=15 --tries=2 -q -O "$dotnet_tmp" "$CONFIG_RAW/docker/compose/dotnet.yml" </dev/null && grep -q "SERVICE_NAME_DOTNET_TAG" "$dotnet_tmp"; then
    mkdir -p "$(dirname "$DOTNET_TPL")"
    cat "$dotnet_tmp" > "$DOTNET_TPL"
    chmod 644 "$DOTNET_TPL"
    echo "Updated $DOTNET_TPL"
else
    echo "Could not download the .NET compose template, .NET apps can't be installed until this update runs again."
fi
rm -f "$dotnet_tmp"

FEATURES_JSON="/etc/openpanel/openadmin/config/features.json"
if [ -f "$FEATURES_JSON" ] && ! jq -e '.[] | select(.name == "dotnet")' "$FEATURES_JSON" >/dev/null 2>&1; then
    echo "Adding the .NET Applications module to $FEATURES_JSON..."
    tmp=$(mktemp)
    if jq '. + [{
        "name": "dotnet",
        "title": ".NET Applications",
        "description": "If enabled, containerized .NET (ASP.NET Core) applications can be setup from the Autoinstaller.",
        "link": "/dotnet",
        "type": "enterprise",
        "help_link": "https://openpanel.com/docs/admin/settings/modules/#dotnet"
    }]' "$FEATURES_JSON" > "$tmp"; then
        # write in place so the file keeps its owner and permissions
        cat "$tmp" > "$FEATURES_JSON"
    else
        echo "Failed to add the .NET Applications module to $FEATURES_JSON"
    fi
    rm -f "$tmp"
fi
