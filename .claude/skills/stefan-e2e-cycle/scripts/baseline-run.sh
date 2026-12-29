#!/bin/bash
# Runs the suite's own baseline (~/openpanel-tests/openpanel/e2e-baseline.sh, the one CI uses) on a test server:
#   scripts/baseline-run.sh [server]     server is a name from ~/na, stefan when left out
# Its output has the BACKUP_SSH_*, SERIAL_USERNAME and E2E_CPUS lines for the suite's .env
set -eu
T=${TESTS_DIR:-$HOME/openpanel-tests}/openpanel
env_of() { sed -n "s/^$1=//p" "$T/.env" | tail -1 | tr -d "\"'"; }
user=$(env_of PANEL_USERNAME); pass=$(env_of PANEL_PASSWORD)
[ -n "$user" ] && [ -n "$pass" ] || { echo "PANEL_USERNAME and PANEL_PASSWORD are missing in $T/.env" >&2; exit 1; }
# the domain lists live in the suite's helpers.ts
domains=$(sed -n '/export const SUITE_DOMAINS = \[/,/\];/p' "$T/helpers.ts" | grep -oE "[a-z0-9.-]+\.tests\.openpanel\.org" | tr '\n' ' ')
serial=$(grep -oP "export const SERIAL_DOMAIN = '\K[^']+" "$T/helpers.ts")
# in braces so bash reads all of it first, podman-compose would eat the rest of the script from stdin
{
    printf 'export PANEL_USERNAME=%q PANEL_PASSWORD=%q SUITE_DOMAINS=%q SERIAL_DOMAIN=%q\n{\n' "$user" "$pass" "$domains" "$serial"
    cat "$T/e2e-baseline.sh"
    printf '\n} </dev/null\nexit\n'
} | bash "$HOME/na" "${1:-stefan}"
