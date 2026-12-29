---
sidebar_label: "Patching the kernel without a reboot"
description: "Keep the Linux kernel on an OpenPanel server patched: Canonical Livepatch on Ubuntu, KernelCare or kpatch on Debian, AlmaLinux and Rocky Linux, and automatic security updates with a planned reboot when there is no livepatch."
keywords: [kernel, livepatch, Canonical Livepatch, Ubuntu Pro, KernelCare, kpatch, unattended-upgrades, dnf-automatic, reboot, OpenPanel, security]
---

# Patching the kernel without a reboot

On OpenPanel every user runs their own rootless Podman, so a website or container that gets hacked stays inside an unprivileged system account. All of those containers still share one Linux kernel with the server. A kernel vulnerability is the one way out of that isolation, so the kernel is worth patching faster than any other package.

A new kernel package is only used after a reboot, and a hosting server is rarely rebooted. Between the update and the reboot the old, vulnerable kernel keeps running. There are two ways to close that gap:

- **Livepatch:** a service that applies kernel security fixes to the running kernel, with no reboot.
- **Automatic updates with a planned reboot:** security updates install on their own and the server reboots at a quiet time.

The [Security center](/docs/admin/security/center/) shows on the **Kernel** row which kernel is running, whether a kernel security update is waiting and whether a newer kernel waits for a reboot. When a livepatch service is active it is listed there too, and a kernel that waits for a reboot is no longer counted as a risk.

## Ubuntu: Canonical Livepatch

Canonical Livepatch comes with [Ubuntu Pro](https://ubuntu.com/pro), which is free for a small number of machines on a personal account. It works on LTS releases with the standard kernels (`generic`, and the cloud kernels like `aws`, `azure`, `gcp`).

1. Get a token from [ubuntu.com/pro/dashboard](https://ubuntu.com/pro/dashboard).
2. Attach the server and turn Livepatch on:

```bash
pro attach <token>
pro enable livepatch
```

3. Check that it runs:

```bash
canonical-livepatch status
```

Livepatch only covers the high and critical kernel fixes. The other kernel updates still need a reboot now and then, so keep installing updates with `opencli update --system` and reboot when it suits you.

## Debian, AlmaLinux, Rocky Linux

These distributions have no free livepatch service:

- [KernelCare](https://tuxcare.com/enterprise-live-patching-services/kernelcare-enterprise/) by TuxCare is paid and works on all of them, Ubuntu included. Install it with the script from TuxCare and check it with `kcarectl --info`.
- `kpatch` only helps where the distribution publishes livepatch packages for its kernels, like Red Hat Enterprise Linux with a subscription.

Without a livepatch, use automatic security updates and a planned reboot.

## Automatic updates with a planned reboot

### Debian and Ubuntu

Install `unattended-upgrades`, it installs security updates once a day:

```bash
apt install unattended-upgrades
dpkg-reconfigure -plow unattended-upgrades
```

It doesn't reboot by default, so a new kernel stays unused. To reboot at night when an update needs it, add to `/etc/apt/apt.conf.d/50unattended-upgrades`:

```
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "04:00";
```

### AlmaLinux and Rocky Linux

Install `dnf-automatic` and let it apply security updates only:

```bash
dnf install dnf-automatic
```

In `/etc/dnf/automatic.conf` set:

```
[commands]
upgrade_type = security
apply_updates = yes
```

Then start the timer:

```bash
systemctl enable --now dnf-automatic.timer
```

To reboot when a new kernel is installed, add a cron job that runs at a quiet time, for example in `/etc/cron.d/kernel-reboot`:

```
0 4 * * * root needs-restarting -r >/dev/null || /sbin/shutdown -r now
```

`needs-restarting` comes from `dnf-utils` (`yum-utils` on older releases).

## Reboots and the websites

A reboot takes the websites down for a minute or two while the server and the users' containers start again. [Sentinel](/docs/opencli/sentinel/) sends a *SYSTEM REBOOT!* notification after every reboot with its cause, an automatic reboot by unattended-upgrades included, so you know when it happened.

If you'd rather reboot by hand, leave the automatic reboot off and watch the **Kernel** row in the Security center, or reboot from [Server > Server reboot](/docs/admin/advanced/reboot/) in OpenAdmin.
