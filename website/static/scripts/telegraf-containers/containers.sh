#!/bin/bash
# State, CPU, memory, network, disk traffic and used space of every Docker and Podman container, rootless ones too.
# Only reads files of the kernel and the container engines, it doesn't talk to them. Prints InfluxDB lines.
# The counters (cpu_usec, *_bytes of net and io) only grow, Grafana shows them per second.
CG=/sys/fs/cgroup
EXCLUDE=" docker-proxy "   # names of containers that aren't sent, with a space around each
[ -f $CG/cgroup.controllers ] || exit 0   # cgroup v1, systems older than EL9, Debian 11 and Ubuntu 22.04
shopt -s nullglob

# without starting other programs, so that it stays cheap with hundreds of containers
num() { local v=''; { read -r v < "$1"; } 2>/dev/null; [[ $v =~ ^[0-9]+$ ]] && REPLY=$v || REPLY=''; }
key() { local k v; REPLY=''; { while read -r k v; do [ "$k" = "$2" ] && { REPLY=$v; break; }; done < "$1"; } 2>/dev/null; }
add() { [ -n "$2" ] && f+="${f:+,}$1=$2"; }
fixed() { REPLY=$(($1 / 100)).$(printf '%02d' $(($1 % 100))); }   # hundredths to a decimal number

declare -A NAME HOMES
while IFS=: read -r u _ uid _ _ home _; do HOMES[$uid]="$u:$home"; done < /etc/passwd

# names, Podman keeps them all in one file for each user
for f in /var/lib/containers/storage/overlay-containers/containers.json /home/*/docker-data/overlay-containers/containers.json /home/*/.local/share/containers/storage/overlay-containers/containers.json; do
    while IFS='|' read -r id name; do NAME[$id]=$name; done < <(grep -oE '"id":"[0-9a-f]{64}","names":\["[^"]+"' "$f" 2>/dev/null | sed -E 's/"id":"([0-9a-f]+)","names":\["([^"]+)"/\1|\2/')
done

# state of all containers, the stopped ones too. status: 0 running, 1 stopped, 2 paused, 3 unhealthy, 4 failed
declare -A STATE SEEN
while IFS='|' read -r id owner name state; do
    [ -n "$state" ] && NAME[$id]=$name STATE[$id]="$owner|$state"
done < <(command -v python3 >/dev/null && timeout 20 python3 -I - 2>/dev/null <<'PY'
import glob, json, os, pwd, re, sqlite3
from datetime import datetime, timezone

def when(t):   # 2026-12-24T03:00:13.333708209+01:00, the year 1 means never
    m = re.match(r"(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.\d+)?(Z|[+-]\d\d:\d\d)$", t or "")
    if not m or m.group(1) < "1971": return 0
    return int(datetime.strptime(m.group(1) + m.group(2).replace("Z", "+0000").replace(":", ""), "%Y-%m-%dT%H:%M:%S%z").timestamp() * 1000)

def show(path, id, name, status, code, since, restarts, oom):
    uid = os.stat(path).st_uid
    try: owner = pwd.getpwuid(uid).pw_name
    except KeyError: owner = str(uid)
    f = "status=%di,restarts=%di" % (status, restarts)
    if status in (1, 4): f += ",exit_code=%di,oom_killed=%di" % (code, oom)
    if since: f += ",since=%di" % since
    print("%s|%s|%s|%s" % (id, owner, name, f))

def health(status, h): return 3 if status == 0 and h == "unhealthy" else status

for root in ["/var/lib/containers/storage"] + glob.glob("/home/*/docker-data") + glob.glob("/home/*/.local/share/containers/storage"):
    db = root + "/db.sql"
    try:
        if not os.path.isfile(db): continue
        con = sqlite3.connect("file:%s?mode=ro" % db, uri=True, timeout=2)
        rows = con.execute("SELECT c.ID, c.Name, e.ExitCode, s.JSON FROM ContainerConfig c JOIN ContainerState s ON s.ID = c.ID LEFT JOIN ContainerExitCode e ON e.ID = c.ID").fetchall()
        con.close()
    except (sqlite3.Error, OSError): continue
    for id, name, code, j in rows:
        j = json.loads(j); st = j.get("state", 0); code = code or j.get("exitCode", 0); alive = st in (3, 5, 8)   # running, paused, stopping
        oom = bool(j.get("oomKilled"))
        if alive and not os.path.exists("/proc/%s" % j.get("pid", 0)): status = 4   # it died and Podman doesn't know it yet
        elif st == 5: status = 2
        elif alive: status = 0
        else: status = 4 if oom or (code and not j.get("stoppedByUser")) else 1
        if status == 0:
            run = j.get("runDir", "")
            for h in (os.path.dirname(run) + "/healthcheck.log", run + "/healthcheck.log", "%s/overlay-containers/%s/userdata/healthcheck.log" % (root, id)):
                try: status = health(0, json.load(open(h)).get("Status")); break
                except (OSError, ValueError): pass
        show(db, id, name, status, code, when(j.get("startedTime" if alive else "finishedTime")), j.get("restartCount", 0), oom)

for f in [x for p in ("/var/lib/docker", "/home/*/docker-data", "/home/*/.local/share/docker") for x in glob.glob(p + "/containers/*/config.v2.json")]:
    try: j = json.load(open(f))
    except (OSError, ValueError): continue
    s = j.get("State") or {}; code = s.get("ExitCode", 0); oom = bool(s.get("OOMKilled")); up = s.get("Running")
    if s.get("Restarting") or s.get("Dead"): status = 4
    elif s.get("Paused"): status = 2
    elif up: status = health(0, (s.get("Health") or {}).get("Status"))
    else: status = 4 if oom or (code and not j.get("HasBeenManuallyStopped")) else 1
    show(f, j["ID"], j.get("Name", "").lstrip("/"), status, code, when(s.get("StartedAt" if up else "FinishedAt")), j.get("RestartCount", 0), oom)
PY
)

containers=$(find $CG -type d \( -name 'libpod-*.scope' -o -name 'docker-*.scope' \) ! -name '*conmon*' 2>/dev/null; find $CG -mindepth 2 -maxdepth 6 -type d -path '*/docker/*' -regextype posix-extended -regex '.*/[0-9a-f]{64}' 2>/dev/null)
# accepted connections to socket files. The kernel lists them where the client is, so all lists are needed
SOCKETS=$({ cat /proc/net/unix; while read -r d; do
    pid=''; for p in "$d"/cgroup.procs "$d"/*/cgroup.procs "$d"/*/*/cgroup.procs; do { read -r pid < "$p"; } 2>/dev/null; [ "${pid:-0}" != 0 ] && break; done
    [ "${pid:-0}" = 0 ] || cat "/proc/$pid/net/unix"
done <<< "$containers"; } 2>/dev/null | awk '$5=="0001" && $6=="03" && $8 ~ /^\// {print "socket:[" $7 "]"}' | sort -u)
while read -r d; do
    [ -n "$d" ] || continue
    id=${d##*/}; id=${id#libpod-}; id=${id#docker-}; id=${id%.scope}
    [[ $id =~ ^[0-9a-f]{64}$ ]] || continue
    owner=root; [[ $d =~ /user-([0-9]+)\.slice/ ]] && { owner=${HOMES[${BASH_REMATCH[1]}]:-${BASH_REMATCH[1]}}; owner=${owner%%:*}; }
    name=${NAME[$id]:-}
    [ -n "$name" ] || for f in {/var/lib/docker,/home/*/docker-data,/home/*/.local/share/docker}/containers/"$id"/config.v2.json; do
        name=$(grep -oE '"Name":"/[^"]+"' "$f" 2>/dev/null | head -1 | sed -E 's/.*"\/([^"]+)"/\1/'); [ -n "$name" ] && break
    done
    f=${STATE[$id]:-}; f=${f#*|}; f=${f:-status=0i}; SEEN[$id]=1
    key "$d/cpu.stat" usage_usec; add cpu_usec "${REPLY:+${REPLY}i}"
    key "$d/cpu.stat" throttled_usec; add throttled_usec "${REPLY:+${REPLY}i}"
    q='' per=''; { read -r q per < "$d/cpu.max"; } 2>/dev/null
    if [[ $q =~ ^[0-9]+$ && $per =~ ^[1-9][0-9]*$ ]]; then fixed $((q * 100 / per)); add cpu_limit "$REPLY"; fi
    # without the file cache, the same way as docker stats and podman stats
    num "$d/memory.current"; mem=$REPLY; key "$d/memory.stat" inactive_file; cache=${REPLY:-0}; num "$d/memory.max"; max=$REPLY
    if [ -n "$mem" ]; then mem=$((mem - cache)); [ $mem -ge 0 ] || mem=0; add mem_bytes "${mem}i"; fi
    if [ -n "$max" ]; then
        add mem_limit_bytes "${max}i"
        if [ -n "$mem" ] && [ "$max" -gt 0 ]; then fixed $((mem * 10000 / max)); add mem_percent "$REPLY"; fi
    fi
    key "$d/memory.events" oom_kill; add oom_kills "${REPLY:+${REPLY}i}"
    num "$d/pids.current"; n=$REPLY; add pids "${n:+${n}i}"
    num "$d/pids.max"; max=$REPLY; add pids_limit "${max:+${max}i}"
    if [ -n "$n" ] && [ "${max:-0}" -gt 0 ]; then fixed $((n * 10000 / max)); add pids_percent "$REPLY"; fi
    r=0 w=0
    { while read -r dev rest; do
        # LVM, RAID and loop devices repeat the traffic of the disks under them
        [ -d "/sys/dev/block/$dev/dm" ] || [ -d "/sys/dev/block/$dev/md" ] || [ -d "/sys/dev/block/$dev/loop" ] && continue
        [[ $rest =~ rbytes=([0-9]+) ]] && r=$((r + BASH_REMATCH[1])); [[ $rest =~ wbytes=([0-9]+) ]] && w=$((w + BASH_REMATCH[1]))
    done < "$d/io.stat"; } 2>/dev/null && { add io_read_bytes "${r}i"; add io_write_bytes "${w}i"; }
    pid=''; for p in "$d"/cgroup.procs "$d"/*/cgroup.procs "$d"/*/*/cgroup.procs; do { read -r pid < "$p"; } 2>/dev/null; [ "${pid:-0}" != 0 ] && break; done
    if [ "${pid:-0}" != 0 ] && [ -e "/proc/$pid/ns/net" ] && ! [ "/proc/$pid/ns/net" -ef /proc/1/ns/net ]; then
        rx=0 tx=0
        { while IFS=':' read -r nic rest; do
            [[ $rest ]] && [[ $nic != *lo ]] || continue
            read -ra n <<< "$rest"; [[ ${n[0]:-} =~ ^[0-9]+$ ]] && rx=$((rx + n[0])) tx=$((tx + n[8]))
        done < "/proc/$pid/net/dev"; } 2>/dev/null && { add net_rx_bytes "${rx}i"; add net_tx_bytes "${tx}i"; }
        # open connections to the container (MySQL, PHP, web server...), over the network and over its sockets
        n=$(cat "/proc/$pid/net/tcp" "/proc/$pid/net/tcp6" 2>/dev/null | awk '
            $2 ~ /:/ {split($2,a,":"); if ($4=="0A") l[a[2]]=1; else if ($4=="01") e[a[2]]++}
            END {for (p in e) if (p in l) n+=e[p]; print n+0}')
        if [ -n "$SOCKETS" ]; then
            mapfile -t pids < <(cat "$d"/cgroup.procs "$d"/*/cgroup.procs "$d"/*/*/cgroup.procs 2>/dev/null | grep -v '^0$')
            u=$(find "${pids[@]/#//proc/}" -mindepth 2 -maxdepth 2 -path '*/fd/*' -lname 'socket:*' -printf '%l\n' 2>/dev/null | sort -u | grep -cxFf <(echo "$SOCKETS"))
            n=$((n + ${u:-0}))
        fi
        add connections "${n:+${n}i}"
    fi
    name=${name:-${id:0:12}}
    [[ $EXCLUDE != *" $name "* ]] || continue
    [ -z "$f" ] || echo "containers,container=${name//[^A-Za-z0-9._-]/_},owner=${owner//[^A-Za-z0-9._-]/_} $f"
done <<< "$containers"
for id in "${!STATE[@]}"; do
    [ -z "${SEEN[$id]:-}" ] || continue
    name=${NAME[$id]:-${id:0:12}}; owner=${STATE[$id]%%|*}
    [[ $EXCLUDE != *" $name "* ]] || continue
    echo "containers,container=${name//[^A-Za-z0-9._-]/_},owner=${owner//[^A-Za-z0-9._-]/_} ${STATE[$id]#*|}"
done

# used space of the users with containers, from the disk quota. Files made inside a rootless container belong to
# the user's range in /etc/subuid, so they are added to that user
command -v repquota >/dev/null || exit 0
owners=$(grep -oE '/user-[0-9]+\.slice/' <<< "$containers" | grep -oE '[0-9]+' | sort -u | tr '\n' ' ')
[ -n "$owners" ] || exit 0
timeout 20 repquota -uan 2>/dev/null | awk -v owners="$owners" '
    FILENAME=="/etc/passwd"{split($0,p,":"); name[p[3]]=p[1]; next}
    FILENAME=="/etc/subuid"{split($0,p,":"); n++; su[n]=p[1]; lo[n]=p[2]+0; hi[n]=p[2]+p[3]; next}
    /^#[0-9]+/{u=substr($1,2)+0; if(u in name){used[name[u]]+=$3; if($5>0)lim[name[u]]=$5} else for(i=1;i<=n;i++) if(u>=lo[i]&&u<hi[i]) used[su[i]]+=$3}
    END{c=split(owners,o," "); for(i=1;i<=c;i++){x=name[o[i]]; if(x!=""){printf "containers_space,owner=%s used_bytes=%.0fi",x,used[x]*1024; if(lim[x]>0) printf ",limit_bytes=%.0fi",lim[x]*1024; print ""}}}' /etc/passwd /etc/subuid -
