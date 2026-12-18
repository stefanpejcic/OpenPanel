#!/bin/bash

# passkeys table now comes from plans.sql and the panel no longer creates it on first use, so older installs get it here
DB_CNF=/etc/my.cnf
DB_NAME=panel
if [ -f "$DB_CNF" ] && command -v mariadb >/dev/null 2>&1; then
    echo "Making sure the user_passkeys table exists..."
    mariadb --defaults-extra-file="$DB_CNF" -D "$DB_NAME" -e "CREATE TABLE IF NOT EXISTS user_passkeys (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        credential_id VARCHAR(255) NOT NULL UNIQUE,
        public_key TEXT NOT NULL,
        sign_count INT NOT NULL DEFAULT 0,
        name VARCHAR(100) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        last_used_at TIMESTAMP NULL,
        backup_eligible TINYINT(1) NULL,
        INDEX idx_user_id (user_id)
    ) ENGINE=InnoDB;" || echo "Failed to create the user_passkeys table, passkeys won't work until it exists"
    # tables made before backup_eligible existed, information_schema since ADD COLUMN IF NOT EXISTS is MariaDB only
    has_col=$(mariadb --defaults-extra-file="$DB_CNF" -D "$DB_NAME" -N -B -e "SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user_passkeys' AND COLUMN_NAME = 'backup_eligible';" 2>/dev/null)
    if [ "$has_col" = "0" ]; then
        echo "Adding backup_eligible to the user_passkeys table..."
        mariadb --defaults-extra-file="$DB_CNF" -D "$DB_NAME" -e "ALTER TABLE user_passkeys ADD COLUMN backup_eligible TINYINT(1) NULL;" \
            || echo "Failed to add backup_eligible to user_passkeys"
    fi
else
    echo "$DB_CNF or the mariadb client is missing, could not create the user_passkeys table."
fi

# hourly email limits count by the mailbox that logged in, with the sender address anyone outside could fake it and use up someone's limit
# only the match is replaced, custom limits set in OpenAdmin stay
POSTFWD_CF=/usr/local/mail/openmail/postfwd/postfwd.cf
if grep -qE '^id=limit_[^ ]+ ; sender=~' "$POSTFWD_CF" 2>/dev/null; then
    echo "Updating the hourly email limit rules..."
    sed -i -E 's/^(id=limit_[^ ]+ ; )sender=~/\1sasl_username=~/' "$POSTFWD_CF"
    podman kill --signal=HUP postfwd >/dev/null 2>&1
fi

# .cs and .csproj in the File Manager's editable extensions, without them users can't create the files of a .NET app
# only the missing ones are added to the list the server has, an empty or missing list is left alone (missing means the panel's own default, which has them)
op_config=/etc/openpanel/openpanel/conf/openpanel.config
if grep -qE '^filemanager_edit_extensions="?[^"[:space:]]' "$op_config" 2>/dev/null; then
    for ext in .cs .csproj; do
        current=$(grep -m1 '^filemanager_edit_extensions=' "$op_config" | cut -d= -f2- | tr -d '"\r')
        case " $current " in *" $ext "*) continue ;; esac
        tmp=$(mktemp) || break
        if sed -E "s/^(filemanager_edit_extensions=\"?[^\"]*[^\"[:space:]])([\"[:space:]]*)$/\1 $ext\2/" "$op_config" > "$tmp" && [ -s "$tmp" ] && ! cmp -s "$tmp" "$op_config"; then
            cat "$tmp" > "$op_config"
            echo "Added $ext to filemanager_edit_extensions in $op_config"
        else
            echo "Could not add $ext to filemanager_edit_extensions in $op_config, add it in OpenAdmin > Settings > OpenPanel."
        fi
        rm -f "$tmp"
    done
fi

# Track Delivery reads the mail log into a database per user, only once the admin enables the email_track module, until then the cron job does nothing
if [ -f "$op_config" ] && ! grep -q '^email_track_days=' "$op_config"; then
    if grep -q '^resource_usage_retention=' "$op_config"; then
        sed -i '/^resource_usage_retention=/a email_track_days=10' "$op_config"
        echo "Added email_track_days=10 to $op_config"
    else
        echo "Could not add email_track_days to $op_config, emails in Track Delivery are kept for 10 days."
    fi
fi
CRON_FILE="${CRON_FILE:-/etc/cron.d/openpanel}"
if [ -f "$CRON_FILE" ] && ! grep -q "opencli email-track" "$CRON_FILE"; then
    # in place, the file keeps its mode (cron ignores a group or world writable one)
    [ -z "$(tail -c1 "$CRON_FILE")" ] || echo >> "$CRON_FILE"
    echo '* * * * * root /usr/local/bin/opencli email-track sync --quiet' >> "$CRON_FILE"
    echo "Added the opencli email-track cron job to $CRON_FILE"
fi

# phpMyAdmin and Roundcube on the PHP security releases of 17 December 2026: https://www.php.net/archive/2026.php#2026-12-17-1
# 2.0.37 had the same step, but their images were not rebuilt yet when it came out, so it left both on the old PHP. The accounts' PHP images were, 2.0.37 updated those
# a container is only recreated once its image really has the fixed PHP, and nothing happens when it already runs it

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
        echo "$image still has PHP $version (the fixes are in $fixed), Roundcube not updated - run this update again once it's rebuilt: wget -O - https://raw.githubusercontent.com/stefanpejcic/OpenPanel/refs/heads/main/UPDATES/2.0.38/UPDATE.sh | bash"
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

pma_image=""
if podman container exists phpmyadmin 2>/dev/null; then
    if opencli docker-update --help 2>&1 | grep -q -- "--no-php-move"; then
        pma_image=$(podman inspect -f '{{.ImageName}}' phpmyadmin 2>/dev/null)
        pma_image="${pma_image:-phpmyadmin:latest}"
    else
        echo "opencli docker-update has no --no-php-move, phpMyAdmin not updated - run opencli update --cli first, then this update again."
    fi
fi

# OpenLiteSpeed runs the one lsphp its image carries. 1.9.5-lsphpXX was not rebuilt with the PHP fixes of 17 December 2026, 1.9.6-lsphpXX
# and latest-lsphpXX were, so pins older than 1.9.6 move to it with the same lsphp, like in 2.0.29. `latest` carries only lsphp82 since
# 20 November 2026: an account on it ran 8.2 whatever its default PHP said, and a recreate moved a container from 8.5 to 8.2. `latest` or
# no tag becomes latest-lsphpXX for the lsphp the running openlitespeed container has, or the file's DEFAULT_PHP_VERSION when none runs
OLS_FIXED="1.9.6"
OLS_REPO="litespeedtech/openlitespeed"
ols_images=""
ols_users=""
# ols_set FILE TAG: sets OPENLITESPEED_VERSION, written in place to keep owner and permissions
ols_set() {
    local tmp
    tmp=$(mktemp) || return 1
    if grep -q "^OPENLITESPEED_VERSION=" "$1"; then
        sed -E "s/^OPENLITESPEED_VERSION=.*/OPENLITESPEED_VERSION=\"$2\"/" "$1" > "$tmp"
    else
        { cat "$1"; echo "OPENLITESPEED_VERSION=\"$2\""; } > "$tmp"
    fi
    [ -s "$tmp" ] && cat "$tmp" > "$1"
    rm -f "$tmp"
}
for env in /etc/openpanel/docker/compose/2.0/.env /home/*/.env; do
    [ -f "$env" ] || continue
    val=$(grep -m1 "^OPENLITESPEED_VERSION=" "$env" | cut -d= -f2- | tr -d "\"' \r")
    user=""
    ols=""
    case "$env" in
        /home/*)
            user=$(basename "$(dirname "$env")")
            grep -qE "^WEB_SERVER=[\"']?openlitespeed" "$env" && ols=1
            ;;
    esac
    sock="/run/user/$(id -u "$user" 2>/dev/null)/podman/podman.sock"
    new=""
    if [[ "$val" =~ ^([0-9]+\.[0-9]+\.[0-9]+)-(lsphp[0-9]+)$ ]] && [ "${BASH_REMATCH[1]}" != "$OLS_FIXED" ] \
       && [ "$(printf '%s\n%s\n' "${BASH_REMATCH[1]}" "$OLS_FIXED" | sort -V | head -n1)" = "${BASH_REMATCH[1]}" ]; then
        case "${BASH_REMATCH[2]}" in
            lsphp8[2-5]) new="$OLS_FIXED-${BASH_REMATCH[2]}" ;;
            *) echo "$env: OPENLITESPEED_VERSION=$val, upstream has no ${BASH_REMATCH[2]} build with the PHP fixes, left alone" ;;
        esac
    elif [ -z "$val" ] || [ "$val" = "latest" ]; then
        php=""
        if [ -n "$ols" ] && [ -S "$sock" ]; then
            php=$(CONTAINER_HOST="unix://$sock" timeout 30 podman --remote exec openlitespeed readlink -f /usr/local/lsws/fcgi-bin/lsphp 2>/dev/null \
                | sed -nE 's|^/usr/local/lsws/lsphp(8[2-5])/.*|\1|p')
        fi
        if [ -z "$php" ]; then
            php=$(grep -m1 "^DEFAULT_PHP_VERSION=" "$env" | cut -d= -f2- | tr -d "\"' \r.")
            case "$php" in 8[2-5]) ;; *) php=85 ;; esac
        fi
        new="latest-lsphp$php"
    fi
    if [ -n "$new" ] && ols_set "$env" "$new"; then
        echo "OPENLITESPEED_VERSION ${val:-unset} -> $new in $env"
        val="$new"
    fi
    [ -n "$ols" ] || continue
    image="$OLS_REPO:$val"
    ols_users="$ols_users $user"
    case " $ols_images " in *" $image "*) ;; *) ols_images="$ols_images $image" ;; esac
    # a copy of the tag in the user's own store wins over the shared one when the container is recreated, so docker-update would leave it on the old image
    if [ -S "$sock" ] && CONTAINER_HOST="unix://$sock" timeout 30 podman --remote images --format '{{.Repository}}:{{.Tag}} {{.ReadOnly}}' 2>/dev/null \
            | grep -qxE "(docker\.io/)?$OLS_REPO:$val false"; then
        CONTAINER_HOST="unix://$sock" timeout 30 podman --remote untag "docker.io/$OLS_REPO:$val" >/dev/null 2>&1 \
            && echo "Removed the $OLS_REPO:$val tag from the own image store of $user, the shared store gets the current build"
    fi
done
if [ -n "$ols_images" ] && ! opencli docker-update --help 2>&1 | grep -q -- "--no-php-move"; then
    echo "opencli docker-update has no --no-php-move, OpenLiteSpeed not updated - run opencli update --cli first, then this update again."
    ols_images=""
fi

# in its own unit like in 2.0.37: opencli update kills this script after 300 seconds, which could be between removing a container and starting the new one
PHP_LOG=/var/log/openpanel/updates/2.0.38-php.log
mkdir -p "$(dirname "$PHP_LOG")"
# a file and not bash -c: systemd replaces ${...} in the arguments of a unit
if PHP_RUN=$(mktemp /root/.openpanel-php-update.XXXXXX); then
    {
        echo 'rm -f "$0"'
        # without INVOCATION_ID and NOTIFY_SOCKET podman puts conmon of the recreated containers in their own scope, with them systemd kills the containers when the unit ends
        echo 'unset INVOCATION_ID NOTIFY_SOCKET'
        declare -p RC_PHP_FIXED MAIL_DIR MAIL_COMPOSE RC_CONTAINER pma_image ols_images ols_users
        declare -f rc_php_outdated update_roundcube update_php_image
        echo "own_unit=openpanel-php-update-$$.service"
        cat <<'EOF'
while systemctl list-units --no-legend --plain "openpanel-php-update-*" "openpanel-image-update-*" 2>/dev/null | grep -vF "$own_unit" | grep -q " active "; do
    echo "Waiting for an earlier image update to finish..."
    sleep 30
done
[ -n "$pma_image" ] && update_php_image "$pma_image"
update_roundcube
for image in $ols_images; do update_php_image "$image"; done
for user in $ols_users; do
    v=$(CONTAINER_HOST="unix:///run/user/$(id -u "$user")/podman/podman.sock" timeout 30 podman --remote exec openlitespeed /usr/local/lsws/fcgi-bin/lsphp -v 2>/dev/null | head -n1)
    echo "$user: ${v:-openlitespeed is not running}"
done
echo "PHP update finished."
EOF
    } > "$PHP_RUN"
    echo "Updating phpMyAdmin, Roundcube and OpenLiteSpeed in the background, follow it with: tail -f $PHP_LOG"
    if ! systemd-run --unit="openpanel-php-update-$$" --collect --quiet --setenv=HOME=/root \
            -p StandardOutput="append:$PHP_LOG" -p StandardError="append:$PHP_LOG" \
            /bin/bash "$PHP_RUN" 2>/dev/null; then
        setsid nohup /bin/bash "$PHP_RUN" >> "$PHP_LOG" 2>&1 </dev/null &
    fi
else
    echo "Could not create a file in /root, phpMyAdmin, Roundcube and OpenLiteSpeed not updated - run this update again."
fi
