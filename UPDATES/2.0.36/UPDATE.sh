#!/bin/bash

# apache and nginx in the accounts stop compressing, caddy already does zstd/gzip and compressing twice cost apache ~5x the CPU per request
# only the unchanged default block/line is edited, nothing is restarted, accounts pick it up on their next webserver reload or restart
# files are rewritten in place (same inode) so the bind mounts in running containers see the change
APACHE_NEW='# Caddy already compresses (zstd/gzip), doing it here too costs ~5x the CPU per request
# no-gzip also covers DEFLATE rules in .htaccess files
<IfModule deflate_module>
    SetEnv no-gzip 1
</IfModule>
'
NGINX_NEW='	# Caddy already compresses (zstd/gzip), gzip_static still serves prebuilt .gz files
	gzip                            off;
'
nocompress() { # file, apache|nginx
    [ -f "$1" ] && [ ! -L "$1" ] || return 0
    local tmp; tmp=$(mktemp)
    if [ "$2" = apache ]; then
        LC_ALL=C NEW="$APACHE_NEW" perl -0pe 's{<IfModule deflate_module>\n(?:    AddOutputFilterByType DEFLATE[^\n]*\n)+    DeflateCompressionLevel 6\n</IfModule>\n}{$ENV{NEW}}' "$1" > "$tmp"
    else
        LC_ALL=C NEW="$NGINX_NEW" perl -pe 's{^\tgzip {28}on;\n}{$ENV{NEW}}' "$1" > "$tmp"
    fi
    if [ -s "$tmp" ] && ! cmp -s "$tmp" "$1"; then
        cat "$tmp" > "$1" && compressed_off=$((compressed_off + 1))
    fi
    rm -f "$tmp"
}
compressed_off=0
nocompress /etc/openpanel/apache/httpd.conf apache
nocompress /etc/openpanel/nginx/nginx.conf nginx
nocompress /etc/openpanel/nginx/user-nginx.conf nginx
for f in /home/*/httpd.conf; do nocompress "$f" apache; done
for f in /home/*/nginx.conf; do nocompress "$f" nginx; done
if [ "$compressed_off" -gt 0 ]; then
    echo "Compression in Apache/Nginx turned off in $compressed_off files, Caddy compresses responses. Accounts use it after their next webserver reload or restart."
fi

# coraza WAF: every domain logs to one all.log instead of its own file, and SecRuleRemoveById ids go on one sorted line,
# caddy builds one WAF (the whole CRS in memory, ~3 MB) per distinct directives text, so domains with the same rules now share one
# the panel, OpenAdmin and opencli read a domain's entries from all.log by host and still read the old per-domain logs until logrotate drops them
# nothing is reloaded, caddy picks the new confs up on its next reload, until then it keeps writing the per-domain logs
CADDY_DIR=/etc/openpanel/caddy
WAF_FIX='
sub fix {
    my $blk = shift;
    $blk =~ s{^([ \t]*SecAuditLog[ \t]+)/var/log/caddy/coraza_waf/[^\s/]+\.log[ \t]*$}{$1/var/log/caddy/coraza_waf/all.log}mg;
    my (@out, @ids, $indent, $sentinel);
    for my $l (split /\n/, $blk, -1) {
        if ($l =~ /^([ \t]*)SecRuleRemoveById\b(.*)$/) {
            if (!defined $indent) { $indent = $1; push @out, "\0IDS\0"; }
            for my $id (split " ", $2) { if ($id eq "007") { $sentinel = 1 } else { push @ids, $id } }
            next;
        }
        push @out, $l;
    }
    if (defined $indent) {
        my %seen; my @u = sort { length($a) <=> length($b) or $a cmp $b } grep { !$seen{$_}++ } @ids;
        my @all = (($sentinel ? ("007") : ()), @u);
        @out = grep { defined } map { $_ eq "\0IDS\0" ? (@all ? $indent . "SecRuleRemoveById " . join(" ", @all) : undef) : $_ } @out;
    }
    return join "\n", @out;
}
s{(directives `)(.*?)(^[ \t]*`[ \t]*$)}{$1 . fix($2) . $3}msge;
'
waf_confs=$(grep -l 'coraza_waf' "$CADDY_DIR"/domains/*.conf "$CADDY_DIR"/suspended_domains/*.conf "$CADDY_DIR"/templates/domain.conf 2>/dev/null)
if [ -n "$waf_confs" ]; then
    waf_bak=/root/openpanel-2.0.36-caddy-waf-confs.tar.gz
    [ -e "$waf_bak" ] || tar -czf "$waf_bak" -P $waf_confs
    waf_changed=0
    for f in $waf_confs; do
        [ -f "$f" ] && [ ! -L "$f" ] || continue
        tmp=$(mktemp)
        LC_ALL=C perl -0777 -pe "$WAF_FIX" "$f" > "$tmp"
        if [ -s "$tmp" ] && ! cmp -s "$tmp" "$f"; then
            cat "$tmp" > "$f" && waf_changed=$((waf_changed + 1))
        fi
        rm -f "$tmp"
    done
    mkdir -p /var/log/caddy/coraza_waf && touch /var/log/caddy/coraza_waf/all.log
    if [ "$waf_changed" -gt 0 ]; then
        # a broken conf would stop the next reload for every domain, so it all goes back if caddy doesn't accept it
        if podman container exists caddy 2>/dev/null && ! podman exec caddy caddy validate --config /etc/caddy/Caddyfile >/dev/null 2>&1; then
            tar -xzf "$waf_bak" -P
            echo "WAF: caddy did not accept the new domain configs, the previous ones are back (from $waf_bak)."
        else
            echo "WAF: $waf_changed domain configs now log to /var/log/caddy/coraza_waf/all.log with sorted rule IDs, caddy uses them after its next reload (previous copies in $waf_bak)."
        fi
    fi
fi

# caddy-ratelimit keeps a prometheus series for every rate limit key (every visitor IP) and never drops them, caddy grew to several GB on busy servers
# disable_metrics turns that off, caddy uses it after its next reload and gives the memory back on its next restart
RL_CONF=/etc/openpanel/caddy/ratelimit.conf
if [ -f "$RL_CONF" ] && grep -q 'rate_limit ' "$RL_CONF" && ! grep -q 'disable_metrics' "$RL_CONF"; then
    cp -p "$RL_CONF" "$RL_CONF.bak-2.0.36"
    tmp=$(mktemp)
    # the line goes right before each rate_limit block's closing brace, the one after its zone block
    awk '/^[ \t]*rate_limit / { inrl = 1; depth = 0 }
         inrl { n = gsub(/{/, "{"); m = gsub(/}/, "}"); if (depth + n - m == 0 && m > 0) { match($0, /^[ \t]*/); print substr($0, 1, RLENGTH) "    disable_metrics"; inrl = 0 } depth += n - m }
         { print }' "$RL_CONF" > "$tmp"
    if [ -s "$tmp" ] && [ "$(grep -c 'disable_metrics' "$tmp")" = "$(grep -c '^[ \t]*rate_limit ' "$RL_CONF")" ]; then
        cat "$tmp" > "$RL_CONF"
        if podman container exists caddy 2>/dev/null && ! podman exec caddy caddy validate --config /etc/caddy/Caddyfile >/dev/null 2>&1; then
            cat "$RL_CONF.bak-2.0.36" > "$RL_CONF"
            echo "Rate limit: caddy did not accept disable_metrics, $RL_CONF is back as it was."
        else
            echo "Rate limit: metrics per visitor IP turned off in $RL_CONF (previous copy in $RL_CONF.bak-2.0.36), restart caddy to free the memory they hold: podman restart caddy"
        fi
    fi
    rm -f "$tmp"
fi

# apache: a site hung after every 1000 connections until its slowest PHP request ended (MaxConnectionsPerChild with one process)
# varnish: a full cache was bigger than the container's memory limit and got it OOM killed, and the default.vcl refused PURGE, kept 404s for a day and cut real query parameters
# only values and files still at an old default are changed, nothing is restarted, previous copies go to /root/openpanel-2.0.36-accounts
VCL_URL=https://raw.githubusercontent.com/stefanpejcic/openpanel-configuration/108089c664fee3a10c9ac37680696194482c161c/varnish/default.vcl
new_vcl=$(mktemp)
wget --timeout=15 --tries=2 -q -O "$new_vcl" "$VCL_URL" && grep -q 'beresp.status >= 400' "$new_vcl" || { echo "Failed to download $VCL_URL, default.vcl files are left as they are."; : > "$new_vcl"; }
python3 - "$new_vcl" <<'PY' || echo "Apache and Varnish defaults in the accounts could not be updated."
import glob, hashlib, os, re, stat, sys
import yaml

BACKUP = os.environ.get("ACCOUNTS_BACKUP", "/root/openpanel-2.0.36-accounts")
ROOT = os.environ.get("ACCOUNTS_ROOT", "")
new_vcl = open(sys.argv[1]).read()

# every default.vcl shipped so far, without the panel's cache lifetime block and with return (miss) and (pass) counted as the same
OLD_VCL = set("""65fccc3f16b5a876 476213404d98e7e2 d2d82d609d375709 7657d3ed0deb9d39 4caaedaee31a33b0 69025af6546e30b0 2e07ecd403184b9e
4bdc077cbcb5c9ee 68b1a9dc60f4c530 96e6ee3a2a592bb1 a5d197b00c70ea2f 8164634ad798d03d c4a64646ca85333a 8c5209f40d610b02""".split())
TTL_BLOCK = re.compile(r"    # openpanel-site-ttl-begin\n.*?    # openpanel-site-ttl-end\n\n", re.S)

OLD_ENTRY = {
    '''    entrypoint: ["/bin/sh", "-c", "cp /etc/varnish/default.vcl.template /etc/varnish/default.vcl && B=$$(getent ahostsv4 \\"$$WEB_SERVER\\" | awk 'NR==1{print $$1}') && sed -i \\"s|VARNISH_BACKEND_HOST|$${B:-$$WEB_SERVER}|g\\" /etc/varnish/default.vcl && exec /usr/local/bin/docker-varnish-entrypoint \\"$$@\\"", "varnish"]''',
    '''    entrypoint: ["/bin/sh", "-c", "cp /etc/varnish/default.vcl.template /etc/varnish/default.vcl && B=$$(getent ahostsv4 \\"$$WEB_SERVER\\" | awk 'NR==1{print $$1}') && sed -i \\"s|VARNISH_BACKEND_HOST|$${B:-$$WEB_SERVER}|g\\" /etc/varnish/default.vcl && exec /usr/local/bin/docker-varnish-entrypoint"]''',
    '''    entrypoint: /bin/sh -c "cp /etc/varnish/default.vcl.template /etc/varnish/default.vcl && sed -i 's|VARNISH_BACKEND_HOST|'"$WEB_SERVER"'|g' /etc/varnish/default.vcl && /usr/local/bin/docker-varnish-entrypoint"''',
}
OLD_CMD = '    command: [ "-n", "/var/lib/varnish" ]'
NEW_ENTRY = r"""    entrypoint: ["/bin/sh", "-c", "M=$$(cat /sys/fs/cgroup/memory.max 2>/dev/null); case \"$$M\" in ''|*[!0-9]*) M=524288000;; esac; export VARNISH_SIZE=$$((M * 6 / 10 / 1048576))M; cp /etc/varnish/default.vcl.template /etc/varnish/default.vcl && B=$$(getent ahostsv4 \"$$WEB_SERVER\" | awk 'NR==1{print $$1}') && sed -i \"s|VARNISH_BACKEND_HOST|$${B:-$$WEB_SERVER}|g\" /etc/varnish/default.vcl && exec /usr/local/bin/docker-varnish-entrypoint \"$$@\"", "varnish"]"""
# no -n, varnishadm, varnishstat and varnishreload wouldn't find varnish without the same -n
NEW_CMD = '    command: [ "-p", "thread_pools=1", "-p", "thread_pool_min=10", "-p", "vsl_space=16M" ]'
OLD_CMDS = (OLD_CMD, NEW_CMD, NEW_CMD.replace('[ ', '[ "-n", "/var/lib/varnish", '))
MALLOC = "narenas:1,dirty_decay_ms:1000,muzzy_decay_ms:0"


def apache(t):
    n = re.sub(r"^    MaxConnectionsPerChild   1000\n</IfModule>\n",
               "    # with one process a recycle waits for its slowest PHP request and the site hangs until then\n"
               "    MaxConnectionsPerChild   0\n</IfModule>\n", t, count=1, flags=re.M)
    if n != t and not re.search(r"^\s*KeepAliveTimeout\b", n, re.M | re.I):
        n = n.replace("    MaxConnectionsPerChild   0\n</IfModule>\n",
                      "    MaxConnectionsPerChild   0\n</IfModule>\n\n# Caddy reuses its connections, a new one costs a TLS handshake\nKeepAliveTimeout 60\n", 1)
    return n


def vcl(t):
    block = TTL_BLOCK.search(t)
    plain = TTL_BLOCK.sub("", t)
    key = re.sub(r"return[ \t]*\([ \t]*(?:miss|pass)[ \t]*\)[ \t]*;.*", "return (X);", plain).rstrip()
    if not new_vcl or hashlib.sha256(key.encode()).hexdigest()[:16] not in OLD_VCL:
        return t
    if not block:
        return new_vcl
    i = new_vcl.rindex("\n", 0, new_vcl.index("set beresp.grace")) + 1
    return new_vcl[:i] + block.group(0) + new_vcl[i:]


def compose(t):
    try:
        before = yaml.safe_load(t)
        svc = before["services"]["varnish"]
    except Exception:
        return t
    lines = t.split("\n")
    start = [i for i, l in enumerate(lines) if l.rstrip() == "  varnish:"]
    if len(start) != 1 or "MALLOC_CONF" in str(svc.get("environment")):
        return t
    end = next((i for i in range(start[0] + 1, len(lines)) if re.match(r"^ {0,2}[^\s#]", lines[i])), len(lines))
    b = [l.rstrip() for l in lines[start[0]:end]]
    e = [i for i, l in enumerate(b) if l in OLD_ENTRY]
    c = [i for i, l in enumerate(b) if l in OLD_CMDS]
    z = [i for i, l in enumerate(b) if re.match(r"^\s+(- VARNISH_SIZE=|VARNISH_SIZE:)", l)]
    if len(e) != 1 or len(c) != 1 or len(z) != 1:
        return t
    # the cache gets 60% of the container's RAM on every start, so a fixed VARNISH_SIZE isn't used anymore
    b[e[0]], b[c[0]] = NEW_ENTRY, NEW_CMD
    ind = b[z[0]][:len(b[z[0]]) - len(b[z[0]].lstrip())]
    b[z[0]] = ind + ("- MALLOC_CONF=" + MALLOC if b[z[0]].lstrip().startswith("-") else 'MALLOC_CONF: "%s"' % MALLOC)
    n = "\n".join(lines[:start[0]] + b + lines[end:])
    try:
        after = yaml.safe_load(n)
        ok = MALLOC in str(after["services"]["varnish"]["environment"])
        before["services"].pop("varnish"), after["services"].pop("varnish")
        return n if ok and before == after else t
    except Exception:
        return t


# accounts own their files, so no symlinks or hard links, and written in place to keep the owner, mode and bind mounts
def edit(path, fn):
    try:
        fd = os.open(ROOT + path, os.O_RDWR | os.O_NOFOLLOW | os.O_NONBLOCK)
    except OSError:
        return 0
    with os.fdopen(fd, "r+b") as f:
        st = os.fstat(fd)
        if not stat.S_ISREG(st.st_mode) or st.st_nlink != 1:
            return 0
        data = f.read()
        try:
            text = data.decode()
        except UnicodeDecodeError:
            return 0
        crlf = "\r\n" in text
        text = text.replace("\r\n", "\n")
        new = fn(text)
        if new == text:
            return 0
        keep = BACKUP + path
        os.makedirs(BACKUP, mode=0o700, exist_ok=True)
        os.makedirs(os.path.dirname(keep), exist_ok=True)
        if not os.path.exists(keep):
            with open(keep, "wb") as b:
                b.write(data)
        f.seek(0)
        f.write((new.replace("\n", "\r\n") if crlf else new).encode())
        f.truncate()
        return 1


homes = [h[len(ROOT):] for h in sorted(glob.glob(ROOT + "/home/*")) if os.path.isdir(h) and not os.path.islink(h)]
tpl = ["/etc/openpanel/docker/compose/1.0", "/etc/openpanel/docker/compose/2.0"]
a = edit("/etc/openpanel/apache/httpd.conf", apache) + sum(edit(h + "/httpd.conf", apache) for h in homes)
v = edit("/etc/openpanel/varnish/default.vcl", vcl) + sum(edit(h + "/default.vcl", vcl) for h in homes)
# two template dirs can be the same one through a symlink, the second pass then finds nothing to do
c = sum(edit(d + "/docker-compose.yml", compose) for d in tpl + homes)
if a:
    print("Apache: MaxConnectionsPerChild turned off in %d files, accounts use it after their next Apache restart." % a)
if v or c:
    print("Varnish: updated %d default.vcl and %d docker-compose.yml files (cache size follows the container's RAM), accounts use them the next time Varnish is turned off and on." % (v, c))
if a or v or c:
    print("Previous copies are in %s." % BACKUP)
PY
rm -f "$new_vcl"

# every server had the same certificate between caddy and the accounts' webservers, with its key in the public openpanel-configuration repo, now each one gets its own
# ECDSA P-256 instead of RSA 4096 also takes a new connection from ~12 ms of CPU to ~2 ms, visitors never see this certificate and caddy doesn't verify it
# only replaced when both files are ones we shipped, webservers load it on their next reload or restart
CERT_DIR="${CERT_DIR:-/etc/openpanel/nginx/certs}"
shipped_cert() { # sha256 of cert.crt, of cert.key
    printf '%s  %s\n%s  %s\n' "$1" "$CERT_DIR/cert.crt" "$2" "$CERT_DIR/cert.key" | sha256sum -c --status 2>/dev/null
}
if shipped_cert 0deff9b8f96e40e9ad65c992a4fc02629fe81b522473da7bbf3432658b19a3d1 511ced3ca9fb42e6df4d345601332c89342f0983f5cda301328d83ee1acf8583 \
    || shipped_cert d628f45f7929cebbd7b4a027355d204b6ed1e8963583486422a73517202ae585 c6a28a0a9a12211d1f7dd10b208105b1bad775efdc7072ce372c27bceafa014d; then
    tmp=$(mktemp -d)
    if openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 3650 -subj "/O=OpenPanel/CN=localhost" \
        -addext "basicConstraints=critical,CA:FALSE" -keyout "$tmp/cert.key" -out "$tmp/cert.crt" >/dev/null 2>&1 \
        && [ -s "$tmp/cert.crt" ] && [ "$(openssl x509 -in "$tmp/cert.crt" -pubkey -noout)" = "$(openssl pkey -in "$tmp/cert.key" -pubout)" ]; then
        cat "$tmp/cert.crt" > "$CERT_DIR/cert.crt" && cat "$tmp/cert.key" > "$CERT_DIR/cert.key" \
            && echo "The internal webserver certificate is now this server's own, webservers use it after their next reload or restart."
    else
        echo "Could not generate a new internal webserver certificate, the old one stays in $CERT_DIR."
    fi
    rm -rf "$tmp"
fi

# bind: the trusted list had 172.0.0.0/8, which is mostly public addresses, so strangers there could use the server as an open resolver
# 172.16.0.0/12 is the private part, the reload doesn't interrupt dns
BIND_CONF="${BIND_CONF:-/etc/bind/named.conf.options}"
if [ -f "$BIND_CONF" ] && grep -qE '^[[:space:]]*172\.0\.0\.0/8;' "$BIND_CONF"; then
    cp -p "$BIND_CONF" "$BIND_CONF.bak-2.0.36"
    tmp=$(mktemp)
    sed -E 's#^([[:space:]]*)172\.0\.0\.0/8;#\1172.16.0.0/12;#' "$BIND_CONF" > "$tmp"
    [ -s "$tmp" ] && cat "$tmp" > "$BIND_CONF"
    rm -f "$tmp"
    if [ "$(podman inspect openpanel_dns --format '{{.State.Running}}' 2>/dev/null)" != true ]; then
        echo "DNS: recursion is now limited to private networks in $BIND_CONF."
    elif podman exec openpanel_dns named-checkconf </dev/null >/dev/null 2>&1; then
        podman exec openpanel_dns rndc reload </dev/null >/dev/null 2>&1
        echo "DNS: recursion is now limited to private networks, 172.0.0.0/8 included public addresses (previous copy in $BIND_CONF.bak-2.0.36)."
    else
        cat "$BIND_CONF.bak-2.0.36" > "$BIND_CONF"
        echo "DNS: named did not accept the new $BIND_CONF, it is back as it was."
    fi
fi

# OpenPanel Rule Set for WordPress plugins: domains with the WordPress profile also load rules for single plugin CVEs the OWASP rules miss
# opencli checks the download and has Caddy validate it first, if anything fails the domains stay as they were
CRON_FILE="${CRON_FILE:-/etc/cron.d/openpanel}"
if [ -f "$CRON_FILE" ] && ! grep -q "opencli waf ruleset" "$CRON_FILE"; then
    # in place, the file keeps its mode (cron ignores a group or world writable one)
    [ -z "$(tail -c1 "$CRON_FILE")" ] || echo >> "$CRON_FILE"
    printf '%s\n' '20 3 * * * root /usr/local/bin/opencli waf ruleset update && echo "$(date) Checked for new rules in the OpenPanel Rule Set" >> /var/log/openpanel/admin/cron.log' >> "$CRON_FILE"
    echo "Added the opencli waf ruleset cron job to $CRON_FILE"
fi
if opencli waf ruleset status >/dev/null 2>&1; then
    opencli waf ruleset update </dev/null || echo "The OpenPanel Rule Set was not downloaded, the daily cron job tries again."
fi

# CVE-2026-145930 "Dirty Wrap": a flaw in the kernel's TLS (kTLS) module lets a local user overwrite the page cache of a file
# it can only read, e.g. /bin/su, and become root. On an OpenPanel server every account runs rootless containers, and a user
# namespace (unshare -Urn) inside one gives NET_ADMIN in that namespace, enough to make the host load the module - so a single
# hacked site is enough, no matter that the container has no capabilities. Block the module from loading until a fixed kernel is in.
# kTLS offload is rare (some nginx/HAProxy setups) and OpenPanel doesn't use it; servers that rely on it should update the kernel instead.
DW_CONF=/etc/modprobe.d/90-openpanel-cve-2026-145930.conf
dw_bonding_in_use() {
    # bonding depends on tls, so blocking tls would break a bonded interface on the next boot - leave such servers alone
    [ -n "$(ls -A /proc/net/bonding 2>/dev/null)" ] && return 0
    for n in /sys/class/net/*/bonding; do [ -d "$n" ] && return 0; done
    grep -rqsiE '^[[:space:]]*bonds:|bond[-_](slaves|master|mode|miimon|primary)|^[[:space:]]*type[[:space:]]*=[[:space:]]*bond\b|^[[:space:]]*Kind[[:space:]]*=[[:space:]]*bond\b|^[[:space:]]*Bond[[:space:]]*=' \
        /etc/netplan /etc/network/interfaces /etc/network/interfaces.d /etc/NetworkManager/system-connections /etc/systemd/network 2>/dev/null && return 0
    return 1
}
if [ ! -e "$DW_CONF" ]; then
    if dw_bonding_in_use; then
        echo "CVE-2026-145930 (Dirty Wrap): this server uses network bonding, which needs the kTLS module, so the module was left enabled. Update the kernel as soon as your OS ships the fix and reboot."
    else
        cat > "$DW_CONF" <<'EOF'
# OpenPanel: CVE-2026-145930 (Dirty Wrap) mitigation, stops the vulnerable kTLS module from loading.
# Remove this file and reboot once the server runs a kernel with the fix.
install tls /bin/false
EOF
        chmod 644 "$DW_CONF"
        if lsmod | grep -qw '^tls'; then
            if modprobe -r bonding tls 2>/dev/null && ! lsmod | grep -qw '^tls'; then
                echo "CVE-2026-145930 (Dirty Wrap): the kTLS module is now blocked from loading ($DW_CONF) and was unloaded. Update the kernel once your OS ships the fix, then remove that file."
            else
                echo "CVE-2026-145930 (Dirty Wrap): the kTLS module is now blocked from loading ($DW_CONF), but it is in use and could not be unloaded. Reboot to clear it; it stays blocked after that."
            fi
        else
            echo "CVE-2026-145930 (Dirty Wrap): the kTLS module is now blocked from loading ($DW_CONF), closing the local-root path from accounts. Update the kernel once your OS ships the fix, then remove that file and reboot."
        fi
    fi
fi
