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
