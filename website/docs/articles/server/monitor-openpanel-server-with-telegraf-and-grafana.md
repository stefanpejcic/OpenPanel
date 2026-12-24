---
sidebar_label: "Monitor with Telegraf and Grafana"
description: "Send server and per-container metrics from an OpenPanel server to InfluxDB with Telegraf and show every user's containers in Grafana, with a ready dashboard."
---

# Monitor an OpenPanel Server with Telegraf and Grafana

This guide sends metrics from an OpenPanel server to your own Grafana: the usual ones for the server (CPU, memory, disks), and the state, CPU, memory, network and disk traffic of every container of every user.

![Grafana dashboard with the state, CPU, memory, network and disk traffic of all containers on an OpenPanel server](/img/docs-content/grafana-containers-dashboard.png)

*The names and numbers in the images are made up.*

## How it works

1. **Telegraf** runs on the OpenPanel server and collects the metrics.
2. It sends them to **InfluxDB** on your monitoring server.
3. **Grafana** reads them from InfluxDB and draws the dashboard.

Each OpenPanel user has their own rootless Podman, so there isn't one Docker socket that lists all containers and Telegraf's `docker` input doesn't see them. The [`containers.sh`](pathname:///scripts/telegraf-containers/containers.sh) script reads the same numbers from the kernel (cgroup v2) and from the files Podman keeps. It doesn't connect to any container or socket and changes nothing.

## Before you start

You need:

- root access to the OpenPanel server, with cgroup v2 (AlmaLinux 9 and newer, Debian 12, Ubuntu 24.04). `ls /sys/fs/cgroup/cgroup.controllers` shows the file if you have it.
- a separate server with Grafana and InfluxDB 1.x. The dashboard uses InfluxQL queries. It was tested on Grafana 13 and InfluxDB 1.x.

The examples use `203.0.113.10` for the monitoring server, `198.51.100.20` for the OpenPanel server and `server1.example.com` as its hostname. Replace them with yours.

## 1. Create the database

On the monitoring server, open the `influx` shell and create a database, a user that can only write and a user that can only read:

```sql
CREATE DATABASE telegraf WITH DURATION 90d
CREATE USER telegraf WITH PASSWORD 'WRITE_PASSWORD'
GRANT WRITE ON telegraf TO telegraf
CREATE USER grafana WITH PASSWORD 'READ_PASSWORD'
GRANT READ ON telegraf TO grafana
```

`90d` is how long the data is kept.

:::warning
InfluxDB checks these users only with `auth-enabled = true` in the `[http]` section of `influxdb.conf`, which also needs an admin user. Allow port `8086` in the firewall only from the IP addresses of your servers. Without HTTPS the password travels as plain text, so put InfluxDB behind a proxy with a certificate if the traffic goes over the internet.
:::

## 2. Install Telegraf

On the OpenPanel server, for AlmaLinux, Rocky Linux and other RHEL-based systems:

```bash
curl -fsSL https://repos.influxdata.com/influxdata-archive.key -o /etc/pki/rpm-gpg/RPM-GPG-KEY-influxdata
cat > /etc/yum.repos.d/influxdata.repo <<'EOF'
[influxdata]
name=InfluxData stable
baseurl=https://repos.influxdata.com/stable/$basearch/main
enabled=1
gpgcheck=1
gpgkey=file:///etc/pki/rpm-gpg/RPM-GPG-KEY-influxdata
EOF
dnf install -y telegraf
```

For Debian and Ubuntu:

```bash
apt-get update && apt-get install -y curl gnupg
install -d -m 755 /etc/apt/keyrings
curl -fsSL https://repos.influxdata.com/influxdata-archive.key | gpg --dearmor > /etc/apt/keyrings/influxdata-archive.gpg
echo "deb [signed-by=/etc/apt/keyrings/influxdata-archive.gpg] https://repos.influxdata.com/debian stable main" > /etc/apt/sources.list.d/influxdata.list
apt-get update && apt-get install -y telegraf
```

## 3. Add the containers script

```bash
mkdir -p /etc/telegraf/custom_scripts
curl -fsSL https://openpanel.com/scripts/telegraf-containers/containers.sh -o /etc/telegraf/custom_scripts/containers.sh
chown -R root:root /etc/telegraf/custom_scripts
chmod 755 /etc/telegraf/custom_scripts /etc/telegraf/custom_scripts/containers.sh
```

Telegraf runs as the user `telegraf`, and only root can read the containers of all users. Allow that user to run this one script as root, and nothing else:

```bash
echo "telegraf ALL=(root) NOPASSWD: $(command -v bash) /etc/telegraf/custom_scripts/containers.sh" > /etc/sudoers.d/telegraf-containers
chmod 440 /etc/sudoers.d/telegraf-containers
visudo -cf /etc/sudoers.d/telegraf-containers
```

:::warning
Keep the script owned by root and writable only by root. Anyone who can change it can run commands as root.
:::

Test it as the `telegraf` user:

```bash
sudo -u telegraf sudo -n bash /etc/telegraf/custom_scripts/containers.sh
```

It prints one line per container, here shortened:

```text
containers,container=nginx,owner=alice status=0i,restarts=0i,cpu_usec=48211930i,cpu_limit=1.00,mem_bytes=50331648i,mem_limit_bytes=536870912i,mem_percent=9.37,pids=9i,connections=22i
containers,container=mysql,owner=alice status=0i,restarts=0i,cpu_usec=913380112i,cpu_limit=2.00,mem_bytes=650117120i,mem_limit_bytes=2147483648i,mem_percent=30.27,pids=41i,connections=9i
containers_space,owner=alice used_bytes=7945689497i,limit_bytes=10737418240i
```

## 4. Configure Telegraf

Replace the content of `/etc/telegraf/telegraf.conf`:

```toml
[agent]
  interval = "30s"
  collection_jitter = "3s"
  flush_interval = "10s"
  flush_jitter = "5s"
  hostname = "server1.example.com"

[[outputs.influxdb]]
  urls = ["http://203.0.113.10:8086"]
  database = "telegraf"
  username = "telegraf"
  password = "WRITE_PASSWORD"
  skip_database_creation = true
  content_encoding = "gzip"

# the server
[[inputs.cpu]]
  percpu = false
  totalcpu = true
[[inputs.mem]]
[[inputs.system]]
[[inputs.disk]]
  ignore_fs = ["tmpfs", "devtmpfs", "squashfs", "overlay"]
  # the same disk again, once for each container
  [inputs.disk.tagdrop]
    path = ["/var/lib/containers/*", "*/docker-data/*"]

# containers of all users
[[inputs.exec]]
  commands = ["sudo -n bash /etc/telegraf/custom_scripts/containers.sh"]
  timeout = "50s"
  data_format = "influx"
  interval = "60s"
```

What you need to change:

| Setting | Value |
| --- | --- |
| `hostname` | Name of this server in Grafana, different on each server |
| `urls` | Address of your InfluxDB, `https://` if it has a certificate |
| `username`, `password` | The user that can only write, from step 1 |

The file has a password in it, so only root and Telegraf should read it:

```bash
chown root:telegraf /etc/telegraf/telegraf.conf
chmod 640 /etc/telegraf/telegraf.conf
```

## 5. Open the port in the firewall

If the OpenPanel server uses CSF, outgoing connections to port `8086` are blocked by default. Allow it only to the monitoring server:

```bash
echo "tcp|out|d=8086|d=203.0.113.10" >> /etc/csf/csf.allow
iptables -I ALLOWOUT -d 203.0.113.10 -p tcp --dport 8086 -j ACCEPT
```

The first line keeps the rule after the next restart of the firewall. The second adds it to the running firewall right away, so you don't have to restart CSF.

On the monitoring server, allow incoming connections to port `8086` from `198.51.100.20`.

## 6. Start Telegraf

Check the configuration first. This collects everything once, prints it and sends nothing:

```bash
sudo -u telegraf telegraf --config /etc/telegraf/telegraf.conf --test
```

Then start it:

```bash
systemctl enable telegraf
systemctl restart telegraf
journalctl -u telegraf -n 20 --no-pager
```

There should be no lines with `E!` in the log.

## 7. Import the dashboard in Grafana

1. In Grafana open **Connections > Data sources > Add data source** and choose **InfluxDB**. Set the query language to **InfluxQL**, then enter the address of InfluxDB, the database `telegraf` and the `grafana` user from step 1.
2. Download [`grafana-dashboard.json`](pathname:///scripts/telegraf-containers/grafana-dashboard.json).
3. Open **Dashboards > New > Import**, upload the file and choose the data source.

The first containers appear within a minute or two. The graphs of CPU, network and disk traffic need at least two measurements.

At the top you choose the server, the user and the container. This is one user, whose PHP container is almost at its memory limit:

![Grafana dashboard filtered to one OpenPanel user, the PHP container uses 97% of its memory limit](/img/docs-content/grafana-containers-one-user.png)

## What you see

| Panel | What it tells you |
| --- | --- |
| **Containers now** | All containers, the worst first: failed, unhealthy, then the ones closest to a limit |
| **CPU usage** | 100% is one core |
| **Memory usage** | Without the file cache, the same way `podman stats` counts it |
| **Network**, **Disk traffic** | Outgoing traffic and writes are below zero |
| **Used disk space of the users** | Percent of the user's disk quota |
| **CPU time lost to the limit** | Above zero means that the container needs more CPU than its limit allows |
| **Connections** | Open connections to the container, over the network and over sockets |

If a container is always close to a limit, raise it for that user in OpenAdmin or see [how to limit services for users](/docs/articles/containers/how-to-limit-services-for-users/).

## Troubleshooting

| Problem | What to check |
| --- | --- |
| The script prints nothing | The server uses cgroup v1, or no container was ever started |
| `sudo: a password is required` | The path in `/etc/sudoers.d/telegraf-containers` isn't the same as in `telegraf.conf` |
| `context deadline exceeded` or `connection refused` | Port `8086` is closed in the firewall on one of the two servers |
| `401 Unauthorized` | Wrong `username` or `password` in `telegraf.conf` |
| Used disk space is empty | `repquota -uan` prints no users, disk quotas aren't enabled |
