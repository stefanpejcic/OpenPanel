---
sidebar_position: 10
---

# Server reboot

Initiate a reboot of the server from **Server > Server reboot**. Pick the **Reboot type** and click **Reboot server**:

- **Graceful reboot (recommended)** stops services and lets them save their data first, then the operating system restarts normally.
- **Hard reboot** restarts at once, even if a service hangs. Unsaved data can be lost, so only use it if the server is unresponsive.

While the server reboots, the page shows the progress and updates when the server is back.

![Server reboot page with the reboot type dropdown and the Reboot server button](/img/openadmin-screenshots/advanced/reboot-page.png#gh-light-mode-only)
![Server reboot page with the reboot type dropdown and the Reboot server button](/img/openadmin-screenshots/advanced/reboot-page_dark.png#gh-dark-mode-only)

## Graceful

A graceful reboot tells the operating system to restart normally. Services and user processes are given a chance to shut down cleanly.

Command used, 15 seconds after you confirm so the page can load first:

```bash
reboot
```

## Hard

A hard reboot bypasses the normal shutdown procedure and immediately reboots the kernel. This may result in **data loss** or **filesystem inconsistencies**, so it should only be used when the server is completely unresponsive.

Command used, 10 seconds after you confirm:
```bash
echo b > /proc/sysrq-trigger
```

:::danger
⚠️ Use with caution. This command forces an immediate reboot without syncing disks or safely stopping processes.
:::
