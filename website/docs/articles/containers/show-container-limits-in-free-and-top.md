---
description: "Make free, top and /proc/cpuinfo in user containers show the container's own RAM and CPU limit instead of the whole server, with LXCFS, for one service, one user or all users."
sidebar_label: "Show limits in free and top"
---

# How to Make free and top Show the Container's Own Limits

By default `free`, `top` and `nproc` in a container [show the whole server](/docs/articles/containers/why-free-and-top-show-the-whole-server/), although the service can't use more than its own limit. **LXCFS** is a small service for the server that gives containers their own `/proc/meminfo`, `/proc/cpuinfo` and similar files, with the numbers of the container's limit.

This changes only what the tools show. The limits work the same with and without it, so most servers don't need it.

You need root access to the server. The steps are for Ubuntu and Debian, tested on Debian 13.

## Before you start

- **Containers depend on LXCFS once they use it.** If it isn't running, they fail to start with `cannot stat /var/lib/lxcfs/proc/...`.
- **Don't restart LXCFS while containers use it.** `free` in them then fails with `Socket not connected` until you restart the containers too.

## 1. Install LXCFS

```bash
apt-get install -y lxcfs
```

It shows the RAM limit right away, but the CPU limit only with `--enable-cfs`:

```bash
mkdir -p /etc/systemd/system/lxcfs.service.d
cat > /etc/systemd/system/lxcfs.service.d/openpanel.conf <<'CONF'
[Service]
ExecStart=
ExecStart=/usr/bin/lxcfs --enable-cfs --enable-loadavg /var/lib/lxcfs
CONF
systemctl daemon-reload
systemctl enable lxcfs
systemctl restart lxcfs
```

Check that it runs and that the files are there:

```bash
systemctl is-active lxcfs
ls /var/lib/lxcfs/proc
```

## 2. Choose where to turn it on

### For all users

Podman adds the `volumes` from its configuration to every new container, so it's enough to write them once:

```bash
cat > /etc/containers/containers.conf.d/50-lxcfs.conf <<'CONF'
[containers]
volumes = [
  "/var/lib/lxcfs/proc/cpuinfo:/proc/cpuinfo:ro",
  "/var/lib/lxcfs/proc/diskstats:/proc/diskstats:ro",
  "/var/lib/lxcfs/proc/loadavg:/proc/loadavg:ro",
  "/var/lib/lxcfs/proc/meminfo:/proc/meminfo:ro",
  "/var/lib/lxcfs/proc/stat:/proc/stat:ro",
  "/var/lib/lxcfs/proc/swaps:/proc/swaps:ro",
  "/var/lib/lxcfs/proc/uptime:/proc/uptime:ro",
  "/var/lib/lxcfs/sys/devices/system/cpu:/sys/devices/system/cpu:ro",
]
CONF
```

This also applies to the system containers (Caddy, MySQL, OpenPanel) the next time they are created, for example by an update. If you don't want them to depend on LXCFS, turn it on per user.

### For one user

Put the same file in the user's own configuration instead, here for the user `stefan`:

```bash
USERNAME=stefan
DIR=/home/$USERNAME/.config/containers/containers.conf.d
mkdir -p $DIR
nano $DIR/50-lxcfs.conf
chown -R $USERNAME: $DIR
```

### For one service

Add the lines to the `volumes` of that service in `/home/<USERNAME>/docker-compose.yml`, and leave the ones that are already there:

```yaml
    volumes:
      - /var/lib/lxcfs/proc/cpuinfo:/proc/cpuinfo:ro
      - /var/lib/lxcfs/proc/diskstats:/proc/diskstats:ro
      - /var/lib/lxcfs/proc/loadavg:/proc/loadavg:ro
      - /var/lib/lxcfs/proc/meminfo:/proc/meminfo:ro
      - /var/lib/lxcfs/proc/stat:/proc/stat:ro
      - /var/lib/lxcfs/proc/swaps:/proc/swaps:ro
      - /var/lib/lxcfs/proc/uptime:/proc/uptime:ro
      - /var/lib/lxcfs/sys/devices/system/cpu:/sys/devices/system/cpu:ro
```

## 3. Recreate the user's containers

A container gets the files only when it's created, a restart isn't enough. The user's Podman also has to read the new configuration first:

```bash
USERNAME=stefan
systemctl --user -M $USERNAME@ restart podman.service
cd /home/$USERNAME
CONTAINER_HOST=$(opencli podman $USERNAME --socket) podman-compose up -d --no-deps --force-recreate php-fpm-8.5
```

Repeat the last command for each service that should show its own limits. The service is down for a few seconds while it's recreated.

## 4. Check

In **Containers > Terminal** of a service with 1 GB of memory and 1 CPU core, on a server with 9 GB and 4 cores:

```bash
free -m
grep -c ^processor /proc/cpuinfo
```

```
               total        used        free      shared  buff/cache   available
Mem:            1024           4         997           0          21        1019
1
```

## What still shows the server

| Tool | What it shows | What to do |
|---|---|---|
| `free` in Alpine images | RAM of the server. Alpine's `free` comes from BusyBox, which asks the kernel directly and doesn't read the total from `/proc/meminfo` | `apk add procps-ng` in the image, its `free` reads the file |
| `nproc` | All cores of the server | [Set the number of workers by hand](/docs/articles/containers/why-free-and-top-show-the-whole-server/#set-the-number-of-workers-by-hand) |
| Number of cores in `top` | All cores of the server, `/proc/stat` keeps the full list | Use `cpu.max` |

`/sys/fs/cgroup/memory.max` and `/sys/fs/cgroup/cpu.max` always have the real limits, with or without LXCFS.

## Turn it off

First remove the configuration, then recreate the containers, and only then remove LXCFS:

1. Delete `50-lxcfs.conf`, or the lines from the user's `docker-compose.yml`.
2. Repeat step 3 for every service that was recreated with it.
3. Run `apt-get purge -y lxcfs` and `rm -r /etc/systemd/system/lxcfs.service.d`.
