---
sidebar_label: "Hard Limits"
---

# Are Hosting Plan CPU, RAM and Process Limits Hard or Soft Limits?

Each user plan has fixed resource usage limits - these are **hard limits**, meaning users cannot exceed them under any circumstances.

- **Disk** and **Inode** [quotas](https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/7/html/storage_administration_guide/ch-disk-quotas) are hard limits enforced by the Linux kernel.
- **CPU** and **Memory** allocations are also enforced as hard limits using Podman (cgroups). These resources are strictly capped to prevent overuse.
- **Processes** (tasks) are a hard limit too, the most processes and threads all the account's containers can run at once. It isn't a field in the plan, it's calculated from the plan's RAM: **1000 per GB**, at least 1000, so a plan with 4 GB RAM can run 4000. You can [set a different number for one user](/docs/articles/server/how-to-set-max-processes-pids-for-user/). Each container also has its own process limit inside that, 100 by default.

> **Note:** CPU usage percentages can be misleading on systems with multiple CPU cores. For example, if a service is allocated 1.5 CPU cores, its maximum usage may appear as **150%**, not **100%**.
> For further details, see: [Docker CLI Issue #2134](https://github.com/docker/cli/issues/2134)

Coming from CloudLinux? These limits do the job of LVE, see [every CloudLinux feature, mapped to OpenPanel](/docs/articles/hosting-business/cloudlinux-features-in-openpanel/).
