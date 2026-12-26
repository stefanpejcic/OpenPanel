#!/bin/bash

# lists of blocked IPs had the address of the connection, which is Cloudflare's for domains behind it, client_ip is the visitor's
# a list without any address blocked every visitor, that one is emptied
DENY_DIR="${DENY_DIR:-/etc/openpanel/caddy/deny}"
caddy_valid() { timeout 120 podman exec caddy caddy validate --config /etc/caddy/Caddyfile </dev/null >/dev/null 2>&1; }

# how an address starts, IPv6 can begin with a letter
ADDR='([0-9]|[0-9a-fA-F]{0,4}:)'
deny_old=()
for f in "$DENY_DIR"/*.ips; do
    [ -f "$f" ] && [ ! -L "$f" ] && grep -q '^@blocked {' "$f" || continue
    if grep -qE "^[[:space:]]*remote_ip[[:space:]]+$ADDR" "$f" || ! grep -qE "^[[:space:]]*(remote|client)_ip[[:space:]](.*[[:space:]])?$ADDR" "$f"; then
        deny_old+=("$f")
    fi
done

if [ ${#deny_old[@]} -gt 0 ]; then
    if ! caddy_valid; then
        echo "Caddy isn't running or refuses its configuration, lists of blocked IPs stay as they are. Save them again on the IP Blocker page once it works"
    elif ! deny_bak=$(mktemp -d) || ! cp -p "${deny_old[@]}" "$deny_bak/"; then
        echo "No room for a copy of the lists of blocked IPs, they stay as they are. Free some disk space and save them again on the IP Blocker page"
        [ -z "$deny_bak" ] || rm -rf "$deny_bak"
    else
        for f in "${deny_old[@]}"; do
            if grep -qE "^[[:space:]]*remote_ip[[:space:]]+$ADDR" "$f"; then
                sed -E "s/^([[:space:]]*)remote_ip([[:space:]]+$ADDR)/\1client_ip\2/" "$deny_bak/$(basename "$f")" > "$f"
            else
                : > "$f"
                echo "List of blocked IPs of $(basename "$f" .ips) had no address and blocked everyone, it's empty now"
            fi
        done
        if caddy_valid; then
            timeout 120 podman exec caddy caddy reload --config /etc/caddy/Caddyfile </dev/null >/dev/null 2>&1 || echo "Caddy could not be reloaded, run: podman exec caddy caddy reload --config /etc/caddy/Caddyfile"
            echo "Blocked IPs work behind Cloudflare too, lists changed: ${#deny_old[@]}"
        else
            for f in "${deny_old[@]}"; do cat "$deny_bak/$(basename "$f")" > "$f"; done
            echo "Caddy doesn't accept the new lists of blocked IPs, they stay as they were"
        fi
        rm -rf "$deny_bak"
    fi
fi
