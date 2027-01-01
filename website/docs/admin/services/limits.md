---
sidebar_position: 2
---

# Service limits

The **Service limits** section shows what each system service uses right now and lets Administrators change its CPU and memory limits.

![Service Limits page with CPU and memory limits for each system service](/img/openadmin-screenshots/services/limits-page.png#gh-light-mode-only)
![Service Limits page with CPU and memory limits for each system service](/img/openadmin-screenshots/services/limits-page_dark.png#gh-dark-mode-only)

---

The two pictures at the top show how the memory and CPU of the server are shared. The width of a block is the limit of a service, and the green part is what it uses right now.

Each row of the table is one service container with:

- a status dot, green when it's running, orange or red when it's close to a limit, gray when it isn't running
- **CPU** and **Memory**: the current usage and the limit
- **Processes**: how many processes the container runs

Click the arrows next to a column name to sort by it.

To change a limit, click it or the name of the service. Set the new value with **−** and **+** or type it, then click **Save**. **Undo** puts the old value back before you save. CPU and memory apply to the running container right away. A service that isn't running gets the new limit when it's started from [Service status](/docs/admin/services/status).

`0` means no limit. A running container can't drop a CPU or memory limit, so after saving `0` the page offers to restart the service. Restarting recreates the container, together with the services that depend on it (restarting redis or mysql also restarts openpanel), and it's down for a few seconds.

**Other settings**, in the same place, has the rest, like the timezone or the version. A `*_VERSION` setting whose image tag comes from `/root/.env` is a select of that image's tags on Docker Hub, cached for a day. A new version or another setting only applies after a restart, the page offers it right after saving.

Services listed by default:

- openpanel
- caddy
- mysql
- clamav
- redis
- bind9
- ftp
- phpmyadmin
- gavran

This list reflects the entries currently present in `/root/.env`, the page is built from that file, so any additional `*_CPU`/`*_RAM` (or `*_CPUS`/`*_RAM`) pairs added there also appear as editable services. A service's limits are matched to its container through `/root/docker-compose.yml`.

### Recommendations

Under each limit a recommendation is shown when the value is below the recommended minimum or above the recommended maximum, based on the server's CPU and RAM, the enabled modules and the number of users and domains. `0` means unlimited and never shows a recommendation. CPU is in cores, RAM in GB.

| Service | Recommended |
|---|---|
| **openpanel** | at least 2 on servers with over 4 GB RAM, otherwise at least 1 |
| **caddy** | at least 1 per 20 domains so SSL certificates can be issued and renewed, or a third of the server's RAM/CPU on servers under 10 GB RAM. No more than 8 GB RAM and 6 CPU |
| **mysql** | 0.5 per 10 users, no more than a third of the openpanel container's limit |
| **bind9** | at least 0.1, only when the DNS module is enabled |
| **clamav** | 4 (2 is the minimum), no more than 6, only when the malware scanner module is enabled |
| **ftp** | 0.5 plus 0.1 per 10 users, no more than 3 GB RAM and 2 CPU, only when the FTP module is enabled |
| **phpmyadmin** | at least 2 CPU, and RAM of at least 1 GB or more to fit `PHPMYADMIN_MEMORY_LIMIT` and `PHPMYADMIN_UPLOAD_LIMIT`, only when the phpMyAdmin module is enabled |

`CLAMD_STARTUP_DELAY` is recommended between 30 and 600 seconds, since ClamAV loads its malware signature database on startup.

`CLAMAV_IDLE_STOP` is the number of minutes without a scan after which ClamAV stops, 10 by default. The next scan starts it again. `0` keeps it running all the time. Changes to the ClamAV limits made while it's stopped apply the next time it starts.

### Suggestions

A note above the table suggests a way to use less memory when Caddy or phpMyAdmin holds a lot of it for days. Nothing changes until you confirm it. Click the **×** on a note to close it, it doesn't come back.

OpenAdmin reads the memory of both containers every 10 minutes, without the file cache. A note shows after an hour or more of high use in total on a day, on at least 3 of the last 7 days, so one large import doesn't bring it up.

#### Caddy with less memory

Shows when Caddy holds over 300 MB and over 5% of the server's memory. **Apply and restart Caddy** sets `GOGC=50`, so Caddy frees memory it no longer needs more often.

:::warning
Caddy restarts to apply it. All websites are down for a few seconds.
:::

What we measured with the WAF on for every site:

| Sites | Memory at 50 requests per second | Highest after a burst of requests |
|---|---|---|
| 60 | 213 MB, with `GOGC=50` 124 MB | 337 MB, with `GOGC=50` 223 MB |
| 200 | 288 MB, with `GOGC=50` 159 MB | 485 MB, with `GOGC=50` 272 MB |

An idle Caddy saves much less, 97 MB went down to 84 MB with 60 sites. The price is CPU: Caddy used up to about 25% more CPU time per request. Leave it at the default if Caddy is often close to its CPU limit.

OpenAdmin adds `GOGC=${CADDY_GOGC:-100}` to the `caddy` service in `/root/docker-compose.yml` and `CADDY_GOGC="50"` to `/root/.env`, the rest of both files stays as it is. If Caddy doesn't start, both files are put back and Caddy starts with the old settings.

To turn it off, click **caddy** in the table, set **GOGC** to `100`, save and restart Caddy.

#### Gavran next to phpMyAdmin

Shows when phpMyAdmin uses 80% or more of its memory limit, while the phpMyAdmin module is on and the [Gavran](/docs/admin/settings/modules/#gavran) module is off. After you change the limit of phpMyAdmin, the counting starts over.

**Open Modules** opens **Settings > Modules** with Gavran in the search. Gavran is a lighter database client that works next to phpMyAdmin, so you can turn it on and let users try it before you turn phpMyAdmin off. Databases stay the same with both. Before you turn phpMyAdmin off, check that your users don't need something only it has, like the Designer. If they do, raise `PHPMYADMIN_RAM` instead.

In our test an import of a 58 MB SQL file took phpMyAdmin to 62 MB of memory and Gavran to 10 MB.

---

To edit limits via the terminal, modify the `/root/.env` file directly.
