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
