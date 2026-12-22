export PANEL_USERNAME=testinguser PANEL_PASSWORD=testingpassword SUITE_DOMAINS=shared.tests.openpanel.org\ cache.tests.openpanel.org\ wp.tests.openpanel.org\ waf.tests.openpanel.org\ capitalize.tests.openpanel.org\ wordpress.tests.openpanel.org\ php.tests.openpanel.org\ files.tests.openpanel.org\ website-builder.tests.openpanel.org\ drupal.tests.openpanel.org\ joomla.tests.openpanel.org\ opencart.tests.openpanel.org\ nextcloud.tests.openpanel.org\ prestashop.tests.openpanel.org\ moodle.tests.openpanel.org\ mediawiki.tests.openpanel.org\ matomo.tests.openpanel.org\ java.tests.openpanel.org\ ruby.tests.openpanel.org\ nodejs.tests.openpanel.org\ python.tests.openpanel.org\ extras.tests.openpanel.org\ flarum.tests.openpanel.org\ phpbb.tests.openpanel.org\ dokuwiki.tests.openpanel.org\ ojs.tests.openpanel.org\ sofawiki.tests.openpanel.org\ tinyfilemanager.tests.openpanel.org\ tinyphotogallery.tests.openpanel.org\ dotnet.tests.openpanel.org\ phpapp.tests.openpanel.org\  SERIAL_DOMAIN=bench.tests.openpanel.org
#!/bin/bash
#
# Puts the shared E2E box back into the state the suites expect, run over SSH
# before a suite starts:
#   ssh root@box "PANEL_USERNAME=... PANEL_PASSWORD=... bash -s" < e2e-baseline.sh
#
# The admin suite turns modules off and recreates accounts, so whatever it
# leaves behind must not decide whether the user panel suite passes.
#   - every module of the default feature set is enabled (missing ones added, nothing turned off)
#   - the test account is on the "Developer plus" plan, made again from scratch when a password was given,
#     the same for a second account the serial specs run on (SERIAL_USERNAME, default <username>2), printed for .env
#   - a new random SSH user, folder and key for the backup restore test, printed as BACKUP_SSH_* lines for .env

set -u

CONF=/etc/openpanel/openpanel/conf/openpanel.config
FEATURES=/etc/openpanel/openpanel/features/default.txt
PLAN="Developer plus"
USER_NAME="${PANEL_USERNAME:-testinguser}"
# a second account for the serial specs, same password
SERIAL_NAME="${SERIAL_USERNAME:-${USER_NAME}2}"
restart=0

if [ -s "$FEATURES" ] && [ -f "$CONF" ]; then
    current=$(grep -oP '^enabled_modules="?\K[^"]*' "$CONF" | head -1)
    merged="$current"
    while read -r mod; do
        mod=$(echo "$mod" | tr -d '[:space:],')
        [ -z "$mod" ] && continue
        case ",$merged," in
            *",$mod,"*) ;;
            *) merged="${merged:+$merged,}$mod"; echo "enabling module $mod" ;;
        esac
    done < <(tr ',' '\n' < "$FEATURES")
    if [ "$merged" != "$current" ]; then
        sed -i "s|^enabled_modules=.*|enabled_modules=\"$merged\"|" "$CONF"
        restart=1
    fi
fi
# the api specs need the user API and the mongodb specs the mongodb feature, neither is on by default
if [ -f "$CONF" ] && grep -q '^api=off' "$CONF"; then
    new=$(sed 's/^api=off/api=on/' "$CONF") && printf '%s\n' "$new" > "$CONF" && echo "turning on the user API"
fi
if [ -f "$FEATURES" ] && ! grep -qx mongodb "$FEATURES"; then
    echo mongodb >> "$FEATURES" && echo "adding mongodb to the default feature set"
fi

# the suite comes from one IP and ran into the per-domain request limit (429 in wp-admin), so the server default is off (0 0).
# the admin spec that checks the limit sets its own on one domain, limits a killed run left on the suite's domains go too
if [ -f /etc/openpanel/caddy/ratelimit.conf ] && ! grep -q '^# default: 0 0$' /etc/openpanel/caddy/ratelimit.conf; then
    echo "turning off the request rate limit for domains"
    opencli domains-ratelimit default 0 0 </dev/null
fi
if grep -qE '^[[:space:]]*import ratelimit_(ip|site) ' /etc/openpanel/caddy/domains/*.conf 2>/dev/null; then
    echo "putting domains with their own request limit back to the default"
    opencli domains-ratelimit --all default </dev/null >/dev/null
fi

# parsed instead of grepped: the grep missed an existing user (#1485: "creating testinguser" -> "already taken"),
# so the plan was never checked. Skips anything printed before the JSON and matches a suspended
# user (SUSPENDED_<ts>_name) too. Prints "<username>\t<suspended 0|1>\t<plan>", nothing when the user doesn't exist
# or the list can't be read
find_user() {
    local who="$1"
    opencli user-list --json 2>/dev/null </dev/null | python3 -c "
import sys, json
raw = sys.stdin.read()
try:
    data = json.loads(raw[raw.index('{'):])['data']
except Exception:
    sys.exit(0)
for u in data:
    name = u.get('username', '')
    if name == '$who' or (name.startswith('SUSPENDED_') and name.endswith('_$who')):
        print('%s\t%d\t%s' % (name, bool(u.get('suspended')), (u.get('package') or {}).get('name', '')))
        break
" 2>/dev/null
}

# reset_account <username> <email>: made again from scratch when a password was given, else unsuspended and moved to the plan
reset_account() {
    local USER_NAME="$1" EMAIL="$2" found user_row name plan
    found=$(find_user "$USER_NAME")
    # right after the deploy step recreates the panel the list came back empty and user-add said "already taken", the system user says the account is there
    for _ in $(seq 1 12); do
        [ -n "$found" ] && break
        id "$USER_NAME" >/dev/null 2>&1 || break
        sleep 5
        found=$(find_user "$USER_NAME")
    done

    # leftovers of earlier runs (databases, domains, apps, crons, backups) make failures hard to tell apart, so with a password the account is made again
    if [ -n "${PANEL_PASSWORD:-}" ] && { [ -n "$found" ] || id "$USER_NAME" >/dev/null 2>&1; }; then
        name="${found%%$'\t'*}"
        echo "deleting ${name:-$USER_NAME}, the suite starts from an empty account"
        opencli user-delete "${name:-$USER_NAME}" -y </dev/null
        found=""
    fi
    user_row="${found#*$'\t'}"
    [ -z "$found" ] && user_row=""

    if [ -n "$user_row" ]; then
        plan="${user_row#*$'\t'}"
        if [ "${user_row%%$'\t'*}" = "1" ]; then
            echo "unsuspending $USER_NAME"
            opencli user-unsuspend "$USER_NAME"
        fi
        if [ "$plan" != "$PLAN" ]; then
            echo "moving $USER_NAME from '$plan' to '$PLAN'"
            opencli user-change_plan "$USER_NAME" "$PLAN"
        fi
    elif [ -n "${PANEL_PASSWORD:-}" ]; then
        echo "creating $USER_NAME on '$PLAN'"
        opencli user-add "$USER_NAME" "$PANEL_PASSWORD" "$EMAIL" "$PLAN" </dev/null
    else
        echo "$USER_NAME doesn't exist and no password was given, the suite's setup has to create it"
    fi
}

reset_account "$USER_NAME" "${PANEL_EMAIL:-$USER_NAME@example.com}"
# the serial specs (tests/serial/) change things account-wide, on their own account they run next to the parallel ones
if [ -n "${PANEL_PASSWORD:-}" ]; then
    reset_account "$SERIAL_NAME" "$SERIAL_NAME@example.com"
fi

# the suite's domains (SUITE_DOMAINS, SERIAL_DOMAIN from the workflow) are added here instead of one by one in the
# Playwright setup, while the runner installs Playwright; the setup only adds what's still missing
add_domains() {
    local owner="$1"; shift
    local d
    id "$owner" >/dev/null 2>&1 || return 0
    for d in "$@"; do
        [ -f "/etc/openpanel/caddy/domains/$d.conf" ] && continue
        echo "adding $d to $owner"
        opencli domains-add "$d" "$owner" </dev/null >/dev/null 2>&1 || echo "adding $d to $owner failed"
    done
}
if [ -n "${SUITE_DOMAINS:-}" ]; then
    # shellcheck disable=SC2086
    add_domains "$USER_NAME" $SUITE_DOMAINS
    [ -n "${SERIAL_DOMAIN:-}" ] && add_domains "$SERIAL_NAME" "$SERIAL_DOMAIN"
    # php-fpm and the webserver of a new account come up in the background, wait until the first domain answers
    for d in ${SUITE_DOMAINS%% *} ${SERIAL_DOMAIN:-}; do
        for _ in $(seq 1 60); do
            code=$(curl -sk -o /dev/null -w '%{http_code}' --max-time 5 --resolve "$d:443:127.0.0.1" "https://$d/")
            [ "$code" != 000 ] && [ "$code" -lt 500 ] && break
            sleep 3
        done
        echo "$d answers $code"
    done
fi

# the admin suite stops the FTP server and switches IMAP off and back on, a run killed in between
# (job timeout, cancel, daily reset) leaves them off and the ftp, api and webmail specs fail.
# stopping FTP can remove the container too (#1479: openadmin_ftp was gone), so start it when it's missing as well
if [ "$(podman inspect -f '{{.State.Running}}' openadmin_ftp 2>/dev/null)" != "true" ]; then
    echo "starting openadmin_ftp"
    (cd /root && podman-compose up -d openadmin_ftp >/dev/null 2>&1)
fi

# the user panel only checks that the shared phpmyadmin container runs and otherwise shows
# "phpMyAdmin is currently unavailable" (#1485), so bring it up the same way
if [ "$(podman inspect -f '{{.State.Running}}' phpmyadmin 2>/dev/null)" != "true" ]; then
    echo "starting phpmyadmin"
    podman start phpmyadmin >/dev/null 2>&1 || (cd /root && podman-compose up -d phpmyadmin >/dev/null 2>&1)
fi

MAILENV=/usr/local/mail/openmail/mailserver.env
if [ -f "$MAILENV" ] && grep -q '^ENABLE_IMAP=0$' "$MAILENV"; then
    echo "turning IMAP back on (webmail needs it) and recreating the mailserver"
    sed -i 's/^ENABLE_IMAP=0$/ENABLE_IMAP=1/' "$MAILENV"
    (
        cd /usr/local/mail/openmail/ || exit 0
        rc=$(podman ps --format '{{.Names}}' | grep -qx openadmin_roundcube && echo 1)
        podman-compose down roundcube mailserver >/dev/null 2>&1
        podman-compose up -d mailserver >/dev/null 2>&1
        if [ -n "$rc" ]; then podman-compose up -d roundcube >/dev/null 2>&1; fi
    )
    for _ in $(seq 1 60); do
        timeout 3 bash -c 'exec 3<>/dev/tcp/127.0.0.1/143; head -c 4 <&3' 2>/dev/null | grep -q OK && break
        sleep 5
    done
fi

# general_settings moves the user panel to 2084 and a custom proxy path, a run that dies before putting them back leaves the whole suite on ERR_CONNECTION_REFUSED
if [ "$(opencli proxy 2>/dev/null)" != "openpanel" ]; then
    echo "putting the /openpanel proxy path back"
    opencli proxy default --no-restart >/dev/null
fi
if [ "$(opencli port 2>/dev/null)" != "2083" ]; then
    echo "moving the user panel back to 2083"
    opencli port default --no-restart >/dev/null
    restart=2
fi

# the admin suite edits the list of PHP options users can change, a run that dies in between leaves one option and
# PHP > Options has nothing else to edit. It's read on every request, no restart
OPTIONS=/etc/openpanel/php/options.txt
if ! grep -qx max_execution_time "$OPTIONS" 2>/dev/null; then
    echo "putting the default PHP options list back"
    cat > "$OPTIONS" <<'OPTS'
allow_url_fopen
date.timezone
disable_functions
display_errors
error_reporting
file_uploads
log_errors
max_execution_time
max_input_time
max_input_vars
memory_limit
open_basedir
output_buffering
post_max_size
short_open_tag
upload_max_filesize
zlib.output_compression
OPTS
fi

if [ "$restart" != 0 ]; then
    echo "restarting openpanel"
    # a port change only applies on recreate, podman restart keeps the old mapping
    if [ "$restart" = 2 ]; then
        (cd /root && podman-compose up -d --force-recreate openpanel >/dev/null 2>&1)
    else
        podman restart openpanel >/dev/null
    fi
    for _ in $(seq 1 60); do
        curl -sk -o /dev/null --max-time 3 https://127.0.0.1:2083/login && break
        sleep 2
    done
fi

# SSH DESTINATION FOR THE BACKUP RESTORE TESTS: a new random user and folder on this server on every run,
# the BACKUP_SSH_* lines printed at the end go into the suite's .env
# the backup restore spec is serial, so its key goes into the serial account
BK_ACCOUNT="$USER_NAME"
id "$SERIAL_NAME" >/dev/null 2>&1 && BK_ACCOUNT="$SERIAL_NAME"
BASE_URL=$(opencli user-login "$USER_NAME" 2>/dev/null | sed -E 's#(https?://[^/]+).*#\1#')
# the panel's hostname is used: the account's containers reach the server through container_hosts, the panel through dns
BK_HOST=$(echo "$BASE_URL" | sed -E 's#https?://([^/:]+).*#\1#')
BK_PORT=$(sshd -T 2>/dev/null | awk '$1=="port"{print $2; exit}'); BK_PORT=${BK_PORT:-22}
# the users, folders with their archives and keys from earlier runs go first
for old in $(grep -oE '^opbk[a-z0-9]{8}:' /etc/passwd | tr -d :); do
  pkill -u "$old" 2>/dev/null; userdel -r "$old" 2>/dev/null && echo "BACKUP SSH: removed $old from an earlier run"
done
rm -f /home/$BK_ACCOUNT/docker-data/volumes/${BK_ACCOUNT}_html_data/_data/.backup_*_id_ed25519
BK_USER="opbk$(tr -dc a-z0-9 </dev/urandom | head -c 8)"
BK_HOME="/var/lib/$BK_USER"
BK_PATH="$BK_HOME/backups_$(tr -dc a-z0-9 </dev/urandom | head -c 8)"
# the panel only reads the key from the top of the account's web root, outside every domain's docroot so it's never served
BK_KEY_NAME=".backup_$(tr -dc a-z0-9 </dev/urandom | head -c 8)_id_ed25519"
HTML_DATA="/home/$BK_ACCOUNT/docker-data/volumes/${BK_ACCOUNT}_html_data/_data"
BK_OK=1
if [[ "$BK_HOST" =~ ^[0-9.]+$ ]]; then
  echo "BACKUP SSH: the panel is reached by an ip, the backup tests need a hostname, skipped"; BK_OK=0
elif ! [ -d "$HTML_DATA" ]; then
  echo "BACKUP SSH: $HTML_DATA is missing, skipped"; BK_OK=0
fi
if [ "$BK_OK" = 1 ]; then
  useradd --system --create-home --home-dir "$BK_HOME" --shell /bin/sh "$BK_USER"
  install -d -m 700 -o "$BK_USER" -g "$BK_USER" "$BK_HOME/.ssh"
  install -d -m 755 -o "$BK_USER" -g "$BK_USER" "$BK_PATH"
  ssh-keygen -q -t ed25519 -N '' -C "$BK_USER" -f "$HTML_DATA/$BK_KEY_NAME"
  install -m 600 -o "$BK_USER" -g "$BK_USER" "$HTML_DATA/$BK_KEY_NAME.pub" "$BK_HOME/.ssh/authorized_keys"
  rm -f "$HTML_DATA/$BK_KEY_NAME.pub"
  chown --reference="$HTML_DATA" "$HTML_DATA/$BK_KEY_NAME"
  chmod 600 "$HTML_DATA/$BK_KEY_NAME"
  if sshd -T 2>/dev/null | grep -qiE '^(allowusers|allowgroups) '; then
    echo "BACKUP SSH: sshd has AllowUsers/AllowGroups, add $BK_USER there or the backup tests fail"
  fi
  # the hostname has to be in the hosts file of the account's containers, else they'd look it up in dns and get the public ip, which pasta keeps inside the container
  grep -qw "$BK_HOST" /etc/openpanel/docker/container_hosts 2>/dev/null || opencli docker-hosts --apply "$BK_ACCOUNT" </dev/null >/dev/null 2>&1
  # the same way the backup container will connect: the key from here and from inside a container of the account
  if ! ssh -q -i "$HTML_DATA/$BK_KEY_NAME" -p "$BK_PORT" -o BatchMode=yes -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null "$BK_USER@$BK_HOST" true </dev/null; then
    echo "BACKUP SSH: $BK_USER@$BK_HOST:$BK_PORT refused the key"; BK_OK=0
  fi
  # inside the containers the name is what container_hosts says, try that address from the netns of a running container of the account
  BK_ADDR=$(awk -v h="$BK_HOST" '{for(i=2;i<=NF;i++) if($i==h){print $1; exit}}' /etc/openpanel/docker/container_hosts 2>/dev/null)
  BK_UID=$(id -u "$BK_ACCOUNT")
  BK_PID=$(CONTAINER_HOST="unix:///run/user/$BK_UID/podman/podman.sock" podman --remote ps --format '{{.Pid}}' 2>/dev/null | awk '$1>0{print; exit}')
  if [ -z "$BK_ADDR" ]; then
    echo "BACKUP SSH: $BK_HOST is not in /etc/openpanel/docker/container_hosts, the backup container would get the public ip from dns"; BK_OK=0
  elif [ -z "$BK_PID" ]; then
    echo "BACKUP SSH: no running container of $BK_ACCOUNT to test from, $BK_HOST -> $BK_ADDR:$BK_PORT not checked"
  elif ! nsenter --net="/proc/$BK_PID/ns/net" timeout 5 bash -c "</dev/tcp/$BK_ADDR/$BK_PORT" </dev/null 2>/dev/null; then
    echo "BACKUP SSH: $BK_ADDR:$BK_PORT ($BK_HOST) can't be reached from the account's containers"; BK_OK=0
  fi
fi
if [ "$BK_OK" = 1 ]; then
  echo "BACKUP_SSH_HOST=$BK_HOST"
  echo "BACKUP_SSH_PORT=$BK_PORT"
  echo "BACKUP_SSH_USER=$BK_USER"
  echo "BACKUP_SSH_PATH=$BK_PATH"
  echo "BACKUP_SSH_KEY=/var/www/html/$BK_KEY_NAME"
fi

# the suite sizes its workers by the cores of the server the panel runs on, not the machine running Playwright
echo "E2E_CPUS=$(nproc)"
# the account the serial specs log in to, with PANEL_PASSWORD
id "$SERIAL_NAME" >/dev/null 2>&1 && echo "SERIAL_USERNAME=$SERIAL_NAME"

# logins go through the broker, which reads the panel database: the page answers before that database is back up
for _ in $(seq 1 60); do
    mariadb --defaults-extra-file=/etc/my.cnf -D panel -N -B -e 'SELECT 1' >/dev/null 2>&1 && break
    sleep 2
done

echo "baseline ready"
