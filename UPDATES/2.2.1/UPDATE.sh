#!/bin/bash

# new account backups: only what changed is sent to the destination, the admin turns them on for each account
# until then every account stays on the backups it has now
FEATURES_JSON="${FEATURES_JSON:-/etc/openpanel/openadmin/config/features.json}"
FEATURE_SETS="${FEATURE_SETS:-/etc/openpanel/openpanel/features}"
PANEL_CONFIG="${PANEL_CONFIG:-/etc/openpanel/openpanel/conf/openpanel.config}"
CRON_FILE="${CRON_FILE:-/etc/cron.d/openpanel}"
OPENCLI="${OPENCLI:-/usr/local/bin/opencli}"

# list it under OpenAdmin > Settings > Modules, right after the old backups
add_backups_module() {
    [ -f "$FEATURES_JSON" ] || return 0
    jq -e '.[] | select(.name == "backups_v2")' "$FEATURES_JSON" >/dev/null 2>&1 && return 0
    local tmp; tmp=$(mktemp)
    if jq '{
        "name": "backups_v2",
        "title": "Account Backups",
        "description": "If enabled, users can look inside, restore and download the backups the server makes of their account.",
        "link": "/backups-v2",
        "type": "enterprise",
        "help_link": "https://openpanel.com/docs/admin/settings/modules/#account-backups"
    } as $new | ((map(.name) | index("backups")) // (length - 1)) as $i | .[:$i + 1] + [$new] + .[$i + 1:]' "$FEATURES_JSON" > "$tmp" && [ -s "$tmp" ]; then
        # written in place so the file keeps its owner and mode
        cat "$tmp" > "$FEATURES_JSON"
    else
        echo "Could not add the Account Backups module to $FEATURES_JSON"
    fi
    rm -f "$tmp"
}

# users see the page only after the admin moved their account, so it can be on from the start
enable_backups_module() {
    local now tmp
    [ -f "$PANEL_CONFIG" ] || return 0
    # without the license it stays off, adding the license turns it on
    grep -qE '^key="?(enterprise|noc|lifetime)' "$PANEL_CONFIG" || return 0
    now=$(grep -m1 '^enabled_modules=' "$PANEL_CONFIG" | cut -d= -f2- | tr -d "\"' \r")
    if [ -n "$now" ] && [[ ",$now," != *,backups_v2,* ]]; then
        tmp=$(mktemp)
        awk -v v="enabled_modules=$now,backups_v2" '/^enabled_modules=/ && !done {print v; done=1; next} {print}' "$PANEL_CONFIG" > "$tmp" \
            && grep -q '^enabled_modules=.*,backups_v2$' "$tmp" && cat "$tmp" > "$PANEL_CONFIG"
        rm -f "$tmp"
    fi
}

# only plans that already give backups to users, without the module the line does nothing
add_backups_feature() {
    local tmp set
    for set in "$FEATURE_SETS"/*.txt; do
        [ -f "$set" ] && grep -qx 'backups' "$set" && ! grep -qx 'backups_v2' "$set" || continue
        tmp=$(mktemp)
        awk '{print} $0 == "backups" {print "backups_v2"}' "$set" > "$tmp" && [ -s "$tmp" ] && cat "$tmp" > "$set"
        rm -f "$tmp"
    done
}

# checks every 10 minutes whose backup is due, it does nothing until the backups are turned on
add_backups_cron() {
    [ -f "$CRON_FILE" ] || return 0
    grep -q 'opencli backups-run --due' "$CRON_FILE" && return 0
    # a file without a newline at the end would get both jobs on one line
    [ -z "$(tail -c1 "$CRON_FILE")" ] || echo >> "$CRON_FILE"
    echo '*/10 * * * * root /usr/local/bin/opencli backups-run --due --quiet' >> "$CRON_FILE"
}

# the destination, schedule and retention of the old backups are read once and saved turned off, a second run changes nothing
import_old_backups() {
    local out
    if out=$("$OPENCLI" backups-config import --json 2>/dev/null); then
        # only said when a destination was taken over, there are no settings in the answer the second time
        jq -e '(.settings.destination.type // "") != ""' <<< "$out" >/dev/null 2>&1 || return 0
        echo "The settings of your backups were copied to OpenAdmin > Backups > Backup settings. They are off until you check them and turn them on, the current backups work as before."
        jq -r '.notes[]?' <<< "$out" 2>/dev/null
    else
        echo "The settings of your backups could not be copied, the current backups work as before. Try again with: opencli backups-config import"
    fi
}

add_backups_module
enable_backups_module
add_backups_feature
add_backups_cron
import_old_backups
