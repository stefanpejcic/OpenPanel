---
description: "free, top and nproc in a container show the RAM and CPU of the whole server. Where to see the real limits of a service in OpenPanel and in the terminal, and how to set worker counts that fit them."
sidebar_label: "free and top in a Container"
---

# Why Do free and top in a Container Show the Whole Server?

You open the **Terminal** of a service that has 1 GB of memory, run `free -m`, and it says 16 GB. `top` and `nproc` show 8 CPU cores, although the service has only one.

The limit is still there and the service can't go over it. `free`, `top`, `htop`, `uptime` and `nproc` just don't know about it: a container shares the kernel with the server, and these tools read `/proc/meminfo`, `/proc/cpuinfo` and similar files, which describe the whole server. The limits are kept separately, in the container's **cgroup**.

## See the real limits in OpenPanel

Go to **Containers**. Every service has its own numbers in the table:

- **CPU usage** and **Memory usage** show how much the service uses now. **Allocated** is its limit.
- **PIDs** shows how many processes and threads it runs and the most it can run.

To change a limit, hover over the value, click the pencil icon and save the new one, see [Editing Resources](/docs/panel/containers/#editing-resources).

If a service ran out of memory, **Statistics > Daily summary** lists it as *ran out of memory and had to be restarted*.

## See the real limits in the terminal

Open **Containers > Terminal**, pick the service, and read the files in `/sys/fs/cgroup`:

```bash
cd /sys/fs/cgroup
cat memory.max memory.current cpu.max pids.max
```

For a service with 1 GB of memory, 1 CPU core and 1000 processes this prints:

```
1073741824
84807680
100000 100000
1000
```

| File | What it is |
|---|---|
| `memory.max` | Memory limit in bytes, `1073741824` is 1 GB |
| `memory.current` | Memory used now, in bytes. File cache counts too, and the kernel frees most of it when the service needs the memory |
| `cpu.max` | CPU limit, see below |
| `pids.max` | The most processes and threads at once |
| `pids.current` | Processes and threads running now |

### How to read cpu.max

The two numbers are microseconds: how much CPU time the service gets, in a period of what length. Divide the first by the second to get the cores:

| `cpu.max` | Limit |
|---|---|
| `50000 100000` | 0.5 cores |
| `100000 100000` | 1 core |
| `200000 100000` | 2 cores |
| `max 100000` | No limit on this container |

Or let `awk` do it:

```bash
awk '{print ($1=="max") ? "no limit" : $1/$2" cores"}' /sys/fs/cgroup/cpu.max
```

The service can run on any of the server's cores, it only gets that much time on all of them together. When the time is used up it waits for the next period. `nr_throttled` in `cpu.stat` counts the periods in which that happened, so if it grows quickly, the service needs more CPU:

```bash
grep nr_ /sys/fs/cgroup/cpu.stat
```

### When a file says max

`max` means this container has no limit of its own. It doesn't mean it can use the whole server: the hosting plan also limits all containers of the account together, and that limit can't be seen from inside a container. Look for it on the OpenPanel dashboard, or ask your hosting provider.

The same goes for a container that has a limit. If the limits of all your services add up to more than the plan, the services can reach the plan's limit before their own.

## Check if a service ran out of memory

```bash
grep oom_kill /sys/fs/cgroup/memory.events
```

```
oom_kill 0
```

`oom_kill` is the number of processes the kernel killed because the memory limit was reached. Anything above `0` means the service needs more memory, or fewer workers.

The count starts from zero each time the container starts. If the kernel killed the main process, the container restarted and the number is `0` again, so check **Daily summary** too.

## Set the number of workers by hand

Some software picks the number of workers from the CPU cores or the RAM it sees. On an 8-core server it then starts 8 or more workers in a container with 1 core. They wait for each other, and each one takes memory, so the service can run out of it.

Set the number yourself for anything that uses `auto`, `max` or the number of cores:

| Software | Instead of | Set |
|---|---|---|
| Gunicorn | `workers = multiprocessing.cpu_count() * 2 + 1` | `--workers 2` |
| PM2 | `pm2-runtime app.js -i max` | `pm2-runtime app.js -i 1` |
| Puma | `workers Etc.nprocessors` | `workers 2` |
| Nginx in a container you added | `worker_processes auto;` | `worker_processes 1;` |
| Builds | `make -j$(nproc)` | `make -j1` |

For Node.js, Python and Ruby apps this goes into the app's **Custom startup command**, for example `gunicorn --bind 0.0.0.0:8000 --workers 2 app:app`, or into the app's own config file.

To pick a number:

1. **CPU**: start with one worker per allocated core, at least one. Workers that mostly wait for a database or another website can be 2 per core.
2. **Memory**: divide the memory limit by what one worker uses and leave about a quarter free. With a 1 GB limit and workers of 150 MB, that is 5 at most.
3. Use the smaller of the two numbers, restart the service, and watch its **Memory usage** on the **Containers** page under normal traffic.

Software that sets its cache from the RAM needs the same. Give it a fixed size below the service's memory limit, not a percentage of the server's memory.

After you raise a limit, raise the number of workers too. The new limit applies right away, but the service keeps the old number of workers until you change it.

## Related

- [Make free and top show the container's own limits](/docs/articles/containers/show-container-limits-in-free-and-top/), for server admins
- [Are hosting plan CPU, RAM and process limits hard or soft limits?](/docs/articles/containers/are-plan-limits-hard-or-soft-limits/)
- [Set the maximum number of processes for a user](/docs/articles/server/how-to-set-max-processes-pids-for-user/)
