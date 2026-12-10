#!/bin/bash

# no-new-privileges: podman ignores the no_new_privileges key user-add wrote to containers.conf, so every container ran without it (setuid binaries inside could raise privileges)
# it's set per service now, in the templates for new accounts and in each account's compose, running containers get it the next time they're recreated
# the files are in the account's home, so each one is opened once with O_NOFOLLOW and read, backed up and rewritten through that fd, like the varnish fix in 2.0.32
# nnp_fix <compose|tpl> <file> prints "added", "present", "none" or "skip"
nnp_fix() {
    python3 - "$1" "$2" <<'PY' 2>/dev/null || echo skip
import os, re, stat, sys, yaml
kind, path = sys.argv[1], sys.argv[2]
def done(s):
    print(s); sys.exit()
try:
    fd = os.open(path, os.O_RDWR | os.O_NOFOLLOW | os.O_NONBLOCK)
except FileNotFoundError:
    done("none")
except OSError:
    done("skip")
f = os.fdopen(fd, "r+b")
st = os.fstat(fd)
if not stat.S_ISREG(st.st_mode) or st.st_nlink != 1:
    done("skip")
data = f.read()
text = data.decode()
# the app templates (nodejs.yml and the like) hold one service without the services: key
def services(t):
    d = yaml.safe_load("services:\n" + t if kind == "tpl" else t) or {}
    return {k: v for k, v in (d.get("services") or {}).items() if isinstance(v, dict)}
def has_nnp(v):
    opts = v.get("security_opt") or []
    return isinstance(opts, list) and any(str(o).replace("=", ":").split(":")[0].strip() == "no-new-privileges" for o in opts)
try:
    svcs = services(text)
except Exception:
    done("skip")
todo = [k for k, v in svcs.items() if not has_nnp(v)]
if not svcs:
    done("none")
if not todo:
    done("present")
lines = text.split("\n")
ind = lambda l: len(l) - len(l.lstrip())
real = lambda l: l.strip() and not l.lstrip().startswith("#")
# service headers sit at the first indent under services:, or at the top of an app template
if kind == "tpl":
    top, end = -1, len(lines)
else:
    top = next((i for i, l in enumerate(lines) if re.match(r"^services:\s*(#.*)?$", l)), None)
    if top is None:
        done("skip")
    end = next((i for i in range(top + 1, len(lines)) if real(lines[i]) and ind(lines[i]) == 0), len(lines))
body = [i for i in range(top + 1, end) if real(lines[i])]
if not body:
    done("skip")
sind = ind(lines[body[0]])
heads = {}
for i in body:
    m = re.match(r"^\s*['\"]?([^'\"\s:]+)['\"]?:\s*(#.*)?$", lines[i])
    if ind(lines[i]) == sind and m:
        heads[m.group(1)] = i
inserts = []
for name in todo:
    h = heads.get(name)
    if h is None:
        done("skip")
    stop = next((i for i in body if i > h and ind(lines[i]) <= sind), end)
    kids = [i for i in body if h < i < stop]
    if not kids:
        done("skip")
    cind = ind(lines[kids[0]])
    so = [i for i in kids if ind(lines[i]) == cind and re.match(r"^\s*security_opt:\s*(#.*)?$", lines[i])]
    if "security_opt" in svcs[name] and not so:
        # a flow list like security_opt: [label=disable] is left to the admin
        done("skip")
    if so:
        items = [i for i in kids if i > so[0] and ind(lines[i]) > cind and lines[i].lstrip().startswith("- ")]
        iind = ind(lines[items[0]]) if items else cind + 2
        inserts.append((so[0] + 1, [" " * iind + "- no-new-privileges:true"]))
    else:
        inserts.append((h + 1, [" " * cind + "security_opt:", " " * (cind + 2) + "- no-new-privileges:true"]))
for at, new_lines in sorted(inserts, reverse=True):
    lines[at:at] = new_lines
new = "\n".join(lines)
try:
    after = services(new)
    if set(after) != set(svcs) or not all(has_nnp(v) for v in after.values()):
        done("skip")
except Exception:
    done("skip")
# the copy from the first run is kept, O_EXCL also refuses a symlink left under that name
try:
    b = os.open(path + ".bak-2.0.34", os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
except FileExistsError:
    b = None
if b is not None:
    with os.fdopen(b, "wb") as bf:
        bf.write(data)
        os.fchown(b, st.st_uid, st.st_gid)
        os.fchmod(b, stat.S_IMODE(st.st_mode))
f.seek(0)
f.truncate()
f.write(new.encode())
f.close()
print("added")
PY
}

# new accounts and new apps are copied from these and the update doesn't download them again
[ "$(nnp_fix compose /etc/openpanel/docker/compose/1.0/docker-compose.yml)" = added ] && echo "Added no-new-privileges to the compose template for new accounts"
for tpl in dotnet java n8n nodejs python ruby; do
    [ "$(nnp_fix tpl /etc/openpanel/docker/compose/$tpl.yml)" = added ] && echo "Added no-new-privileges to /etc/openpanel/docker/compose/$tpl.yml"
done

nnp_added=0
for f in /home/*/docker-compose.yml; do
    [ -f "$f" ] || continue
    case "$(nnp_fix compose "$f")" in
        added)
            nnp_added=$((nnp_added + 1)) ;;
        skip)
            echo "Could not add no-new-privileges to $f, add security_opt: [no-new-privileges:true] to its services by hand." ;;
    esac
done
# an if, not &&: as the last line a false test would be the exit code and the update would report the script as failed
if [ "$nnp_added" -gt 0 ]; then
    echo "Added no-new-privileges to $nnp_added account compose files, running containers get it the next time they're recreated"
fi

# DKIM keys for domains that have none, like the ones added before the mailserver was installed (#1453)
if [ -f /usr/local/mail/openmail/compose.yml ] && [ "$(podman inspect -f '{{.State.Status}}' openadmin_mailserver 2>/dev/null)" = "running" ]; then
    if opencli email-server 2>/dev/null | grep -q "email-server dkim"; then
        # a key takes a second or two per domain and opendkim restarts once at the end, so it runs on its own
        mkdir -p /var/log/openpanel/admin
        nohup opencli email-server dkim >/var/log/openpanel/admin/email-dkim.log 2>&1 </dev/null &
        echo "Generating DKIM keys for domains that have none in the background, see /var/log/openpanel/admin/email-dkim.log"
    else
        echo "opencli has no email-server dkim command yet, run it after opencli is updated to generate the missing DKIM keys."
    fi
fi

MAIL_ENV=/usr/local/mail/openmail/mailserver.env
# mail relay: with PERMIT_DOCKER=connected-networks the mailserver trusts its podman network, and users' containers reach it from that network's gateway,
# so any website could send mail to any address through 10.89.0.x:25 without a login. none makes them log in, like on the public IP; Roundcube and Golub already do.
# the env file covers the next recreate, postconf + reload takes the container networks out of mynetworks now without restarting the mailserver
if [ -f "$MAIL_ENV" ] && grep -q '^PERMIT_DOCKER=connected-networks' "$MAIL_ENV"; then
    echo "Mail server: requiring a login for mail sent from container networks (PERMIT_DOCKER=none)..."
    sed -i 's/^PERMIT_DOCKER=connected-networks.*/PERMIT_DOCKER=none/' "$MAIL_ENV"
    if podman ps --format '{{.Names}}' | grep -qx openadmin_mailserver; then
        subnets=" $(for net in $(podman inspect openadmin_mailserver --format '{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}'); do
            podman network inspect "$net" --format '{{range .Subnets}}{{.Subnet}} {{end}}'
        done | tr '\n' ' ') "
        current=$(podman exec openadmin_mailserver postconf -h mynetworks | tr ',' ' ')
        keep=""
        for entry in $current; do
            case "$subnets" in *" $entry "*) ;; *) keep="$keep $entry" ;; esac
        done
        keep="${keep# }"
        if [ -n "$keep" ] && [ "$keep" != "$(echo $current)" ]; then
            podman exec openadmin_mailserver postconf -e "mynetworks = $keep" && podman exec openadmin_mailserver postfix reload >/dev/null 2>&1
        fi
    fi
fi

# lfd never saw failed mail logins: csf.conf pointed at /var/log/secure and /var/log/mail.log, the mail server logs to its own
# file, and LF_IMAPD/LF_POP3D were off (#1465). Only default values are changed, so paths or limits an admin set stay.
# Sentinel 15.18 is needed for the Dovecot 2.4 and postfix/submissions lines.
CSF_CONF=/etc/csf/csf.conf
if [ -f "$CSF_CONF" ]; then
    MAIL_LOG=/usr/local/mail/openmail/docker-data/dms/mail-logs/mail.log
    csf_ver=$(cat /etc/csf/version.txt 2>/dev/null)
    if [ -n "$csf_ver" ] && [ "$(printf '%s\n' "$csf_ver" 15.18 | sort -V | head -1)" != "15.18" ]; then
        echo "Updating Sentinel Firewall $csf_ver to the latest version..."
        csf -u >/dev/null 2>&1 || echo "csf -u failed, run it by hand: lfd needs Sentinel 15.18 to read the mail server log."
    fi
    lfd_changed=0
    if grep -q '^SMTPAUTH_LOG = "/var/log/secure"' "$CSF_CONF"; then
        sed -i "s|^SMTPAUTH_LOG = .*|SMTPAUTH_LOG = \"$MAIL_LOG\"|" "$CSF_CONF"; lfd_changed=1
    fi
    for key in POP3D_LOG IMAPD_LOG; do
        if grep -qE "^$key = \"/var/log/(mail\.log|maillog)\"" "$CSF_CONF"; then
            sed -i "s|^$key = .*|$key = \"$MAIL_LOG\"|" "$CSF_CONF"; lfd_changed=1
        fi
    done
    for key in LF_POP3D LF_IMAPD; do
        if grep -q "^$key = \"0\"" "$CSF_CONF"; then
            sed -i "s/^$key = .*/$key = \"10\"/" "$CSF_CONF"; lfd_changed=1
        fi
    done
    # webmail logs in from the podman gateway, a mistyped password there must not block the gateway
    for net in 10.88.0.0/16 10.89.0.0/16; do
        if ! grep -qx "$net" /etc/csf/csf.ignore 2>/dev/null; then
            echo "$net" >> /etc/csf/csf.ignore; lfd_changed=1
        fi
    done
    if [ "$lfd_changed" -eq 1 ]; then
        echo "lfd now reads the mail server log and blocks repeated failed SMTP, IMAP and POP3 logins."
        systemctl restart lfd >/dev/null 2>&1 || true
    fi
fi

# published container ports ignored TCP_IN: removing a port there didn't close it, and ports never added to it, like Rspamd's
# 11334, were open anyway (#1466). csfpost.sh now drops new connections to a published port that isn't in TCP_IN or UDP_IN,
# and the rules are added right away so no csf restart is needed.
CSFPOST=/usr/local/csf/bin/csfpost.sh
if [ -f "$CSFPOST" ] && grep -q "podman+" "$CSFPOST" && ! grep -q "OP_PUBLISHED" "$CSFPOST" && [ -f /etc/csf/csf.conf ]; then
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
    echo "Published container ports now follow csf's TCP_IN and UDP_IN, add a port there (OpenAdmin > Security > Firewall) to open it."
fi

# Use-After-Rebirth (CVE-2026-143204, CVE-2026-143466): any account's PHP or SSH can get root through the shared kernel, and only Debian has a fixed kernel so far
# user.max_user_namespaces=0 would stop the public exploit but breaks rootless podman, so only these two:
# panic_on_oops makes 143466 crash the kernel instead of giving root, and the public 143204 exploit needs optmem_max >= 131072 (the default since kernel 6.9, EL8/9 have 81920)
# kernel.panic=0 would leave the server hanging after that crash, so it reboots after 10 seconds unless the admin already set a value
# the file goes in before 99-sysctl.conf, so a value an admin set in /etc/sysctl.conf still wins
UAR_CONF=/etc/sysctl.d/90-openpanel-cve-2026-143204.conf
if [ ! -f "$UAR_CONF" ]; then
    uar_panic=$(sysctl -n kernel.panic 2>/dev/null)
    {
        echo "# OpenPanel 2.0.34: CVE-2026-143204 and CVE-2026-143466 mitigation, can be removed once the server runs a fixed kernel"
        echo "kernel.panic_on_oops = 1"
        [ "$uar_panic" = "0" ] && echo "kernel.panic = 10"
        uar_optmem=$(sysctl -n net.core.optmem_max 2>/dev/null)
        [ -n "$uar_optmem" ] && [ "$uar_optmem" -gt 81920 ] && echo "net.core.optmem_max = 81920"
    } > "$UAR_CONF"
    if sysctl -p "$UAR_CONF" >/dev/null 2>&1; then
        echo "Kernel: set panic_on_oops=1 and optmem_max=81920 against CVE-2026-143204 and CVE-2026-143466 ($UAR_CONF), install the fixed kernel when your OS releases it."
    else
        echo "Could not apply $UAR_CONF, run: sysctl -p $UAR_CONF"
    fi
fi
