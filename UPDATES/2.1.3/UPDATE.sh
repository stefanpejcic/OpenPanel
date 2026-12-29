#!/bin/bash

# the known errors OpenPanel looks for when an app doesn't start
RULES="/etc/openpanel/openpanel/conf/failure_rules.yml"
if [ ! -f "$RULES" ]; then
    rules_new=$(mktemp)
    if curl -fsSL --max-time 30 --retry 3 -o "$rules_new" https://raw.githubusercontent.com/stefanpejcic/openpanel-configuration/main/openpanel/conf/failure_rules.yml && grep -q '^format:' "$rules_new"; then
        install -D -m 644 "$rules_new" "$RULES"
    else
        echo "Could not download $RULES, OpenPanel works without it but doesn't explain why an app failed"
    fi
    rm -f "$rules_new"
fi
