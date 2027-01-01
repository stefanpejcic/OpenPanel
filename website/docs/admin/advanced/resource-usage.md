---
sidebar_position: 1
---

# Resource usage

Real-time server-wide resource usage, for the whole physical/virtual machine OpenPanel runs on (not a single user's account).

Use **Server > Resource usage** to view it. Circles at the top show the current CPU, RAM, swap and disk use and stay in view while you scroll. The load, CPU and memory charts start with the last 5 hours and continue live. The page is split into sections:

- **Load average** – the 1, 5 and 15 minute load average, refreshed every 2 seconds.
- **CPU usage** – the load of every core and thread on a [drawing of the processor](#cpu), and the total over time.
- **Memory & swap** – RAM and swap in use, with a [drawing of the RAM](#memory). **Drop cache** frees memory the kernel keeps for file caching, and **Clear swap** empties the swap.
- **Disk usage** – free, used and total space on the root filesystem, with its biggest folders, device and filesystem type, and a [drawing of the disks](#disks) with their health.
- **Disk IO** – read and write throughput across all disks.
- **Network IO** – traffic sent and received by the server.

Disk IO and Network IO show the current speed as **Squares** or **Rings**. Pick one with the button next to the title, it applies to both.

Clicking the load or CPU usage opens the [Process manager](/docs/admin/advanced/processes/) sorted by CPU, and clicking the memory opens it sorted by memory. Resellers see the same page without these links and buttons.

A warning is shown at the top of the page, and updates live, when CPU, RAM, swap or disk `/` usage is at 80% or more, or when the 5-minute load average is at 90% or more of the number of CPU cores.

![Resource usage page with the load average, CPU, memory, disk and network sections](/img/openadmin-screenshots/advanced/resource-usage-page.png#gh-light-mode-only)
![Resource usage page with the load average, CPU, memory, disk and network sections](/img/openadmin-screenshots/advanced/resource-usage-page_dark.png#gh-dark-mode-only)

## CPU

Every core of the processor has a frame with a square for each of its threads. The busier a thread is, the stronger its color. Hover a square to see its core and load. The drawing turns red when 90% or more of the CPU is used.

Next to it are the model, the number of cores and threads, the speed and the busiest thread. A server with several processors has a drawing for each. A virtual server shows the cores it got from its host.

## Memory

The drawing shows how much of the RAM is **Used**, how much is **Cache** (files kept in memory to spare the disk, freed when programs need it) and how much is **Free**. It turns yellow from 80% and red from 95%.

On a dedicated server there is a drawing for each memory module and an outline for each free slot, with the number of modules, their type (and ECC), speed and slots next to it. Point at a module to see its slot, size, maker and part number. The memory is spread over all modules, so they fill up together. Virtual servers don't report their modules, so there is one drawing.

![Memory with four 8 GB modules, most of it is cache](/img/openadmin-screenshots/server/ram-modules.png#gh-light-mode-only)
![Memory with four 8 GB modules, most of it is cache](/img/openadmin-screenshots/server/ram-modules_dark.png#gh-dark-mode-only)

## Disks

Every disk of the server has its own drawing, as an SSD, HDD or NVMe disk. Point at one to see its details. With a single disk you can pick the drawing yourself, with the button next to **Disk**.

The squares are green when all is well, yellow for a disk with a warning, and red for a disk with a critical problem or when the root filesystem is at least 95% full. From 80% they are yellow.

The sizes of the biggest folders are measured again in the background when they are older than a day.

On dedicated servers administrators also see a table with what each disk reports about itself (SMART): **Health**, **Temperature**, **Powered on**, **Life used** and **Bad sectors**, with the problem under the disk that has one. Sentinel reads it once an hour, and it's hidden when the last check is older than 24 hours. See [Disk health](/docs/opencli/sentinel#disk-health) for the alerts.

![Disk usage with four SSD disks, one is failing and one is almost worn out](/img/openadmin-screenshots/server/disk-health.png#gh-light-mode-only)
![Disk usage with four SSD disks, one is failing and one is almost worn out](/img/openadmin-screenshots/server/disk-health_dark.png#gh-dark-mode-only)

### What takes the space

Below the disks is a list with the size of unused images, the largest accounts, system backups and logs, and a link to the page where you can do something about each one. Nothing is deleted from this page.

Folders and images are measured only when you click **Measure again**. It runs in the background with low priority and can take a few minutes, the page shows when it was last measured. The size of unused images is the most you can get back, because images can share parts with the ones in use. Accounts go by the last quota report.

## History

Click **View history** at the top of the page, or in the Resource usage widget on the [Dashboard](/docs/admin/dashboard/), to open the **Resource usage history** page, which shows the longest period there is data for (24 hours, 7 or 30 days), or any range from 5 minutes to 30 days. Circles at the top show the current CPU, RAM, swap and disk use with the peak and stay in view while you scroll, and the charts below show CPU, load average, memory and swap, disk, web connections and health checks. Point at a chart to see the same moment in all of them, or drag over a part of it to zoom all charts into that time. **Reset zoom**, Esc or a double click shows the whole range again. On long ranges a point is the highest value of its period, so short peaks stay visible. Pick how the charts look with the buttons at the top: **Area**, **Bars** or **Lines**, it is remembered in your browser. The table button next to them lists every recorded snapshot.

![Resource usage history with charts and a table of past snapshots](/img/openadmin-screenshots/advanced/resource-usage-history.png#gh-light-mode-only)
![Resource usage history with charts and a table of past snapshots](/img/openadmin-screenshots/advanced/resource-usage-history_dark.png#gh-dark-mode-only)
