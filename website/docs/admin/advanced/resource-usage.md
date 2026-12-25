---
sidebar_position: 1
---

# Resource usage

Real-time server-wide resource usage, for the whole physical/virtual machine OpenPanel runs on (not a single user's account).

Use **Server > Resource usage** to view it. The page is split into sections:

- **Load average** – the 1, 5 and 15 minute load average, refreshed every 2 seconds.
- **CPU usage** – the load per core, darker squares are busier.
- **Memory & swap** – RAM and swap in use. **Drop cache** frees memory the kernel keeps for file caching, and **Clear swap** empties the swap.
- **Disk usage** – free, used and total space on the root filesystem, with its device and filesystem type.
- **Disk IO** – read and write throughput across all disks.
- **Network IO** – traffic sent and received across all interfaces.

Clicking the load or CPU usage opens the [Process manager](/docs/admin/advanced/processes/) sorted by CPU, and clicking the memory opens it sorted by memory. Resellers see the same page without these links and buttons.

A warning is shown at the top of the page, and updates live, when CPU, RAM, swap or disk `/` usage is at 90% or more, or when the 5-minute load average is at 90% or more of the number of CPU cores.

![Resource usage page with the load average, CPU, memory, disk and network sections](/img/openadmin-screenshots/advanced/resource-usage-page.png#gh-light-mode-only)
![Resource usage page with the load average, CPU, memory, disk and network sections](/img/openadmin-screenshots/advanced/resource-usage-page_dark.png#gh-dark-mode-only)

## History

Click **View history** in the Resource usage widget on the [Dashboard](/docs/admin/dashboard/) to open the **Resource usage history** page, which shows the last 24 hours by default, or any range from 5 minutes to 30 days. Circles at the top show the current CPU, RAM, swap and disk use with the peak, and the charts below show CPU, load average, memory and swap, disk, web connections and health checks. Point at a chart to see the same moment in all of them. On long ranges a point is the highest value of its period, so short peaks stay visible. The table button lists every recorded snapshot.

![Resource usage history with charts and a table of past snapshots](/img/openadmin-screenshots/advanced/resource-usage-history.png#gh-light-mode-only)
![Resource usage history with charts and a table of past snapshots](/img/openadmin-screenshots/advanced/resource-usage-history_dark.png#gh-dark-mode-only)
