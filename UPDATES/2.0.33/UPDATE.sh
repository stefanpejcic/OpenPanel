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
