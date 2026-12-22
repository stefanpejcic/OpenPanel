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

# PHP security releases of 17 December 2026 (critical, all supported versions, fixed in PHP 8.2.37, 8.3.38, 8.4.29, 8.5.14 and 8.6.1): https://www.php.net/archive/2026.php#2026-12-17-1
# two of the critical ones are in mod_php (CVE-2026-151113, CVE-2026-150630), which phpMyAdmin and Roundcube run, one in the OPcache JIT (CVE-2026-150691)
# a container is only recreated once its image really has the fixed PHP, so running this before upstream rebuilt an image changes nothing for it: run it again later

# Roundcube runs PHP too and lives in the mail stack, which docker-update doesn't manage; only the roundcube container is recreated, the mail server keeps running
# 2.0.27 read the fixed versions from the bash docker-update, which the Go opencli replaced, so they are listed here: keep them equal to updPHPFixed in docker-update
RC_PHP_FIXED="8.2.37 8.3.38 8.4.29 8.5.14 8.6.1"
MAIL_DIR=/usr/local/mail/openmail
MAIL_COMPOSE="$MAIL_DIR/compose.yml"
RC_CONTAINER=openadmin_roundcube
# the fixed release for the version's branch if the version is older than it, empty if it's current or the branch gets no fixes anymore
rc_php_outdated() {
    local fixed
    for fixed in $RC_PHP_FIXED; do
        [ "${fixed%.*}" = "${1%.*}" ] || continue
        if [ "$1" != "$fixed" ] && [ "$(printf '%s\n%s\n' "$1" "$fixed" | sort -V | head -n1)" = "$1" ]; then
            echo "$fixed"
        fi
    done
}
update_roundcube() {
    podman container exists "$RC_CONTAINER" 2>/dev/null || return 0
    [ -f "$MAIL_COMPOSE" ] || return 0
    if [ "$(podman inspect -f '{{.State.Status}}' "$RC_CONTAINER" 2>/dev/null)" != "running" ]; then
        echo "Roundcube is not running, left alone."
        return 0
    fi
    if ! grep -qF ":/var/roundcube/db" "$MAIL_COMPOSE"; then
        echo "The Roundcube database is still inside its container, not recreating it - run the 2.0.17 update first."
        return 0
    fi
    command -v skopeo >/dev/null 2>&1 || { echo "skopeo is missing, Roundcube not updated - run opencli docker-update once to install it, then this update again."; return 0; }
    local image current_id new_id version fixed
    image=$(podman inspect -f '{{.ImageName}}' "$RC_CONTAINER" 2>/dev/null)
    image="${image:-docker.io/roundcube/roundcubemail:latest}"
    version=$(skopeo inspect --config "docker://$image" 2>/dev/null | jq -r '.config.Env[]? | select(startswith("PHP_VERSION=")) | sub("PHP_VERSION="; "")')
    if [ -z "$version" ]; then
        echo "Could not read the PHP version of $image from the registry, Roundcube not updated - run this update again later."
        return 0
    fi
    fixed=$(rc_php_outdated "$version")
    if [ -n "$fixed" ]; then
        echo "$image still has PHP $version (the fixes are in $fixed), Roundcube not updated - run this update again once it's rebuilt: wget -O - https://raw.githubusercontent.com/stefanpejcic/OpenPanel/refs/heads/main/UPDATES/2.0.37/UPDATE.sh | bash"
        return 0
    fi
    current_id=$(podman inspect -f '{{.Image}}' "$RC_CONTAINER" 2>/dev/null)
    echo "Pulling $image (PHP $version)..."
    if ! timeout 300 podman pull -q "$image" >/dev/null 2>&1; then
        echo "Failed to pull $image, Roundcube not updated."
        return 0
    fi
    new_id=$(podman image inspect -f '{{.Id}}' "$image" 2>/dev/null)
    if [ "$current_id" = "$new_id" ]; then
        echo "Roundcube already runs $image (PHP $version)."
        return 0
    fi
    # removed first: podman-compose up only starts an existing container again, on the old image
    podman rm -f -t 10 "$RC_CONTAINER" >/dev/null 2>&1
    (cd "$MAIL_DIR" && timeout 300 podman-compose up -d --no-deps roundcube) >/dev/null 2>&1
    if [ "$(podman inspect -f '{{.State.Status}}' "$RC_CONTAINER" 2>/dev/null)" != "running" ]; then
        echo "Roundcube is not running after the update, start it with: cd $MAIL_DIR && podman-compose up -d roundcube"
        return 0
    fi
    echo "Roundcube now runs PHP $(podman exec "$RC_CONTAINER" php -r 'echo PHP_VERSION;' 2>/dev/null)."
}
update_php_image() {
    echo "Updating $1..."
    opencli docker-update "$1" -y --no-php-move || echo "Not all containers on $1 were updated, run again later: opencli docker-update $1 -y --no-php-move"
}

# every PHP version the accounts use, and phpMyAdmin, go through docker-update like in 2.0.35: only the new build of the same image is pulled (--no-php-move),
# running containers are recreated and the user's webserver reloaded; newest PHP first
pma_image=""
php_images=""
if opencli docker-update --help 2>&1 | grep -q -- "--no-php-move"; then
    php_images=$(grep -hoE "^[[:space:]]+image:[[:space:]]*['\"]?(docker\.io/)?(shinsenter/php:[0-9.]+-fpm|openpanel/php-fpm:[0-9.]+)" /home/*/docker-compose.yml 2>/dev/null \
        | sed -E "s/^[[:space:]]+image:[[:space:]]*['\"]?(docker\.io\/)?//" | sort -u | sort -t: -k2 -rV | tr '\n' ' ')
    if podman container exists phpmyadmin 2>/dev/null; then
        pma_image=$(podman inspect -f '{{.ImageName}}' phpmyadmin 2>/dev/null)
        pma_image="${pma_image:-phpmyadmin:latest}"
    fi
else
    echo "opencli docker-update has no --no-php-move, phpMyAdmin and PHP images not updated - run opencli update --cli first, then this update again."
fi

# opencli update kills this script after 300 seconds, which could be between removing the Roundcube container and starting the new one, so everything that pulls
# or recreates runs in its own unit, after any earlier image update is done: phpMyAdmin and Roundcube first (anyone can reach them), then the accounts' images
# one image update at a time (flock), waiting for the other units instead left 2.0.37 and 2.0.38 waiting for each other forever
with_roundcube=1
# true when this update goes to version $1 or newer, opencli writes the new version to /root/.env before it runs these scripts
updating_to() {
    local v
    v=$(sed -nE 's/^VERSION="?([0-9.]+).*/\1/p' /root/.env 2>/dev/null | head -n1)
    [ -n "$v" ] && [ "$(printf '%s\n%s\n' "$1" "$v" | sort -V | head -n1)" = "$1" ]
}
if updating_to 2.0.38; then
    # 2.0.38 updates both right after this
    pma_image=""
    with_roundcube=""
fi
PHP_LOG=/var/log/openpanel/updates/2.0.37-php.log
mkdir -p "$(dirname "$PHP_LOG")"
# a file and not bash -c: systemd replaces ${...} in the arguments of a unit
if PHP_RUN=$(mktemp /root/.openpanel-php-update.XXXXXX); then
    {
        echo 'rm -f "$0"'
        # without INVOCATION_ID (and NOTIFY_SOCKET, like OpenAdmin unsets them) podman puts conmon of the recreated containers (phpmyadmin, roundcube, openpanel) in their own scope,
        # with it they stay in this unit's cgroup and systemd kills them when the unit ends
        echo 'unset INVOCATION_ID NOTIFY_SOCKET'
        declare -p RC_PHP_FIXED MAIL_DIR MAIL_COMPOSE RC_CONTAINER pma_image php_images with_roundcube
        declare -f rc_php_outdated update_roundcube update_php_image
        cat <<'EOF'
[ -n "$pma_image" ] && update_php_image "$pma_image"
[ -n "$with_roundcube" ] && update_roundcube
for image in $php_images; do update_php_image "$image"; done
echo "PHP update finished."
EOF
    } > "$PHP_RUN"
    echo "Updating phpMyAdmin, Roundcube and PHP images in the background ($pma_image $php_images), follow it with: tail -f $PHP_LOG"
    if ! systemd-run --unit="openpanel-php-update-$$" --collect --quiet --setenv=HOME=/root \
            -p StandardOutput="append:$PHP_LOG" -p StandardError="append:$PHP_LOG" \
            /usr/bin/flock -o /run/openpanel-image-update.lock /bin/bash "$PHP_RUN" 2>/dev/null; then
        setsid nohup /usr/bin/flock -o /run/openpanel-image-update.lock /bin/bash "$PHP_RUN" >> "$PHP_LOG" 2>&1 </dev/null &
    fi
else
    echo "Could not create a file in /root, phpMyAdmin, Roundcube and PHP images not updated - run this update again."
fi
