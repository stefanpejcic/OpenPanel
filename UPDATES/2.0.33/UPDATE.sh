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

# no-new-privileges: podman ignores the no_new_privileges key user-add wrote to containers.conf, so every container ran without it (setuid binaries inside could raise privileges)
# it's set per service now, in the templates for new accounts and in each account's compose, running containers get it the next time they're recreated
# the files are in the account's home, so each one is opened once with O_NOFOLLOW and read, backed up and rewritten through that fd, like the varnish fix in 2.0.32
# nnp_fix <compose|tpl> <file> prints "added", "present", "none" or "skip"
nnp_fix() {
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
# the app templates (nodejs.yml and the like) hold one service without the services: key
def services(t):
    d = yaml.safe_load("services:\n" + t if kind == "tpl" else t) or {}
    return {k: v for k, v in (d.get("services") or {}).items() if isinstance(v, dict)}
def has_nnp(v):
    opts = v.get("security_opt") or []
    return isinstance(opts, list) and any(str(o).replace("=", ":").split(":")[0].strip() == "no-new-privileges" for o in opts)
try:
    svcs = services(text)
except Exception:
    done("skip")
todo = [k for k, v in svcs.items() if not has_nnp(v)]
if not svcs:
    done("none")
if not todo:
    done("present")
lines = text.split("\n")
ind = lambda l: len(l) - len(l.lstrip())
real = lambda l: l.strip() and not l.lstrip().startswith("#")
# service headers sit at the first indent under services:, or at the top of an app template
if kind == "tpl":
    top, end = -1, len(lines)
else:
    top = next((i for i, l in enumerate(lines) if re.match(r"^services:\s*(#.*)?$", l)), None)
    if top is None:
        done("skip")
    end = next((i for i in range(top + 1, len(lines)) if real(lines[i]) and ind(lines[i]) == 0), len(lines))
body = [i for i in range(top + 1, end) if real(lines[i])]
if not body:
    done("skip")
sind = ind(lines[body[0]])
heads = {}
for i in body:
    m = re.match(r"^\s*['\"]?([^'\"\s:]+)['\"]?:\s*(#.*)?$", lines[i])
    if ind(lines[i]) == sind and m:
        heads[m.group(1)] = i
inserts = []
for name in todo:
    h = heads.get(name)
    if h is None:
        done("skip")
    stop = next((i for i in body if i > h and ind(lines[i]) <= sind), end)
    kids = [i for i in body if h < i < stop]
    if not kids:
        done("skip")
    cind = ind(lines[kids[0]])
    so = [i for i in kids if ind(lines[i]) == cind and re.match(r"^\s*security_opt:\s*(#.*)?$", lines[i])]
    if "security_opt" in svcs[name] and not so:
        # a flow list like security_opt: [label=disable] is left to the admin
        done("skip")
    if so:
        items = [i for i in kids if i > so[0] and ind(lines[i]) > cind and lines[i].lstrip().startswith("- ")]
        iind = ind(lines[items[0]]) if items else cind + 2
        inserts.append((so[0] + 1, [" " * iind + "- no-new-privileges:true"]))
    else:
        inserts.append((h + 1, [" " * cind + "security_opt:", " " * (cind + 2) + "- no-new-privileges:true"]))
for at, new_lines in sorted(inserts, reverse=True):
    lines[at:at] = new_lines
new = "\n".join(lines)
try:
    after = services(new)
    if set(after) != set(svcs) or not all(has_nnp(v) for v in after.values()):
        done("skip")
except Exception:
    done("skip")
# the copy from the first run is kept, O_EXCL also refuses a symlink left under that name
try:
    b = os.open(path + ".bak-2.0.33", os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
except FileExistsError:
    b = None
if b is not None:
    with os.fdopen(b, "wb") as bf:
        bf.write(data)
        os.fchown(b, st.st_uid, st.st_gid)
        os.fchmod(b, stat.S_IMODE(st.st_mode))
f.seek(0)
f.truncate()
f.write(new.encode())
f.close()
print("added")
PY
}

# new accounts and new apps are copied from these and the update doesn't download them again
[ "$(nnp_fix compose /etc/openpanel/docker/compose/1.0/docker-compose.yml)" = added ] && echo "Added no-new-privileges to the compose template for new accounts"
for tpl in dotnet java n8n nodejs python ruby; do
    [ "$(nnp_fix tpl /etc/openpanel/docker/compose/$tpl.yml)" = added ] && echo "Added no-new-privileges to /etc/openpanel/docker/compose/$tpl.yml"
done

nnp_added=0
for f in /home/*/docker-compose.yml; do
    [ -f "$f" ] || continue
    case "$(nnp_fix compose "$f")" in
        added)
            nnp_added=$((nnp_added + 1)) ;;
        skip)
            echo "Could not add no-new-privileges to $f, add security_opt: [no-new-privileges:true] to its services by hand." ;;
    esac
done
[ "$nnp_added" -gt 0 ] && echo "Added no-new-privileges to $nnp_added account compose files, running containers get it the next time they're recreated"
