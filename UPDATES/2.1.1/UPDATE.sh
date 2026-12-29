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

# installers until October wrote csfpost.sh with a loop over podman[0-9]*, 2.0.33 and 2.0.34 looked for podman+ and skipped those servers (#1529)
CSFPOST="${CSFPOST:-/usr/local/csf/bin/csfpost.sh}"
if [ -f "$CSFPOST" ] && [ -f /etc/csf/csf.conf ] && ! grep -q "OP_PUBLISHED" "$CSFPOST"; then
    if grep -qF 'podman[0-9]*' "$CSFPOST" || grep -qF 'podman+' "$CSFPOST"; then
        cp -p "$CSFPOST" "$CSFPOST.bak-2.1.1"
        [ -z "$(tail -c1 "$CSFPOST")" ] || echo >> "$CSFPOST"
        cat >> "$CSFPOST" <<'EOF'
# csf's TCP_IN and UDP_IN only filter INPUT, published container ports are DNATed and pass through FORWARD, so a port taken
# out of TCP_IN stayed open (#1466). New connections to a published port are dropped unless the port they were sent to is
# in TCP_IN or UDP_IN. Stays below the LOCALINPUT jump, so csf.allow IPs still reach every port, the same as on the host.
op_tcp_in=$(sed -n 's/^TCP_IN = "\(.*\)"/\1/p' /etc/csf/csf.conf | tr ',' ' ')
op_udp_in=$(sed -n 's/^UDP_IN = "\(.*\)"/\1/p' /etc/csf/csf.conf | tr ',' ' ')
while iptables -D FORWARD ! -i podman+ -o podman+ -m conntrack --ctstate NEW -j OP_PUBLISHED 2>/dev/null; do :; done
if [ -n "$op_tcp_in" ]; then
  iptables -N OP_PUBLISHED 2>/dev/null || iptables -F OP_PUBLISHED
  for p in $op_tcp_in; do iptables -A OP_PUBLISHED -p tcp -m conntrack --ctstate DNAT --ctorigdstport "$p" -j RETURN; done
  for p in $op_udp_in; do iptables -A OP_PUBLISHED -p udp -m conntrack --ctstate DNAT --ctorigdstport "$p" -j RETURN; done
  iptables -A OP_PUBLISHED -m conntrack --ctstate DNAT -j DROP
  iptables -I FORWARD 1 ! -i podman+ -o podman+ -m conntrack --ctstate NEW -j OP_PUBLISHED
  if iptables -S LOCALINPUT >/dev/null 2>&1; then
    while iptables -D FORWARD ! -i podman+ -o podman+ -j LOCALINPUT 2>/dev/null; do :; done
    iptables -I FORWARD 1 ! -i podman+ -o podman+ -j LOCALINPUT
  fi
fi
EOF
        bash -c "$(sed -n '/^# csf.s TCP_IN and UDP_IN only filter INPUT/,$p' "$CSFPOST")"
        # csf that is off has no rules to add to
        if iptables -C FORWARD ! -i podman+ -o podman+ -m conntrack --ctstate NEW -j OP_PUBLISHED 2>/dev/null; then
            echo "Ports of system containers and IPs blocked by csf follow the firewall now, add a port to TCP_IN (OpenAdmin > Security > Firewall) to open it"
        else
            echo "The firewall rules for ports of system containers could not be added, run: csf -r"
        fi
    else
        echo "$CSFPOST was changed by hand, ports of system containers can stay open even when they aren't in csf's TCP_IN. See https://github.com/stefanpejcic/OpenPanel/issues/1529"
    fi
fi

# zones with DNSSEC turned on since the DNS server started were still served without signatures, a domain with a DS record at the registrar didn't resolve
if grep -qs '\.zone\.signed"' /etc/bind/named.conf.local && podman exec openpanel_dns rndc reconfig </dev/null >/dev/null 2>&1; then
    echo "DNS server loads the signed zones of domains with DNSSEC"
fi
