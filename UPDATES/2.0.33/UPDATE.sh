#!/bin/bash

# Roundcube autologin: passes the browser's timezone, opened from the panel it showed every time in UTC (#1416)
RC_AUTOLOGIN=/usr/local/mail/openmail/roundcube-plugins/autologin.php
if [ -f "$RC_AUTOLOGIN" ] && ! grep -q "_timezone" "$RC_AUTOLOGIN"; then
    echo "Updating Roundcube autologin to use the browser timezone..."
    tmp=$(mktemp)
    # a cut-off download would break autologin, so it has to be complete PHP: linted in the roundcube container, or ending in exit; when that isn't running
    rc_php_ok() {
        grep -q "_timezone" "$1" || return 1
        if [ "$(podman inspect -f '{{.State.Status}}' openadmin_roundcube 2>/dev/null)" = "running" ]; then
            podman exec -i openadmin_roundcube php -l < "$1" >/dev/null 2>&1
        else
            [ "$(grep -v '^[[:space:]]*$' "$1" | tail -n1)" = "exit;" ]
        fi
    }
    if wget -q -O "$tmp" https://raw.githubusercontent.com/stefanpejcic/OpenMail/refs/heads/main/roundcube-plugins/autologin.php && rc_php_ok "$tmp"; then
        # written in place, the file is bind-mounted into the roundcube container and a new inode would not show up there until it's recreated
        cat "$tmp" > "$RC_AUTOLOGIN"
    else
        echo "Failed to download a valid new Roundcube autologin.php, left as it is."
    fi
    rm -f "$tmp"
fi

# n8n templates: WEBHOOK_URL is a deprecated alias of N8N_WEBHOOK_URL since n8n 2.35, task runners are on by default since 2.0 (#1418)
for f in /etc/openpanel/docker/compose/n8n.yml /etc/openpanel/docker/templates/applications.yml; do
    [ -f "$f" ] || continue
    if grep -qE '^      - (WEBHOOK_URL=|N8N_RUNNERS_ENABLED=true$)' "$f"; then
        echo "Updating n8n environment variables in $f..."
        sed -i -e 's/^      - WEBHOOK_URL=/      - N8N_WEBHOOK_URL=/' -e '/^      - N8N_RUNNERS_ENABLED=true$/d' "$f"
    fi
done

# Backups over SSH/SFTP: docker-volume-backup v2.50+ won't connect without the destination's host key, every backup failed with
# "SSH hostname given without a public key or known_hosts" once 2.0.32 pulled the new image (#1426)
# Adds SSH_HOST_PUBLIC_KEY where it's missing, drops quotes podman would pass on as part of the key, and swaps a key of another type
# for the one the panel's SSH client negotiates (ECDSA, then RSA, then ed25519), else reindex/restore fail with "host key mismatch".
if command -v ssh-keyscan >/dev/null 2>&1 && command -v python3 >/dev/null 2>&1; then
    python3 - <<'PY' || echo "Could not check SSH host keys in backup.env files."
import glob, os, re, shutil, subprocess

BACKUP_DIR = "/root/backup-env-2.0.33"
# the panel's Go client (golang.org/x/crypto defaults) picks the first of these the server has
PREFERRED = ["ecdsa-sha2-nistp256", "ecdsa-sha2-nistp384", "ecdsa-sha2-nistp521", "ssh-rsa", "ssh-ed25519"]
LINE = re.compile(r"^\s*([A-Z0-9_]+)\s*=(.*)$")

def unquote(v):
    v = v.strip()
    if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
        v = v[1:-1]
    return v.strip()

def values(lines):
    out = {}
    for l in lines:
        m = LINE.match(l)
        if m:
            out[m.group(1)] = m.group(2)
    return out

scans = {}
def scan(host, port):
    if (host, port) not in scans:
        keys = {}
        try:
            r = subprocess.run(["ssh-keyscan", "-T", "10", "-p", port, host], capture_output=True, text=True, timeout=60)
            for l in r.stdout.splitlines():
                parts = l.split()
                if len(parts) >= 3 and not l.startswith("#"):
                    keys[parts[1]] = parts[1] + " " + parts[2]
        except Exception:
            pass
        scans[(host, port)] = keys
    return scans[(host, port)]

files = ["/etc/openpanel/backups/backup.env"] + sorted(glob.glob("/home/*/backup.env"))
seen = set()
for f in files:
    # symlinked backup.env files share the template, each real file is checked once and written in place so links stay links
    try:
        real = os.path.realpath(f)
    except OSError:
        continue
    if real in seen or not os.path.isfile(real):
        continue
    seen.add(real)
    with open(real) as fh:
        lines = fh.read().split("\n")
    v = values(lines)
    host = unquote(v.get("SSH_HOST_NAME", ""))
    if not host:
        continue
    # the upstream reference documents SSH_IGNORE_HOST_KEY but the setting is read from SSH_INSECURE_IGNORE_HOST_KEY
    ignore = any(unquote(v.get(k, "")).lower() in ("true", "1", "yes") for k in ("SSH_INSECURE_IGNORE_HOST_KEY", "SSH_IGNORE_HOST_KEY"))
    if unquote(v.get("SSH_KNOWN_HOSTS_FILE", "")) or ignore:
        continue
    port = unquote(v.get("SSH_PORT", "")) or "22"
    raw = v.get("SSH_HOST_PUBLIC_KEY")
    current = unquote(raw) if raw is not None else ""

    keys = scan(host, port)
    want = next((keys[t] for t in PREFERRED if t in keys), "")
    new = current
    if not current:
        if not want:
            print(f"{f}: SSH host key of {host}:{port} couldn't be read, backups to it won't run until SSH_HOST_PUBLIC_KEY is set")
            continue
        new = want
    elif want and current != want:
        # only swapped for a key the same server presents now, a key that matches nothing (host key changed?) is left for the admin
        if current in keys.values():
            new = want
        else:
            print(f"{f}: SSH_HOST_PUBLIC_KEY doesn't match any key {host}:{port} presents now, left as it is")
    if new == current and raw is not None and raw.strip() == current:
        continue

    entry = "SSH_HOST_PUBLIC_KEY=" + new
    idx = next((i for i, l in enumerate(lines) if LINE.match(l) and LINE.match(l).group(1) == "SSH_HOST_PUBLIC_KEY"), None)
    if idx is None:
        idx = next((i for i, l in enumerate(lines) if re.match(r"^\s*#\s*SSH_HOST_PUBLIC_KEY\s*=", l)), None)
    if idx is not None:
        lines[idx] = entry
    else:
        after = next(i for i, l in enumerate(lines) if LINE.match(l) and LINE.match(l).group(1) == "SSH_HOST_NAME")
        lines.insert(after + 1, entry)

    os.makedirs(BACKUP_DIR, mode=0o700, exist_ok=True)
    name = "template" if real.startswith("/etc/") else os.path.basename(os.path.dirname(real))
    shutil.copy2(real, os.path.join(BACKUP_DIR, name + ".backup.env"))
    with open(real, "w") as fh:
        fh.write("\n".join(lines))
    print(f"Set the SSH host key of {host}:{port} in {f}")
PY
fi

# https://github.com/stefanpejcic/OpenPanel/issues/1421
MAIL_DIR=/usr/local/mail/openmail
MAIL_COMPOSE=$MAIL_DIR/compose.yml
if [ -f "$MAIL_COMPOSE" ]; then
    # prints the roundcube hostname when golub still has the factory plain-text values and roundcube uses ssl://, else nothing
    golub_tls_host=$(python3 - "$MAIL_COMPOSE" <<'PY' 2>/dev/null
import sys, yaml
s = (yaml.safe_load(open(sys.argv[1])) or {}).get("services") or {}
def env(name):
    e = (s.get(name) or {}).get("environment") or {}
    if isinstance(e, list):
        e = dict(str(x).split("=", 1) for x in e if "=" in str(x))
    return {k: str(v) for k, v in e.items()}
g, r = env("golub"), env("roundcube")
factory = {"GOLUB_IMAP_HOST": "mailserver", "GOLUB_IMAP_TLS": "none", "GOLUB_SMTP_HOST": "mailserver", "GOLUB_SMTP_TLS": "none"}
host = r.get("ROUNDCUBEMAIL_DEFAULT_HOST", "")
if "golub" in s and all(g.get(k) == v for k, v in factory.items()) and host.startswith("ssl://") and host[6:]:
    print(host[6:])
PY
)
    if [ -n "$golub_tls_host" ]; then
        echo "Pointing Golub webmail at $golub_tls_host with TLS in $MAIL_COMPOSE..."
        cp -p "$MAIL_COMPOSE" "$MAIL_COMPOSE.bak-2.0.33"
        tmp=$(mktemp)
        cat "$MAIL_COMPOSE" > "$tmp"
        sed -i -e "s|GOLUB_IMAP_HOST=mailserver\$|GOLUB_IMAP_HOST=$golub_tls_host|" -e "s|GOLUB_SMTP_HOST=mailserver\$|GOLUB_SMTP_HOST=$golub_tls_host|" \
               -e "s|GOLUB_IMAP_TLS=none\$|GOLUB_IMAP_TLS=implicit|" -e "s|GOLUB_SMTP_TLS=none\$|GOLUB_SMTP_TLS=implicit|" "$tmp"
        # the pin opencli domain writes under roundcube, copied as it is under golub when golub has none
        pin=$(grep -A1 'extra_hosts: # opencli domain' "$tmp" | sed -n 2p)
        if [ -n "$pin" ] && ! sed -n '/container_name: openadmin_golub/,+1p' "$tmp" | grep -q 'extra_hosts:'; then
            hdr=$(grep -m1 'extra_hosts: # opencli domain' "$tmp")
            awk -v h="$hdr" -v p="$pin" '{ print } /container_name: openadmin_golub/ { print h; print p }' "$tmp" > "$tmp.2" && cat "$tmp.2" > "$tmp"
            rm -f "$tmp.2"
        fi
        ok=$(python3 - "$tmp" "$golub_tls_host" <<'PY' 2>/dev/null
import sys, yaml
g = ((yaml.safe_load(open(sys.argv[1])) or {}).get("services") or {}).get("golub") or {}
e = dict(str(x).split("=", 1) for x in (g.get("environment") or []) if "=" in str(x))
want = {"GOLUB_IMAP_HOST": sys.argv[2], "GOLUB_SMTP_HOST": sys.argv[2], "GOLUB_IMAP_TLS": "implicit", "GOLUB_SMTP_TLS": "implicit"}
print("ok" if all(e.get(k) == v for k, v in want.items()) else "")
PY
)
        if [ "$ok" = ok ]; then
            # in place so the file keeps its owner and mode
            cat "$tmp" > "$MAIL_COMPOSE"
            rm -f "$MAIL_COMPOSE.bak-2.0.33"
            # the environment is read when the container is created, a running golub is recreated, roundcube and the mailserver are not touched
            if podman ps --format '{{.Names}}' | grep -qx openadmin_golub; then
                podman stop -t 10 openadmin_golub >/dev/null
                podman rm -f openadmin_golub >/dev/null
                (cd "$MAIL_DIR" && timeout 120 podman-compose up -d --no-deps golub >/dev/null 2>&1 </dev/null)
                podman ps --format '{{.Names}}' | grep -qx openadmin_golub || echo "Golub didn't start again, start it with: cd $MAIL_DIR && podman-compose up -d --no-deps golub"
            fi
        else
            echo "Could not point Golub at $golub_tls_host in $MAIL_COMPOSE, left as it is. Run: opencli domain set $golub_tls_host"
            rm -f "$MAIL_COMPOSE.bak-2.0.33"
        fi
        rm -f "$tmp"
    fi
fi

# docker-proxy: 2.0.32 installed the haproxy template from main, whose rules read /tmp/self-refs.lst since openpanel-configuration d5805c2,
# but not the entrypoint that writes that list, so docker-proxy of every account created after the update exits at start (#1444)
# Both files come from that commit, the entrypoint is mounted next to the template wherever the template is mounted, the broken proxies are recreated
PROXY_RAW=https://raw.githubusercontent.com/stefanpejcic/openpanel-configuration/d5805c2f94d0bf01a95dae1676dbeebcc83219dd
PROXY_DIR=/etc/openpanel/docker/socket-proxy
PROXY_TPL=$PROXY_DIR/haproxy.cfg.template
PROXY_EP=$PROXY_DIR/docker-entrypoint.sh
PROXY_TPL_MOUNT="$PROXY_TPL:/usr/local/etc/haproxy/haproxy.cfg.template:ro"
PROXY_EP_MOUNT="$PROXY_EP:/usr/local/bin/docker-entrypoint.sh:ro"
PROXY_COMPOSE_TPL=/etc/openpanel/docker/compose/1.0/docker-compose.yml

# prints "added", "present" or "skip"; adds the mount after docker-proxy's last volume with that line's indent, checked with the yaml parser
# needs, when given, a mount that docker-proxy must already have, else "none"
proxy_add_mount() {
    python3 - "$1" "$2" "${3:-}" <<'PY' 2>/dev/null || echo skip
import re, sys, yaml
path, mount, needs = sys.argv[1], sys.argv[2], sys.argv[3]
text = open(path).read()
def proxy_vols(t):
    svc = ((yaml.safe_load(t) or {}).get("services") or {}).get("docker-proxy") or {}
    return [str(v) for v in (svc.get("volumes") or [])]
try:
    vols = proxy_vols(text)
except Exception:
    print("skip"); sys.exit()
if needs and needs not in vols:
    print("none"); sys.exit()
if mount in vols:
    print("present"); sys.exit()
lines = text.split("\n")
ind = lambda l: len(l) - len(l.lstrip())
skip = lambda l: not l.strip() or l.lstrip().startswith("#")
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
lines.insert(i + 1, re.match(r"^(\s*-\s*)", lines[i]).group(1) + mount)
new = "\n".join(lines)
try:
    if mount not in proxy_vols(new):
        print("skip"); sys.exit()
except Exception:
    print("skip"); sys.exit()
open(path + ".op-2033", "w").write(new)
print("added")
PY
}

# prints the result of proxy_add_mount, an added mount is written in place so the file keeps its owner and mode
proxy_patch() {
    local f="$1" res
    res=$(proxy_add_mount "$@")
    if [ "$res" = added ]; then
        cp -p "$f" "$f.bak-2.0.33"
        cat "$f.op-2033" > "$f"
    fi
    rm -f "$f.op-2033"
    echo "$res"
}

# a bind mount of a file that didn't exist yet leaves an empty directory in its place, which can't be written over,
# and a docker-proxy created with that directory mounted has to be created again once the file is there
proxy_dirs=0
for p in "$PROXY_EP" "$PROXY_TPL"; do
    if [ -d "$p" ] && rmdir "$p" 2>/dev/null; then
        echo "Removed the empty directory $p, the file goes in its place"
        proxy_dirs=1
    fi
done

ep_tmp=$(mktemp)
tpl_tmp=$(mktemp)
if [ -d "$PROXY_EP" ] || [ -d "$PROXY_TPL" ]; then
    echo "$PROXY_EP or $PROXY_TPL is a directory with files in it, docker-proxy was left as it is. Move it away and run this update again."
elif wget --timeout=15 --tries=2 -q -O "$ep_tmp" "$PROXY_RAW/docker/socket-proxy/docker-entrypoint.sh" </dev/null \
    && [ "$(head -n1 "$ep_tmp")" = "#!/bin/sh" ] && grep -q "/tmp/self-refs.lst" "$ep_tmp" && sh -n "$ep_tmp" \
    && [ "$(grep -v '^[[:space:]]*$' "$ep_tmp" | tail -n1)" = 'exec "$@"' ] \
    && wget --timeout=15 --tries=2 -q -O "$tpl_tmp" "$PROXY_RAW/docker/socket-proxy/haproxy.cfg.template" </dev/null \
    && grep -q "containers/(create|prune)" "$tpl_tmp" && grep -q "self-refs.lst" "$tpl_tmp"; then
    mkdir -p "$PROXY_DIR"
    cat "$ep_tmp" > "$PROXY_EP"
    chmod 755 "$PROXY_EP"

    # new accounts: the template and then the entrypoint, the compose template of a server where the 2.0.32 download failed has neither
    proxy_ok=1
    for m in "$PROXY_TPL_MOUNT" "$PROXY_EP_MOUNT"; do
        case "$(proxy_patch "$PROXY_COMPOSE_TPL" "$m")" in
            added|present) ;;
            *) proxy_ok=0 ;;
        esac
    done
    [ "$proxy_ok" = 1 ] || echo "Could not add the docker-proxy mounts to $PROXY_COMPOSE_TPL (custom docker-proxy setup?), add $PROXY_TPL_MOUNT and $PROXY_EP_MOUNT under docker-proxy's volumes by hand."

    # existing accounts: only the ones that mount the template, the others run the image's own rules and entrypoint
    proxy_users=""
    for f in /home/*/docker-compose.yml; do
        [ -f "$f" ] || continue
        ctx=$(basename "$(dirname "$f")")
        case "$(proxy_patch "$f" "$PROXY_EP_MOUNT" "$PROXY_TPL_MOUNT")" in
            added)
                echo "Added the docker-proxy entrypoint mount to $f"
                proxy_users="$proxy_users $ctx" ;;
            present)
                [ "$proxy_dirs" = 1 ] && proxy_users="$proxy_users $ctx" ;;
            none) ;;
            *)
                echo "Could not add the docker-proxy entrypoint mount to $f, add $PROXY_EP_MOUNT under docker-proxy's volumes by hand."
                proxy_ok=0 ;;
        esac
    done

    # the template with the ID rules only once nothing mounts it without the entrypoint, a proxy started with it and without the list exits
    # (a missing template is written either way, the compose template mounts it now)
    if [ "$proxy_ok" = 1 ] || [ ! -s "$PROXY_TPL" ]; then
        cat "$tpl_tmp" > "$PROXY_TPL"
        chmod 644 "$PROXY_TPL"
    elif grep -q "self-refs.lst" "$PROXY_TPL" 2>/dev/null; then
        echo "docker-proxy of the accounts listed above won't start until the entrypoint mount is added, then run as the user: podman rm -f docker-proxy && podman-compose up -d docker-proxy"
    fi

    # the mounts are read when the container is created: a running docker-proxy, or one cron needs, is created again, a stopped one is removed
    # and opencli creates it from the new file the next time it needs it
    ppod() {
        local t="$1"; shift
        CONTAINER_HOST="$psock" timeout "$t" podman --remote "$@" </dev/null
    }
    for ctx in $proxy_users; do
        home_dir=/home/$ctx
        psock="unix:///run/user/$(stat -c '%u' "$home_dir" 2>/dev/null)/podman/podman.sock"
        [ -S "${psock#unix://}" ] || continue
        ppod 30 container exists docker-proxy 2>/dev/null || continue
        if [ "$(ppod 20 inspect -f '{{.State.Running}}' docker-proxy 2>/dev/null)" = true ] \
            || [ "$(ppod 20 inspect -f '{{.State.Running}}' cron 2>/dev/null)" = true ]; then
            ppod 60 rm -f docker-proxy >/dev/null 2>&1
            (cd "$home_dir" && CONTAINER_HOST="$psock" timeout 120 podman-compose up -d --no-deps docker-proxy) >/dev/null 2>&1 </dev/null
            sleep 3
            if [ "$(ppod 20 inspect -f '{{.State.Running}}' docker-proxy 2>/dev/null)" = true ]; then
                echo "Recreated docker-proxy for $ctx"
            else
                echo "docker-proxy for $ctx didn't start after the update, see its logs with: podman logs docker-proxy (as $ctx)"
            fi
        else
            ppod 60 rm -f docker-proxy >/dev/null 2>&1
        fi
    done
else
    echo "Could not download the docker-proxy entrypoint, docker-proxy was left as it is. Run this update again later."
fi
rm -f "$ep_tmp" "$tpl_tmp"

# mail.<domain> gets its own certificate so mail apps that connect to it don't get a name mismatch, served by SNI in Dovecot and Postfix (#1432)
# opencli email-sni sync adds the Caddy import, a site for every domain whose mail. resolves here, and the Dovecot/Postfix config once Caddy has the certificates
CRON_FILE=/etc/cron.d/openpanel
if [ -f "$CRON_FILE" ] && ! grep -q "opencli email-sni" "$CRON_FILE"; then
    # in place, the file keeps its mode (cron ignores a group or world writable one)
    printf '%s\n' '45 */4 * * * root /usr/local/bin/opencli email-sni sync --quiet && echo "$(date) Synced mail.<domain> certificates for the mailserver" >> /var/log/openpanel/admin/cron.log' >> "$CRON_FILE"
    echo "Added the opencli email-sni cron job to $CRON_FILE"
fi
if opencli email-sni list >/dev/null 2>&1; then
    # every domain gets a DNS check and new certificates are waited for, so it runs on its own and at most 20 new domains go per run
    mkdir -p /var/log/openpanel/admin
    nohup opencli email-sni sync >/var/log/openpanel/admin/email-sni.log 2>&1 </dev/null &
    echo "Setting up mail.<domain> certificates in the background, see /var/log/openpanel/admin/email-sni.log"
else
    echo "opencli has no email-sni command yet, mail.<domain> certificates are set up by the cron job once it's updated."
fi

# Firewall: csf's allow and deny lists only sat on INPUT, published container ports are DNATed and pass through FORWARD, so an IP that
# lfd or csf -d blocked could still reach mail, FTP, DNS, the panel and phpMyAdmin (#1466). csfpost.sh now sends that traffic through
# csf's LOCALINPUT chain first, and the rule is added right away so no csf restart is needed.
CSFPOST=/usr/local/csf/bin/csfpost.sh
if [ -f "$CSFPOST" ] && grep -q "podman+" "$CSFPOST" && ! grep -q "FORWARD 1 ! -i podman+ -o podman+ -j LOCALINPUT" "$CSFPOST"; then
    echo "Applying csf allow and deny lists to published container ports..."
    cat >> "$CSFPOST" <<'EOF'
# csf only hooks its allow and deny lists into INPUT, published container ports are DNATed and pass through FORWARD,
# so an IP lfd blocked could still reach mail, FTP, DNS, the panel and phpMyAdmin (#1466). Has to stay above the ACCEPT rules.
for ipt in iptables ip6tables; do
  $ipt -S LOCALINPUT >/dev/null 2>&1 || continue
  while $ipt -D FORWARD ! -i podman+ -o podman+ -j LOCALINPUT 2>/dev/null; do :; done
  $ipt -I FORWARD 1 ! -i podman+ -o podman+ -j LOCALINPUT
done
EOF
    for ipt in iptables ip6tables; do
        $ipt -S LOCALINPUT >/dev/null 2>&1 || continue
        $ipt -C FORWARD ! -i podman+ -o podman+ -j LOCALINPUT 2>/dev/null || $ipt -I FORWARD 1 ! -i podman+ -o podman+ -j LOCALINPUT
    done
fi
