#!/bin/bash

# Gavran, the database client for MySQL and PostgreSQL that opens inside the panel: service in the root compose, its keys in /root/.env and its secrets
# nothing is pulled or started here, OpenAdmin starts the container when an admin turns the gavran module on
COMPOSE="${COMPOSE:-/root/docker-compose.yml}"
ROOT_ENV="${ROOT_ENV:-/root/.env}"
GAVRAN_ENV="${GAVRAN_ENV:-/etc/openpanel/gavran/gavran.env}"

# addresses on openpanel_network that containers have now, stopped ones keep theirs in the compose
gavran_used=""
for c in $(podman ps -a --format '{{.Names}}' 2>/dev/null); do
    [ "$c" = gavran ] && continue
    gavran_used="$gavran_used $(podman inspect -f '{{range .NetworkSettings.Networks}} {{.IPAddress}}{{end}} ' "$c" 2>/dev/null | grep -oE '172\.20\.0\.[0-9]+' | tr '\n' ' ')"
done

# prints "added <ip>", "present" or "skip <why>"
gavran_compose() {
    python3 - "$COMPOSE" "$gavran_used" <<'PY' 2>/dev/null || echo "skip it could not be read"
import re, sys, yaml
path, used = sys.argv[1], set(sys.argv[2].split())
text = open(path, newline="").read()
def done(msg):
    print(msg); sys.exit()
try:
    old = yaml.safe_load(text)
    services = old["services"]
except Exception:
    done("skip it is not valid yaml")
if "gavran" in services:
    done("present")
def ip(svc):
    nets = (services.get(svc) or {}).get("networks")
    net = nets.get("openpanel_network") if isinstance(nets, dict) else None
    return (net or {}).get("ipv4_address") if isinstance(net, dict) else None
panel = ip("openpanel")
if not panel:
    done("skip openpanel has no fixed IP on openpanel_network")
used |= {ip(s) for s in services} - {None}
addr = next((f"172.20.0.{i}" for i in range(10, 128) if f"172.20.0.{i}" not in used), None)
if not addr or not panel.startswith("172.20.0."):
    done("skip there is no free IP on openpanel_network")

eol = "\r\n" if "\r\n" in text else "\n"
lines = text.replace("\r\n", "\n").split("\n")
start = next(i for i, l in enumerate(lines) if re.match(r"services:\s*(#.*)?$", l))
pad = next(re.match(r" +", l).group() for l in lines[start + 1:] if re.match(r" +[^ #]", l))
# the services block ends at the next top level key, blank lines and comments before it belong to that key
end = next((i for i in range(start + 1, len(lines)) if re.match(r"[^\s#]", lines[i])), len(lines))
while end > start + 1 and (not lines[end - 1].strip() or lines[end - 1].startswith("#")):
    end -= 1
block = f"""
# GAVRAN, database client for MySQL and PostgreSQL, opened only through the panel so it publishes no port
# OpenAdmin starts it when the gavran module is on and removes it when it's off
gavran:
  container_name: gavran
  restart: always
  image: ghcr.io/stefanpejcic/gavran:${{GAVRAN_VERSION:-stable}}
  # GAVRAN_SECRET_KEY and GAVRAN_EMBED_SECRET, the panel sends the embed secret with every request
  env_file: /etc/openpanel/gavran/gavran.env
  volumes:
    - /home:/home:ro
  networks:
    openpanel_network:
      ipv4_address: {addr}
  deploy:
    resources:
      limits:
        cpus: "${{GAVRAN_CPU:-1.0}}"
        memory: "${{GAVRAN_RAM:-512M}}"
        pids: 500
  environment:
    GAVRAN_DB_MODE: socket
    GAVRAN_DB_SOCKETS: MySQL=/home/*/sockets/mysqld/mysqld.sock,PostgreSQL=/home/*/sockets/postgres/.s.PGSQL.5432
    # the openpanel container
    GAVRAN_EMBED_FROM: {panel}/32
    GAVRAN_QUERY_TIMEOUT: ${{GAVRAN_QUERY_TIMEOUT:-15m}}
    GAVRAN_IMPORT_MAX_SIZE: ${{GAVRAN_IMPORT_MAX_SIZE:-1024M}}
""".rstrip("\n").split("\n")
new = []
for l in block:
    depth = (len(l) - len(l.lstrip(" "))) // 2
    new.append(pad * (depth + 1) + l.lstrip(" ") if l else "")
out = eol.join(lines[:end] + new + lines[end:])
got = yaml.safe_load(out)
if got["services"].pop("gavran", {}).get("networks", {}).get("openpanel_network", {}).get("ipv4_address") != addr or got != old:
    done("skip the service did not fit into it")
open(path + ".gavran-new", "w", newline="").write(out)
print("added", addr)
PY
}

if [ ! -f "$COMPOSE" ]; then
    echo "Gavran: no $COMPOSE, the service was not added."
else
    read -r gavran_res gavran_info <<< "$(gavran_compose)"
    case "$gavran_res" in
        added)
            cp -p "$COMPOSE" "$COMPOSE.bak-2.0.37"
            cat "$COMPOSE.gavran-new" > "$COMPOSE"
            rm -f "$COMPOSE.gavran-new"
            echo "Gavran: service added to $COMPOSE with $gavran_info (previous copy in $COMPOSE.bak-2.0.37). Turn it on under OpenAdmin > Settings > Modules."
            # the panel looks for it on 172.20.0.10 unless gavran.env says otherwise
            if [ "$gavran_info" != 172.20.0.10 ]; then
                (umask 077; mkdir -p "$(dirname "$GAVRAN_ENV")")
                if [ -f "$GAVRAN_ENV" ]; then
                    sed -i '/^GAVRAN_ADDRESS=/d' "$GAVRAN_ENV"
                fi
                (umask 077; echo "GAVRAN_ADDRESS=$gavran_info" >> "$GAVRAN_ENV")
            fi
            ;;
        present) ;;
        *) echo "Gavran: service not added to $COMPOSE, $gavran_info." ;;
    esac
fi

# the Safe Browsing key isn't in the code anymore, the admin sets their own
OPENPANEL_CONFIG="${OPENPANEL_CONFIG:-/etc/openpanel/openpanel/conf/openpanel.config}"
if [ -f "$OPENPANEL_CONFIG" ] && grep -q "^\[PANEL\]" "$OPENPANEL_CONFIG" && ! grep -q "^google_safebrowsing_key=" "$OPENPANEL_CONFIG"; then
    echo "Adding google_safebrowsing_key to the [PANEL] section of $OPENPANEL_CONFIG..."
    sed -i "/^\[PANEL\]/a google_safebrowsing_key=" "$OPENPANEL_CONFIG"
fi

# only the keys that are missing, values the admin set stay
if [ -f "$ROOT_ENV" ] && [ -f "$COMPOSE" ] && grep -qE '^[[:space:]]+gavran:[[:space:]]*$' "$COMPOSE"; then
    gavran_new=""
    for kv in GAVRAN_VERSION=stable GAVRAN_CPU=1.0 GAVRAN_RAM=512M GAVRAN_QUERY_TIMEOUT=15m GAVRAN_IMPORT_MAX_SIZE=1024M; do
        grep -q "^${kv%%=*}=" "$ROOT_ENV" || gavran_new="$gavran_new${kv%%=*}=\"${kv#*=}\""$'\n'
    done
    if [ -n "$gavran_new" ]; then
        [ -z "$(tail -c1 "$ROOT_ENV")" ] || echo >> "$ROOT_ENV"
        grep -q '^# gavran$' "$ROOT_ENV" || gavran_new=$'\n# gavran\n'"$gavran_new"
        printf '%s' "$gavran_new" >> "$ROOT_ENV"
        echo "Gavran: added its version and limits to $ROOT_ENV."
    fi
fi
