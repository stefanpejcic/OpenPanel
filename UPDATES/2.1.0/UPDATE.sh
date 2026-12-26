#!/bin/bash

# a domain and its www name added as two domains make the Caddyfile invalid, caddy then doesn't start again and refuses every reload
# first here, the steps below reload and replace caddy
if grep -aq www-pairs /usr/local/opencli/opencli 2>/dev/null; then
    timeout 300 /usr/local/opencli/opencli domains-add-bg www-pairs </dev/null || echo "Caddy still refuses its configuration, see why with: podman exec caddy caddy validate --config /etc/caddy/Caddyfile"
else
    echo "opencli is too old to check for domains added with and without www - run: opencli update --cli"
fi

# accounts could reach the DNS server of the system containers' networks, opencli blocks that with nft rules of its own
# and sentinel sets them again every 5 minutes and after a reboot, this only does it right away
if ! grep -aq openpanel_dns_guard /usr/local/opencli/opencli 2>/dev/null; then
    echo "opencli is too old to protect the DNS server of the system containers - run: opencli update --cli"
elif timeout 60 /usr/local/opencli/opencli sentinel --dns-guard </dev/null >/dev/null 2>&1 && nft list table inet openpanel_dns_guard >/dev/null 2>&1; then
    echo "Accounts can't reach the DNS server of the system containers anymore"
else
    echo "The DNS server of the system containers is not protected yet, sentinel tries again every 5 minutes: opencli sentinel --dns-guard"
fi

# phpMyAdmin login links work once and expire, written in place because the container mounts this one file
PMA_PHP="${PMA_PHP:-/etc/openpanel/mysql/phpmyadmin/pma.php}"
PMA_URL=https://raw.githubusercontent.com/stefanpejcic/openpanel-configuration/de5716dbbe2bcb98dcc4e69c79cc10176b741097/mysql/phpmyadmin/pma.php
if [ -f "$PMA_PHP" ] && ! grep -q pmaTokenFirstUse "$PMA_PHP"; then
    pma_new=$(mktemp)
    if curl -fsSL --max-time 30 --retry 3 -o "$pma_new" "$PMA_URL" && grep -q pmaTokenFirstUse "$pma_new" && tail -1 "$pma_new" | grep -q '^exit;'; then
        cat "$pma_new" > "$PMA_PHP" && echo "phpMyAdmin login links work once and expire"
    else
        echo "pma.php could not be downloaded, phpMyAdmin login links stay as they were: $PMA_URL"
    fi
    rm -f "$pma_new"
fi

# http://IP:8888 isn't encrypted, servers whose domain serves phpMyAdmin on 2053 don't need it open
if grep -aq pma-port /usr/local/opencli/opencli 2>/dev/null; then
    timeout 180 /usr/local/opencli/opencli domain-bg pma-port --no-wait </dev/null
fi

# the same for webmail on http://IP:8080, once its domain works
if grep -aq webmail-port /usr/local/opencli/opencli 2>/dev/null; then
    timeout 180 /usr/local/opencli/opencli domain-bg webmail-port --no-wait </dev/null
fi

# the running file agent may be from before /etc/bind/zones was there and then sees no zone, the new one notices that by itself
systemctl try-restart openpanel-fsagent-system.service 2>/dev/null

# addresses with suspended outgoing mail could still send over 465 and 587, from webmail and mail apps
SEND_LIST="${SEND_LIST:-/usr/local/mail/openmail/docker-data/dms/config/postfix-send-access.cf}"
if grep -qs REJECT "$SEND_LIST"; then
    if timeout 60 /usr/local/opencli/opencli email-setup-bg send-access </dev/null; then
        echo "Addresses with suspended outgoing mail can't send from webmail and mail apps anymore"
    else
        echo "Addresses with suspended outgoing mail may still send, start the mail server and run: opencli email-setup-bg send-access"
    fi
fi

# CrowdSec also lets the IPs from OpenAdmin's login whitelist through, this copies them now and makes systemd watch the list
if command -v cscli >/dev/null 2>&1; then
    timeout 120 /usr/local/opencli/opencli crowdsec refresh </dev/null >/dev/null 2>&1 || echo "The login whitelist could not be copied into CrowdSec, run: opencli crowdsec refresh"
fi

# Coraza 3.9 answers 400 to a request with more than 100 files, older versions had no limit; written in place, caddy mounts this one file
RULES="${RULES:-/etc/openpanel/caddy/coraza_rules.conf}"
if [ -s "$RULES" ] && ! grep -q '^[[:space:]]*SecUploadFileLimit' "$RULES"; then
    printf '\n# more files in one request than this get a 400, the default of 100 is too low for app uploads\nSecUploadFileLimit 1000\n' >> "$RULES"
fi

# opencli before 2.0.32 turned off the Java request rules when the WAF was enabled, the only ones that catch Log4Shell in a header
# before the rules update below, that keeps turned off rulesets off and reloads caddy
CRS_DIR="${CRS_DIR:-/etc/openpanel/caddy/coreruleset}"
JAVA_RULES="$CRS_DIR/rules/REQUEST-944-APPLICATION-ATTACK-JAVA.conf"
if [ -f "$JAVA_RULES.disabled" ]; then
    if [ -f "$JAVA_RULES" ]; then rm -f "$JAVA_RULES.disabled"; else mv "$JAVA_RULES.disabled" "$JAVA_RULES"; fi
    git -C "$CRS_DIR" update-index --no-assume-unchanged rules/REQUEST-944-APPLICATION-ATTACK-JAVA.conf 2>/dev/null
    echo "WAF rules against Log4Shell (REQUEST-944-APPLICATION-ATTACK-JAVA) turned on"
fi

# OWASP CRS 4.32.0 closes ways around the rules, servers otherwise get it on the 1st of the month; it reloads caddy, sites stay up
if [ -d /etc/openpanel/caddy/coreruleset/.git ] && grep -qE '^enabled_modules=.*[",= ]waf[", ]' /etc/openpanel/openpanel/conf/openpanel.config; then
    if timeout 300 /usr/local/opencli/opencli waf update </dev/null >/tmp/waf-update-2.1.0.log 2>&1; then
        echo "WAF rules (OWASP CRS) updated"
        rm -f /tmp/waf-update-2.1.0.log
    else
        echo "WAF rules (OWASP CRS) could not be updated now, run: opencli waf update (details: /tmp/waf-update-2.1.0.log)"
    fi
fi

# OPcache of 256 MB for new accounts, 128 MB was full with 6 WordPress sites on one PHP version. Only the templates that still have
# the old default, php.ini files of existing accounts stay as they are
PHP_INI_DIR="${PHP_INI_DIR:-/etc/openpanel/php/ini}"
opcache_changed=""
for f in "$PHP_INI_DIR"/*.ini; do
    grep -qsE '^[[:space:]]*opcache\.memory_consumption[[:space:]]*=[[:space:]]*128[[:space:]]*$' "$f" || continue
    sed -i -E 's/^([[:space:]]*opcache\.memory_consumption[[:space:]]*=[[:space:]]*)128[[:space:]]*$/\1256/' "$f" && opcache_changed="$opcache_changed $(basename "$f" .ini)"
done
[ -z "$opcache_changed" ] || echo "OPcache for new accounts raised from 128 to 256 MB, PHP:$opcache_changed"

# lets users change the OPcache size on the PHP options page, a list the admin changed stays as it is
PHP_OPTIONS="${PHP_OPTIONS:-/etc/openpanel/php/options.txt}"
if [ "$(md5sum < "$PHP_OPTIONS" 2>/dev/null)" = "ce4a6208c9edbce97e04cfe6112d51a0  -" ]; then
    sed -i 's/^open_basedir$/opcache.memory_consumption\nopen_basedir/' "$PHP_OPTIONS" && echo "opcache.memory_consumption added to the PHP options users can change"
fi

# connections waiting on a caddy that stops go to the one that replaces it instead of being reset, new servers have it from the installer
SYSCTL_CONF="${SYSCTL_CONF:-/etc/sysctl.d/90-openpanel.conf}"
if [ -e /proc/sys/net/ipv4/tcp_migrate_req ] && ! grep -qs '^[[:space:]]*net.ipv4.tcp_migrate_req' "$SYSCTL_CONF"; then
    printf '\n# connections waiting on a web server process that stops go to the one that replaces it instead of being reset, used by Caddy updates and reloads\nnet.ipv4.tcp_migrate_req = 1\n' >> "$SYSCTL_CONF"
    sysctl -qw net.ipv4.tcp_migrate_req=1 2>/dev/null || echo "Could not set net.ipv4.tcp_migrate_req, run: sysctl --system"
fi

# accounts' ports start at 32768, where Linux also picks ports for outgoing connections, a container whose port was taken didn't start after a reboot
# applies right away without a restart, a list the admin already has is not changed, new servers have it from the installer
RESERVED_PORTS=32768-36863
reserved_now=$(sysctl -n net.ipv4.ip_local_reserved_ports 2>/dev/null)
if [ -z "$reserved_now" ] && ! grep -qs '^[[:space:]]*net.ipv4.ip_local_reserved_ports' "$SYSCTL_CONF"; then
    printf "\n# accounts' ports (HTTP_PORT, MYSQL_PORT... in their .env) start at 32768, without this an outgoing connection can take one of them and the container doesn't start\nnet.ipv4.ip_local_reserved_ports = %s\n" "$RESERVED_PORTS" >> "$SYSCTL_CONF"
    if sysctl -qw net.ipv4.ip_local_reserved_ports="$RESERVED_PORTS" 2>/dev/null; then
        echo "Ports of accounts are reserved, outgoing connections can't take them anymore"
    else
        echo "Could not reserve the ports of accounts, run: sysctl --system"
    fi
elif [ -n "$reserved_now" ] && [[ ",$reserved_now," != *",$RESERVED_PORTS,"* ]]; then
    echo "net.ipv4.ip_local_reserved_ports is already set to $reserved_now, add $RESERVED_PORTS to it so outgoing connections can't take the ports of accounts"
fi

# Meta's search crawler for Meta AI was not on the list of AI crawlers, and the rate limit counted every variant of a crawler's User-Agent separately
# only lines that are still the default change, the policies of domains and the limit the admin set stay; caddy goes back to the old file if it refuses the new one
BC_CONF="${BC_CONF:-/etc/openpanel/caddy/botcontrol.conf}"
if [ -f "$BC_CONF" ]; then
    bc_old=$(mktemp)
    bc_new=$(mktemp)
    cat "$BC_CONF" > "$bc_old"
    sed -E '/header_regexp ai_ua User-Agent/{/Meta-WebIndexer/I!s/Meta-ExternalFetcher\|/&Meta-WebIndexer|/}' "$BC_CONF" > "$bc_new"
    if grep -q 'header_regexp ai_ua User-Agent (?i)(' "$bc_new"; then
        sed -i -e 's/key {http\.request\.header\.User-Agent}/key {re.ai_ua.1}/' -e "s/^# keyed on the User-Agent, not the IP: .*/# keyed on the crawler's name from the User-Agent, not the IP: crawlers spread over hundreds of addresses, and one crawler sends many different User-Agents/" "$bc_new"
    fi
    if ! cmp -s "$bc_old" "$bc_new"; then
        cat "$bc_new" > "$BC_CONF"
        if [ "$(podman inspect --format '{{.State.Running}}' caddy 2>/dev/null)" != true ]; then
            echo "Meta-WebIndexer added to AI & Bot Control, Caddy uses it when it starts"
        elif timeout 120 podman exec caddy caddy reload --config /etc/caddy/Caddyfile </dev/null >/dev/null 2>&1; then
            echo "Meta-WebIndexer added to AI & Bot Control, the rate limit now counts each crawler once"
        else
            cat "$bc_old" > "$BC_CONF"
            echo "Caddy refused the new list of AI crawlers, $BC_CONF stays as it was"
        fi
    fi
    rm -f "$bc_old" "$bc_new"
fi

# the disk usage report ran every 5 minutes together with sentinel, twice an hour is enough; a schedule the admin changed stays
# written in place, the file keeps its owner and mode
CRON_FILE="${CRON_FILE:-/etc/cron.d/openpanel}"
if grep -qs '^\*/5 \* \* \* \* root /usr/local/bin/opencli user-quota' "$CRON_FILE"; then
    cron_new=$(mktemp)
    sed 's#^\*/5 \* \* \* \* root /usr/local/bin/opencli user-quota#7,37 * * * * root /usr/local/bin/opencli user-quota#' "$CRON_FILE" > "$cron_new" && grep -q '^7,37 .*user-quota' "$cron_new" \
        && cat "$cron_new" > "$CRON_FILE" && echo "Disk usage of accounts is now checked every 30 minutes instead of 5"
    rm -f "$cron_new"
fi

# MariaDB took twice the RAM in every account with transparent huge pages on "always", servers on never or madvise stay as they are
# the databases aren't restarted for it, each one gives the memory back the next time it restarts
THP="${THP:-/sys/kernel/mm/transparent_hugepage/enabled}"
THP_CONF="${THP_CONF:-/etc/tmpfiles.d/openpanel-thp.conf}"
if [ -w "$THP" ] && [ ! -e "$THP_CONF" ] && grep -qF '[always]' "$THP"; then
    cat > "$THP_CONF" <<'CONF'
# with "always" the kernel gives databases 2 MB at a time however little they need, MariaDB took twice the RAM in every account
# "madvise" leaves that to programs that ask for it, set it back to always here if one large database matters more than RAM
w /sys/kernel/mm/transparent_hugepage/enabled - - - - madvise
CONF
    systemd-tmpfiles --create "$THP_CONF"
    if grep -qF '[madvise]' "$THP"; then
        echo "Transparent huge pages set to madvise, databases use less RAM after their next restart"
    else
        echo "Could not set transparent huge pages to madvise, run: systemd-tmpfiles --create $THP_CONF"
    fi
fi

# sockets folders were 777, so another local user could swap an account's database socket for its own
# opened with O_NOFOLLOW and changed through the fd, a link in place of the folder can't make root chmod something else
python3 - <<'PYEOF'
import glob, os, stat
fixed = 0
for path in glob.glob(os.environ.get('HOMES', '/home') + '/*/sockets'):
    try:
        fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_DIRECTORY)
    except OSError:
        continue
    try:
        mode = stat.S_IMODE(os.fstat(fd).st_mode)
        if mode & 0o022:
            os.fchmod(fd, mode & ~0o022)
            fixed += 1
    finally:
        os.close(fd)
if fixed:
    print(f"Sockets folders of {fixed} accounts can only be changed by the account itself")
PYEOF

# before 2.0.40 the panel ran as root and these files in accounts' homes became root's, now it writes them as the account and can't:
# apps don't install (docker-compose.yml) and the language, theme, capitalized domains and lists of backups aren't saved
# only these names, backup.env stays root's and the git folder the panel's; through the fd, a link in place of a file or folder is skipped
python3 - <<'PYEOF'
import glob, os, stat
names = ('docker-compose.yml', '.env', 'crons.ini', 'locale', 'theme', 'capitalized_domains.json', 'skip.tour', 'onboarding.completed', 'available_backups.json')
# lists of files in backups, copies of databases a failed restore couldn't put back, installed php extensions
folders = ('backup_files', 'db-restore-copies', 'php.extensions')

def give(parent, name, uid, gid, folder):
    """Gives a file or folder of root's to the account, True when it did."""
    try:
        fd = os.open(name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=parent)
    except OSError:
        return False
    try:
        st = os.fstat(fd)
        if st.st_uid != 0:
            return False
        if stat.S_ISDIR(st.st_mode) and folder:
            # what's in it first, only root can change the folder until then
            for child in os.listdir(fd):
                give(fd, child, uid, gid, True)
        elif not stat.S_ISREG(st.st_mode) or st.st_nlink != 1:
            return False
        os.fchown(fd, uid, gid)
        return True
    finally:
        os.close(fd)

fixed = 0
for compose in glob.glob(os.environ.get('HOMES', '/home') + '/*/docker-compose.yml'):
    try:
        home = os.open(os.path.dirname(compose), os.O_RDONLY | os.O_NOFOLLOW | os.O_DIRECTORY)
    except OSError:
        continue
    try:
        owner = os.fstat(home)
        if owner.st_uid == 0:
            continue
        # .env keeps its group, phpMyAdmin reads it as group 33
        given = [give(home, n, owner.st_uid, -1 if n == '.env' else owner.st_gid, False) for n in names]
        given += [give(home, n, owner.st_uid, owner.st_gid, True) for n in folders]
        fixed += any(given)
    finally:
        os.close(home)
if fixed:
    print(f"OpenPanel can change the files of {fixed} accounts again that older versions made as root")
PYEOF

# caddy's admin API listened on 127.0.0.1:2019 and every local user could change the configuration, now it's a socket only root can open
# caddy is recreated with it in the next step
COMPOSE="${COMPOSE:-/root/docker-compose.yml}"
if [ -f "$COMPOSE" ] && ! grep -q 'CADDY_ADMIN=' "$COMPOSE"; then
    python3 - "$COMPOSE" <<'PYEOF'
import re, sys
path = sys.argv[1]
text = open(path).read()
block = re.search(r'(?m)^  caddy:[ \t]*\n(?:(?:    .*|[ \t]*|[ \t]*#.*)\n)*', text)
name = '    container_name: caddy\n'
note = '      # admin API on a socket only root can open, on the default 127.0.0.1:2019 every local user could change the configuration\n'
if not block or name not in block.group(0) or re.search(r'(?m)^    environment:', block.group(0)):
    print("Add CADDY_ADMIN=unix//run/caddy-admin.sock to the environment of caddy in " + path + " and run: opencli update --caddy")
else:
    new = block.group(0).replace(name, name + '    environment:\n' + note + '      - CADDY_ADMIN=unix//run/caddy-admin.sock\n', 1)
    # in place, keeps the owner and mode
    with open(path, 'w') as f:
        f.write(text[:block.start()] + new + text[block.end():])
    print("Caddy's admin API moves to a socket only root can open")
PYEOF
fi

# podman starts only containers with restart: always by itself after a reboot, caddy waited for sentinel and the websites were down longer
# caddy gets it when it's recreated in the next step
# the service that does it is off by default on some systems, Ubuntu 26.04 for example
systemctl enable podman-restart.service >/dev/null 2>&1 || echo "Could not enable podman-restart.service, Caddy starts with opencli sentinel after a reboot"

# every csf restart ran podman network reload --all, on podman 6.1 that takes the network away from running containers and the panel can't reach
# its database. netavark's rules are in its own nftables table, csf doesn't touch it, so the reload is only needed when they are in iptables
for csfpost in ${CSFPOST_FILES:-/usr/local/csf/bin/csfpost.sh /etc/openpanel/csf/csfpost.sh}; do
    if grep -qs '^podman network reload --all$' "$csfpost"; then
        sed -i 's/^podman network reload --all$/# only when they are there, with nftables they have their own table and the reload can leave containers without a network\nnft list table inet netavark >\/dev\/null 2>\&1 || podman network reload --all/' "$csfpost" \
            && echo "Restarting the firewall doesn't touch the network of running containers anymore ($csfpost)"
    fi
done

# where csfpost.sh still runs podman network reload --all, containers that start at the same moment on boot can be left without a network
# After= does nothing when csf isn't installed
RESTART_DIR="${RESTART_DIR:-/etc/systemd/system/podman-restart.service.d}"
if ! grep -qs '^After=csf.service$' "$RESTART_DIR/openpanel.conf"; then
    mkdir -p "$RESTART_DIR" && printf '[Unit]\nAfter=csf.service\n' > "$RESTART_DIR/openpanel.conf" && systemctl daemon-reload \
        && echo "Containers start after the firewall on boot"
fi

if [ -f "$COMPOSE" ]; then
    python3 - "$COMPOSE" <<'PYEOF'
import re, sys
path = sys.argv[1]
text = open(path).read()
block = re.search(r'(?m)^  caddy:[ \t]*\n(?:(?:    .*|[ \t]*|[ \t]*#.*)\n)*', text)
if block:
    new = re.sub(r'(?m)^    restart:[ \t]*["\']?unless-stopped["\']?[ \t]*$', '    restart: always', block.group(0))
    if new != block.group(0):
        # in place, keeps the owner and mode
        with open(path, 'w') as f:
            f.write(text[:block.start()] + new + text[block.end():])
        print("Caddy starts right away after a reboot")
PYEOF
fi

# networkd's wait for the network can only time out after 2 minutes when it has no card to manage, podman-restart.service and caddy waited for it
# only where ifupdown brings the network up, network-online.target still waits for that
WAIT_DIR="${WAIT_DIR:-/etc/systemd/system/systemd-networkd-wait-online.service.d}"
if systemctl is-enabled --quiet systemd-networkd-wait-online.service 2>/dev/null && systemctl is-enabled --quiet networking.service 2>/dev/null \
    && systemctl is-active --quiet networking.service && ! compgen -G '/etc/systemd/network/*.network' >/dev/null && ! compgen -G '/run/systemd/network/*.network' >/dev/null \
    && links=$(networkctl list --no-pager --no-legend 2>/dev/null) && [ -n "$links" ] && ! awk '$NF != "unmanaged"' <<< "$links" | grep -q .; then
    mkdir -p "$WAIT_DIR"
    cat > "$WAIT_DIR/openpanel.conf" <<'CONF'
[Service]
# checked on every boot, with a network configuration for networkd it waits like before
ExecCondition=/bin/sh -c 'for f in /etc/systemd/network/*.network /run/systemd/network/*.network; do [ -e "$$f" ] && exit 0; done; exit 1'
CONF
    systemctl daemon-reload
    echo "The server doesn't wait 2 minutes for systemd-networkd on boot anymore, ifupdown brings the network up here"
fi

# .jsonl in the File Manager's editable extensions, an empty or missing list is left alone (missing means the panel's own default, which has it)
op_config="${op_config:-/etc/openpanel/openpanel/conf/openpanel.config}"
if grep -qE '^filemanager_edit_extensions="?[^"[:space:]]' "$op_config" 2>/dev/null; then
    current=$(grep -m1 '^filemanager_edit_extensions=' "$op_config" | cut -d= -f2- | tr -d '"\r')
    if [[ " $current " != *" .jsonl "* ]]; then
        tmp=$(mktemp)
        if sed -E "s/^(filemanager_edit_extensions=\"?[^\"]*[^\"[:space:]])([\"[:space:]]*)$/\1 .jsonl\2/" "$op_config" > "$tmp" && [ -s "$tmp" ] && ! cmp -s "$tmp" "$op_config"; then
            cat "$tmp" > "$op_config"
            echo "Added .jsonl to filemanager_edit_extensions in $op_config"
        else
            echo "Could not add .jsonl to filemanager_edit_extensions in $op_config, add it in OpenAdmin > Settings > OpenPanel."
        fi
        rm -f "$tmp"
    fi
fi

# services outside the server, each can be changed or turned off in Settings > OpenPanel > Privacy; PageSpeed keeps checking all websites here
# usage stats are on by default, OpenAdmin says it on the dashboard and nothing is sent before next week
if [ -f "$op_config" ]; then
    for setting in "usage_stats_share=on" "usage_stats=on" "cloudflare_ranges=yes" "suffix_list=yes" "image_versions=yes" "vulnerability_check=yes" "pagespeed_check=yes" "eol_url=https://api.openpanel.com/eol/" \
        "country_url=https://ip.openpanel.com/countrycode/" "public_ip_url=https://ip.openpanel.com"; do
        grep -q "^${setting%%=*}=" "$op_config" && continue
        if grep -q '^temporary_links=' "$op_config"; then
            sed -i "/^temporary_links=/a $setting" "$op_config"
        elif grep -q '^\[PANEL\]' "$op_config"; then
            sed -i "/^\[PANEL\]/a $setting" "$op_config"
        else
            printf '\n[PANEL]\n%s\n' "$setting" >> "$op_config"
        fi
        echo "Added $setting to $op_config"
    done
fi

# the panel saves usage counts and lists of app versions here, it doesn't run as root
if id openpanel >/dev/null 2>&1; then
    for d in /etc/openpanel/openpanel/usage /etc/openpanel/openpanel/versions; do
        mkdir -p "$d" && chown -R openpanel:openpanel "$d"
    done
fi

# in place, the file keeps its mode, cron ignores one that a group or everyone can write to
if [ -f "$CRON_FILE" ] && ! grep -q "opencli usage-report" "$CRON_FILE"; then
    [ -z "$(tail -c1 "$CRON_FILE")" ] || echo >> "$CRON_FILE"
    echo '10 5 * * * root /usr/local/bin/opencli usage-report --wait >> /var/log/openpanel/admin/cron.log 2>&1' >> "$CRON_FILE"
    echo "Added the opencli usage-report cron job to $CRON_FILE"
fi

# the old description was too long for the Modules page
FEATURES_JSON="/etc/openpanel/openadmin/config/features.json"
[ -f "$FEATURES_JSON" ] && sed -i 's/If enabled, users get an AI chat assistant that answers questions using the OpenPanel documentation and, if allowed, looks things up or makes changes in their account\./If enabled, users can ask an AI assistant about OpenPanel and their account./' "$FEATURES_JSON"

# turns off caddy's own log rotation, before caddy is replaced below since a running one keeps its log settings
timeout 300 /usr/local/opencli/opencli server-logrotate </dev/null || echo "Log rotation is not configured, try again with: opencli server-logrotate"

# caddy-coraza with Coraza 3.9.0: a second caddy serves the websites while this one is replaced, and the old image comes back when the new one doesn't work
if [[ "$(podman inspect --format '{{.ImageName}}' caddy 2>/dev/null)" == *openpanel/caddy-coraza* ]]; then
    timeout 900 /usr/local/opencli/opencli update --caddy </dev/null || echo "Caddy still runs the old image, try again with: opencli update --caddy"
fi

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
