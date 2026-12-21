#!/bin/bash

# visitors wait up to 15 seconds while a webserver container is replaced, Caddy answered 502 right away before
# only blocks that proxy to the account's webserver and have no lb_try_duration yet, suspended domains and the template for new ones included
CADDY_DIR="${CADDY_DIR:-/etc/openpanel/caddy}"
OPENCLI_BIN="${OPENCLI_BIN:-/usr/local/opencli/opencli}"
# older opencli domains-varnish comments out a fixed number of lines, one more in the block would break the domain
if ! grep -qaF "com.openpanel.php.handover" "$OPENCLI_BIN" 2>/dev/null; then
    echo "opencli is older than 2.0.39, lb_try_duration not added to the domains - run opencli update --cli first, then this update again."
else
    caddy_backup=$(mktemp -d /root/.caddy-2.0.39.XXXXXX)
    python3 - "$CADDY_DIR" "$caddy_backup" <<'EOF'
import glob, os, re, shutil, sys

base, backup = sys.argv[1:]
# "#" is the block that's off (Varnish), "#php-proxy# " the ones php-listen caddy turned off
start = re.compile(r'^((?:#php-proxy# )?#?)([ \t]*)reverse_proxy https?://(?:127\.0\.0\.1|localhost):(?:\d+|<(?:NON_)?SSL_PORT>) \{[ \t]*$')
changed = 0
for f in sorted(glob.glob(base + "/domains/*.conf") + glob.glob(base + "/suspended_domains/*.conf")) + [base + "/templates/domain.conf"]:
    if not os.path.isfile(f) or os.path.islink(f):
        continue
    with open(f, encoding="utf-8", errors="surrogateescape", newline="") as h:
        lines = h.read().split("\n")
    out, hit = [], False
    for i, line in enumerate(lines):
        out.append(line)
        m = start.match(line.rstrip("\r"))
        if not m:
            continue
        depth, block = 0, []
        for l in lines[i:]:
            depth += l.count("{") - l.count("}")
            block.append(l)
            if depth <= 0:
                break
        if depth == 0 and not any("lb_try_duration" in l for l in block):
            out.append(m.group(1) + m.group(2) + "  lb_try_duration 15s" + ("\r" if line.endswith("\r") else ""))
            hit = True
    if hit:
        dest = backup + "/" + os.path.relpath(f, base)
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        shutil.copy2(f, dest)
        # in place, keeps owner and permissions
        with open(f, "r+", encoding="utf-8", errors="surrogateescape", newline="") as h:
            h.write("\n".join(out))
            h.truncate()
        changed += 1
if changed:
    print(f"Added lb_try_duration to {changed} Caddy domain file(s)")
EOF
    if [ -n "$(ls -A "$caddy_backup")" ] && [ "$(podman inspect -f '{{.State.Status}}' caddy 2>/dev/null)" = "running" ]; then
        if timeout 120 podman exec caddy caddy validate --config /etc/caddy/Caddyfile </dev/null >/dev/null 2>&1; then
            timeout 120 podman exec caddy caddy reload --config /etc/caddy/Caddyfile </dev/null >/dev/null 2>&1 || echo "Caddy reload failed, run: podman exec caddy caddy reload --config /etc/caddy/Caddyfile"
        else
            (cd "$caddy_backup" && find . -type f) | while read -r f; do cat "$caddy_backup/$f" > "$CADDY_DIR/$f"; done
            echo "Caddy does not accept its config, the domain files were restored without lb_try_duration. Check: podman exec caddy caddy validate --config /etc/caddy/Caddyfile"
        fi
    fi
    rm -rf "$caddy_backup"
fi

# the webserver's depends_on on php-fpm: with it podman refuses to remove a php-fpm container that was replaced without downtime
# only where the webserver reaches php-fpm over the socket, on port 9000 nginx doesn't start until php-fpm's name resolves. Nothing is restarted
python3 - <<'EOF'
import glob, os, re, sys
try:
    import yaml
except ImportError:
    sys.exit("python3 yaml is missing, depends_on not changed")

TEMPLATE = os.environ.get("TEMPLATE_DIR", "/etc/openpanel/docker/compose/2.0")
HOMES = os.environ.get("HOMES", "/home")
WEB = ("nginx", "openresty", "apache")

def env(path, key):
    try:
        for l in open(path, errors="replace"):
            if l.startswith(key + "="):
                return l.split("=", 1)[1].strip().strip("\"'")
    except OSError:
        pass
    return ""

lead = lambda l: len(l) - len(l.lstrip(" "))
skip = lambda l: not l.strip() or l.strip().startswith("#")
is_php = lambda l: l.strip().lstrip("-\"' ").startswith("php-fpm-")

def block_end(lines, i, end):
    last = i + 1
    for j in range(i + 1, end):
        if skip(lines[j]):
            continue
        if lead(lines[j]) < lead(lines[i]) or (lead(lines[j]) == lead(lines[i]) and not lines[j].strip().startswith("- ")):
            break
        last = j + 1
    return last

def strip_depends(lines):
    top = next((i for i, l in enumerate(lines) if l.startswith("services:")), None)
    if top is None:
        return lines
    indent = next((lead(l) for l in lines[top + 1:] if not skip(l)), 0)
    i = top + 1
    while i < len(lines):
        l = lines[i]
        if not skip(l) and lead(l) == 0:
            break
        if skip(l) or lead(l) != indent or l.strip().rstrip(":").strip("\"'") not in WEB:
            i += 1
            continue
        end = block_end(lines, i, len(lines))
        key = next((lead(x) for x in lines[i + 1:end] if not skip(x)), None)
        dep = next((j for j in range(i + 1, end) if lead(lines[j]) == key and lines[j].strip() == "depends_on:"), None)
        if dep is not None:
            dep_end, kept, j = block_end(lines, dep, end), [], dep + 1
            while j < dep_end:
                n = j + 1
                while n < dep_end and (skip(lines[n]) or lead(lines[n]) > lead(lines[j])):
                    n += 1
                if not is_php(lines[j]):
                    kept += lines[j:n]
                j = n
            lines = lines[:dep] + ([lines[dep]] + kept if kept else []) + lines[dep_end:]
        i += 1
    return lines

def without(data):
    for s in WEB:
        svc = (data.get("services") or {}).get(s)
        dep = svc.get("depends_on") if isinstance(svc, dict) else None
        if isinstance(dep, list):
            dep = [d for d in dep if not str(d).startswith("php-fpm-")]
        elif isinstance(dep, dict):
            dep = {k: v for k, v in dep.items() if not k.startswith("php-fpm-")}
        else:
            continue
        if dep:
            svc["depends_on"] = dep
        else:
            del svc["depends_on"]
    return data

for d in [TEMPLATE] + sorted(glob.glob(HOMES + "/*")):
    f = d + "/docker-compose.yml"
    if not os.path.isfile(f) or os.path.islink(f) or os.path.islink(d):
        continue
    with open(f, encoding="utf-8", errors="surrogateescape", newline="") as h:
        text = h.read()
    try:
        before = yaml.safe_load(text)
        want = without(yaml.safe_load(text))
    except Exception:
        print(f"{f} is not valid yaml, depends_on left alone")
        continue
    if before == want:
        continue
    if env(d + "/.env", "PHP_FPM_LISTEN") != "socket":
        print(f"{f}: php-fpm is on port 9000, depends_on stays")
        continue
    user = os.path.basename(d)
    if d != TEMPLATE and env(d + "/.env", "WEB_SERVER") in ("nginx", "openresty"):
        vhosts = glob.glob(f"{d}/docker-data/volumes/{user}_webserver_data/_data/*.conf")
        port = [os.path.basename(v)[:-5] for v in vhosts if re.search(r"^[^#\n]*php-fpm-[0-9.]+:9000", open(v, errors="replace").read(), re.M)]
        if port:
            print(f"{f}: {', '.join(port[:3])} use php-fpm on port 9000, depends_on stays")
            continue
    new = "\n".join(strip_depends(text.split("\n")))
    try:
        ok = yaml.safe_load(new) == want
    except Exception:
        ok = False
    if not ok:
        print(f"{f}: could not remove depends_on on php-fpm cleanly, left alone")
        continue
    # in place, keeps owner and permissions
    with os.fdopen(os.open(f, os.O_WRONLY | os.O_NOFOLLOW), "w", encoding="utf-8", errors="surrogateescape", newline="") as h:
        h.write(new)
        h.truncate()
    print(f"Removed the webserver's depends_on on php-fpm in {f}")
EOF
true

# malware scanners started before 2.0.39 run the old opencli until a restart, newer ones switch on their own
scan_unit=openpanel-realtime-scan
scan_pid=$(systemctl show -p MainPID --value "$scan_unit" 2>/dev/null)
if [ "${scan_pid:-0}" -gt 0 ] && [[ "$(readlink "/proc/$scan_pid/exe")" == *" (deleted)" ]]; then
    # between two scans, it can be busy all the time so don't wait longer than a minute
    for _ in $(seq 60); do
        pgrep -P "$scan_pid" >/dev/null || ! grep -q '"pending":0' "/run/$scan_unit/state.json" 2>/dev/null || break
        sleep 1
    done
    # it may have switched by now
    if [[ "$(readlink "/proc/$scan_pid/exe" 2>/dev/null)" == *" (deleted)" ]]; then
        systemctl restart "$scan_unit" && echo "Restarted real-time malware scanning to use the new version"
    fi
fi

# weakpass is now password_breach_check, it asks Have I Been Pwned instead of downloading a list, the admin's yes/no is kept
op_config=/etc/openpanel/openpanel/conf/openpanel.config
if grep -q '^weakpass=' "$op_config" 2>/dev/null && tmp=$(mktemp); then
    # written back with cat, sed -i would give the file a new inode the panel container's bind mount doesn't see
    if grep -q '^password_breach_check=' "$op_config"; then
        sed '/^weakpass=/d' "$op_config" > "$tmp"
    else
        sed 's/^weakpass=/password_breach_check=/' "$op_config" > "$tmp"
    fi
    if [ -s "$tmp" ]; then
        cat "$tmp" > "$op_config"
        echo "Renamed weakpass to password_breach_check in $op_config"
    fi
    rm -f "$tmp"
fi
rm -f /tmp/weakpass_top1m.txt

# the openpanel container loses mounts nothing uses (docker binary and contexts, /lib/modules, host /proc, root's ssh keys), csf only gets read
# and root in it keeps just chown/dac_override/fowner/fsetid, the bounding set means nothing it runs can gain more
# no no-new-privileges, on Ubuntu it stacks the crun apparmor profile and blocks signals between the panel's own processes
COMPOSE="${COMPOSE:-/root/docker-compose.yml}"
compose_backup="${COMPOSE_BACKUP:-/root/.docker-compose.yml.2.0.39.bak}"
if [ -f "$COMPOSE" ] && compose_copy=$(mktemp) && cp -p "$COMPOSE" "$compose_copy"; then
    hardened=$(python3 - "$COMPOSE" <<'PY' 2>/dev/null || echo "skip it could not be read"
import re, sys, yaml
path = sys.argv[1]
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

drop = re.compile(r"\s*-\s*['\"]?(/usr/bin/docker:|/root/\.docker/?:|/lib/modules:|/proc:/host/proc|/root/\.ssh/?:)")
out, changed = [], False
for l in block:
    if drop.match(l) or re.match(r"\s*#\s*CSF\s*$", l):
        changed = True
        continue
    m = re.match(r"(\s*-\s*['\"]?/var/lib/csf/?:/var/lib/csf/?)(['\"]?)(\s.*)?$", l)
    if m:
        l = m.group(1) + ":ro" + m.group(2) + (m.group(3) or "")
        changed = True
    out.append(l)

svc = services["openpanel"]
extra = []
if "cap_drop" not in svc and "cap_add" not in svc:
    extra += [key_pad + "cap_drop:", key_pad + "  - ALL", key_pad + "cap_add:"] + [key_pad + "  - " + c for c in ("CHOWN", "DAC_OVERRIDE", "FOWNER", "FSETID")]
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
                if (cd /root && timeout 300 podman-compose up -d --no-deps --force-recreate openpanel >/dev/null 2>&1) \
                    && [ "$(podman inspect -f '{{.State.Running}}' openpanel 2>/dev/null)" = "true" ]; then
                    echo "Recreated the openpanel container with the new settings"
                else
                    echo "The openpanel container did not start with the new settings, going back to the previous $COMPOSE"
                    cat "$compose_backup" > "$COMPOSE"
                    (cd /root && timeout 300 podman-compose up -d --no-deps --force-recreate openpanel >/dev/null 2>&1)
                fi
            fi
            ;;
        present) rm -f "$compose_copy" ;;
        *) rm -f "$compose_copy"; echo "OpenPanel container settings not changed, $COMPOSE ${hardened#skip }" ;;
    esac
fi
