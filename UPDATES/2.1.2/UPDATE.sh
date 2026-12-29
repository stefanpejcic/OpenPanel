#!/bin/bash

# the broker checks the commands of OpenPanel with the opencli it was started with, .onion as a new domain is refused until it's restarted
# commands that are running are not stopped (KillMode=process)
if systemctl is-active --quiet openpanel-broker.service; then
    if systemctl restart openpanel-broker.service; then
        echo "OpenPanel broker uses the new opencli"
    else
        echo "OpenPanel broker could not be restarted, run: systemctl restart openpanel-broker"
    fi
fi

# the old Tor image kept running when Tor stopped and lost the website when the webserver got a new address
# servers without it pull the new one with the first .onion domain
SHARED_IMAGES="${SHARED_IMAGES:-/var/lib/containers/shared-storage/overlay-images/images.json}"
if grep -qs 'openpanel/torwebsite:latest' "$SHARED_IMAGES"; then
    timeout 900 opencli docker-update openpanel/torwebsite -y </dev/null || echo "The Tor image was not updated, run: opencli docker-update openpanel/torwebsite -y"
fi

# the panel keeps downloaded app versions here, it can't make the folders itself since it doesn't run as root
if id -u openpanel >/dev/null 2>&1; then
    for app in joomla matomo mediawiki moodle nextcloud ojs opencart prestashop wordpress; do
        mkdir -p "/etc/openpanel/$app/archives" && chown -R openpanel:openpanel "/etc/openpanel/$app/archives"
    done
fi

# Rspamd's web interface is in OpenAdmin > Emails > Rspamd now, so its port listens on localhost only and is closed in csf.
# Moving mail to Junk teaches Rspamd per OpenPanel user, that needs two new files in the mail server and a new accounts.sh.
MAIL_DIR="${MAIL_DIR:-/usr/local/mail/openmail}"
MAIL_COMPOSE="$MAIL_DIR/compose.yml"
OPENMAIL_RAW="${OPENMAIL_RAW:-https://raw.githubusercontent.com/stefanpejcic/openmail/main}"
CSF_CONF="${CSF_CONF:-/etc/csf/csf.conf}"

if [ -f "$CSF_CONF" ] && grep -qE '^TCP6?_IN = "([^"]*,)?[[:space:]]*11334[[:space:]]*(,[^"]*)?"' "$CSF_CONF"; then
    cp -p "$CSF_CONF" "$CSF_CONF.bak-2.1.2"
    sed -i -E '/^TCP6?_IN = "/{:a; s/([",])[[:space:]]*11334[[:space:]]*,/\1/; ta; s/,[[:space:]]*11334[[:space:]]*"/"/; s/"11334"/""/}' "$CSF_CONF"
    if ! command -v csf >/dev/null 2>&1 || timeout 180 csf -r >/dev/null 2>&1; then
        echo "Port 11334 is closed in the firewall, open Rspamd from OpenAdmin > Emails > Rspamd"
    else
        echo "Port 11334 is taken out of $CSF_CONF, but csf could not be restarted, run: csf -r"
    fi
fi

rspamd_mail_server() {
    [ -f "$MAIL_COMPOSE" ] || return 0
    local tmp f changed=0
    tmp=$(mktemp -d) || return 0
    sed -E 's/^([[:space:]]*-[[:space:]]*)"?(0\.0\.0\.0:)?11334:11334"?.*/\1"127.0.0.1:11334:11334" # Rspamd web interface, open it from OpenAdmin > Emails > Rspamd/' "$MAIL_COMPOSE" > "$tmp/compose.yml"
    for f in accounts.sh rspamc rspamd-bayes.conf; do
        if ! curl -fsSL -m 30 "$OPENMAIL_RAW/openpanel/$f" -o "$tmp/$f" || [ ! -s "$tmp/$f" ]; then
            echo "Could not download $f of the mail server, Rspamd learns for the whole server until this update is run again"
            rm -f "$tmp/$f"
        fi
    done
    if [ -f "$tmp/accounts.sh" ] && [ -f "$tmp/rspamc" ] && [ -f "$tmp/rspamd-bayes.conf" ] && bash -n "$tmp/accounts.sh" && grep -q '/openpanel/utils.sh:' "$MAIL_COMPOSE"; then
        for f in accounts.sh rspamc rspamd-bayes.conf; do
            cmp -s "$tmp/$f" "$MAIL_DIR/openpanel/$f" && continue
            [ ! -f "$MAIL_DIR/openpanel/$f" ] || cp -p "$MAIL_DIR/openpanel/$f" "$MAIL_DIR/openpanel/$f.bak-2.1.2"
            cp "$tmp/$f" "$MAIL_DIR/openpanel/$f" && changed=1
        done
        chmod 644 "$MAIL_DIR/openpanel/accounts.sh" "$MAIL_DIR/openpanel/rspamd-bayes.conf"
        chmod 755 "$MAIL_DIR/openpanel/rspamc"
        if ! grep -q '/openpanel/rspamc:' "$tmp/compose.yml"; then
            sed -i -E 's#^([[:space:]]*- )\./openpanel/utils\.sh:.*#&\n\1./openpanel/rspamc:/usr/local/bin/rspamc:ro\n\1./openpanel/rspamd-bayes.conf:/etc/rspamd/local.d/classifier-bayes.conf:ro#' "$tmp/compose.yml"
        fi
    fi
    if ! cmp -s "$tmp/compose.yml" "$MAIL_COMPOSE"; then
        cp -p "$MAIL_COMPOSE" "$MAIL_COMPOSE.bak-2.1.2"
        cat "$tmp/compose.yml" > "$MAIL_COMPOSE" && changed=1
    fi
    rm -rf "$tmp"
    # OpenAdmin logs in to Rspamd with this password, without it a server of a cluster would show an error on its master until
    # someone opens the Rspamd page on it. One that is there already stays.
    local conf="$MAIL_DIR/docker-data/dms/config/rspamd/override.d/worker-controller.inc" pass
    if [ -d "$MAIL_DIR/docker-data/dms/config" ] && ! grep -qsE '^[[:space:]]*(enable_)?password[[:space:]]*=' "$conf"; then
        pass=$(od -An -N24 -tx1 /dev/urandom | tr -d ' \n')
        if [ ${#pass} -eq 48 ] && mkdir -p "${conf%/*}" && (umask 077; printf '\n# OpenAdmin logs in to the Rspamd web interface with it\npassword = "%s";\n' "$pass" >> "$conf"); then
            changed=1
        fi
    fi
    # 6 points for a sender without reverse DNS rejected normal mail from small servers, a value the admin picked stays
    if grep -qE '^RSPAMD_HFILTER_HOSTNAME_UNKNOWN_SCORE=6[[:space:]]*$' "$MAIL_DIR/mailserver.env" 2>/dev/null; then
        sed -i -E 's/^(RSPAMD_HFILTER_HOSTNAME_UNKNOWN_SCORE=)6[[:space:]]*$/\13/' "$MAIL_DIR/mailserver.env" && changed=1
    fi
    [ "$changed" = 1 ] || return 0
    if [ "$(podman inspect -f '{{.State.Status}}' openadmin_mailserver 2>/dev/null)" != "running" ]; then
        echo "The mail server is not running, Rspamd's changes apply when it starts"
        return 0
    fi
    # the webmail depends on the mail server, with it running podman keeps the old container
    local webmail=() w
    for w in roundcube golub; do
        ! podman ps --format '{{.Names}}' | grep -qx "openadmin_$w" || webmail+=("$w")
    done
    (cd "$MAIL_DIR" && timeout 180 podman-compose down "${webmail[@]}" mailserver && timeout 300 podman-compose up -d mailserver "${webmail[@]}") </dev/null >/dev/null 2>&1
    if [ "$(podman inspect -f '{{.State.Status}}' openadmin_mailserver 2>/dev/null)" = "running" ]; then
        echo "The mail server restarted, Rspamd's web interface is in OpenAdmin > Emails > Rspamd"
    else
        echo "The mail server is not running after the update, start it with: cd $MAIL_DIR && podman-compose up -d"
    fi
}
rspamd_mail_server

# Apache had room for one process only: a reload (new domain, PHP version, app) waited for the slowest request that was running
# and all websites of the account hung until it finished. A value the user changed stays, a link in place of the file is skipped.
# Apache reads ServerLimit only when it starts, a reload keeps the old one, so it applies with the next restart of the container
python3 - <<'PYEOF'
import glob, os, re, stat
# new accounts get a copy of the template
template = os.environ.get('APACHE_TEMPLATE', '/etc/openpanel/apache/httpd.conf')
fixed = 0
for path in [template] + glob.glob(os.environ.get('HOMES', '/home') + '/*/httpd.conf'):
    try:
        home = os.open(os.path.dirname(path), os.O_RDONLY | os.O_NOFOLLOW | os.O_DIRECTORY)
    except OSError:
        continue
    try:
        # the same file is written, a new one would not be seen in the running container
        fd = os.open('httpd.conf', os.O_RDWR | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=home)
    except OSError:
        continue
    finally:
        os.close(home)
    with os.fdopen(fd, 'rb+') as f:
        st = os.fstat(f.fileno())
        if not stat.S_ISREG(st.st_mode) or st.st_nlink != 1 or st.st_size > 1 << 20:
            continue
        old = f.read()
        block = re.search(rb'(?s)<IfModule mpm_event_module>.*?</IfModule>', old)
        if not block:
            continue
        new, n = re.subn(rb'(?m)^([ \t]*ServerLimit[ \t]+)1[ \t]*$', rb'\g<1>16', block.group(0))
        if n != 1:
            continue
        f.seek(0)
        f.write(old[:block.start()] + new + old[block.end():])
        f.truncate()
        fixed += path != template
if fixed:
    print(f"Apache of {fixed} accounts no longer hangs when it's reloaded during a slow request, this applies after its next restart")
PYEOF

# AI crawlers that were not on the list of AI & Bot Control, they passed also on domains set to Block
# the ones already on it, the policies of domains and the limit the admin set stay; caddy goes back to the old file if it refuses the new one
BC_CONF="${BC_CONF:-/etc/openpanel/caddy/botcontrol.conf}"
if grep -qsE 'header_regexp ai_ua User-Agent \(\?i\)\(.*\)[[:space:]]*$' "$BC_CONF"; then
    bc_old=$(mktemp)
    bc_new=$(mktemp)
    cat "$BC_CONF" > "$bc_old"
    cat "$BC_CONF" > "$bc_new"
    for bot in Claude-User Claude-SearchBot OAI-AdsBot ExaSearchBot ExaBot ExaUser MistralAI-User MistralAI-Index MistralAI-Training DeepSeekBot KimiBot Kimi-User Kimi-SearchBot MoonshotBot QwenBot TongyiBot Hunyuan ERNIEBot YiyanBot TikTokSpider DoubaoBot PanguBot GrokBot xAI-Grok Amzn-SearchBot Amzn-User bedrockbot Google-CloudVertexBot Google-NotebookLM Gemini-Deep-Research AI2Bot cohere-training-data-crawler FirecrawlAgent TavilyBot PhindBot ImagesiftBot img2dataset; do
        grep 'header_regexp ai_ua User-Agent' "$bc_new" | grep -qiE "[(|]$bot[|)]" \
            || sed -i -E "/header_regexp ai_ua User-Agent \(\?i\)\(/s/\)[[:space:]]*\$/|$bot)/" "$bc_new"
    done
    if ! cmp -s "$bc_old" "$bc_new"; then
        cat "$bc_new" > "$BC_CONF"
        if [ "$(podman inspect --format '{{.State.Running}}' caddy 2>/dev/null)" != true ]; then
            echo "New AI crawlers added to AI & Bot Control, Caddy uses them when it starts"
        elif timeout 120 podman exec caddy caddy reload --config /etc/caddy/Caddyfile </dev/null >/dev/null 2>&1; then
            echo "New AI crawlers added to AI & Bot Control"
        else
            cat "$bc_old" > "$BC_CONF"
            echo "Caddy refused the new list of AI crawlers, $BC_CONF stays as it was"
        fi
    fi
    rm -f "$bc_old" "$bc_new"
fi
