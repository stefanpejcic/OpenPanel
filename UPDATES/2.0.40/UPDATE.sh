#!/bin/bash

# usage stats stay off until the admin turns them on, opencli config update only knows keys that are in the file
OPENPANEL_CONFIG="${OPENPANEL_CONFIG:-/etc/openpanel/openpanel/conf/openpanel.config}"
if [ -f "$OPENPANEL_CONFIG" ] && grep -q "^\[PANEL\]" "$OPENPANEL_CONFIG" && ! grep -q "^usage_stats=" "$OPENPANEL_CONFIG"; then
    echo "Adding usage_stats=off to the [PANEL] section of $OPENPANEL_CONFIG..."
    sed -i "/^\[PANEL\]/a usage_stats=off" "$OPENPANEL_CONFIG"
fi

# sharing usage stats needs the admin's own yes, the key starts empty so OpenAdmin asks once
if [ -f "$OPENPANEL_CONFIG" ] && grep -q "^\[PANEL\]" "$OPENPANEL_CONFIG" && ! grep -q "^usage_stats_share=" "$OPENPANEL_CONFIG"; then
    echo "Adding usage_stats_share= to the [PANEL] section of $OPENPANEL_CONFIG..."
    sed -i "/^\[PANEL\]/a usage_stats_share=" "$OPENPANEL_CONFIG"
fi

CRON_FILE="${CRON_FILE:-/etc/cron.d/openpanel}"
if [ -f "$CRON_FILE" ] && ! grep -q "opencli usage-report" "$CRON_FILE"; then
    # in place, the file keeps its mode (cron ignores a group or world writable one)
    [ -z "$(tail -c1 "$CRON_FILE")" ] || echo >> "$CRON_FILE"
    echo '10 5 * * * root /usr/local/bin/opencli usage-report --wait >> /var/log/openpanel/admin/cron.log 2>&1' >> "$CRON_FILE"
    echo "Added the opencli usage-report cron job to $CRON_FILE"
fi
