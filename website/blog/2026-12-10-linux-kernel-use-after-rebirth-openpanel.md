---
title: "Use-After-Rebirth (CVE-2026-143204, CVE-2026-143466): Local Root in the Linux Kernel and What OpenPanel 2.0.34 Does About It"
description: "Two Linux kernel bugs let any local user become root, and containers don't stop them. Until your OS ships a fixed kernel, OpenPanel 2.0.34 and new installs apply a temporary sysctl mitigation. Here is what it changes, why, and how to check your server."
slug: linux-kernel-use-after-rebirth-openpanel
authors: stefanpejcic
tags: [Linux, Kernel, Security, Containers, OpenPanel, Updates, existing]
hide_table_of_contents: false
---

On December 9, 2026, two Linux kernel vulnerabilities, **CVE-2026-143204** and **CVE-2026-143466**, nicknamed *Use-After-Rebirth*, were published on oss-security together with working exploits. Both let **a local user without any privileges become root**. Every Linux version is affected.

On an OpenPanel server every hosting account is a local user, and every website can run code. **OpenPanel 2.0.34 and new installs apply a temporary mitigation** until Ubuntu, Debian and the RHEL family ship fixed kernels. This post explains the bugs, what the mitigation changes, and what you need to do.

<!-- truncate -->

## The vulnerabilities

| CVE | Severity | What happens |
|---|---|---|
| CVE-2026-143204 | 7.8 High (kernel CNA), Important (Red Hat) | A TCP socket reused across roles leads to a use-after-free, and a local user can turn it into root. |
| CVE-2026-143466 | 7.8 High (kernel CNA), Important (Red Hat) | A related bug in the same code. On some kernels it gives root, on others it crashes the kernel. |

The fix was merged upstream before the disclosure, and no exploitation in the wild has been reported so far. Public exploits are available though, so that can change quickly.

CloudLinux tested the public exploits and posted the results on their [status page](https://cloudlinux.statuspage.io/incidents/h2jjj10017qd):

| OS | Result |
|---|---|
| Ubuntu 26.04, Ubuntu 24.04, Debian 13 | Root confirmed |
| AlmaLinux / RHEL 10 (and CloudLinux OS 10) | Root through CVE-2026-143204, CVE-2026-143466 crashes the kernel |
| AlmaLinux / RHEL 9 and 8 | Vulnerable, but the public exploit doesn't reach root with the default `net.core.optmem_max` of 81920 |
| Ubuntu 22.04 | Not tested yet |

### Fixed kernels

At the time of writing:

- **Debian 12 and 13**: fixed kernels are released.
- **Ubuntu**: no fix yet.
- **RHEL 7 to 10** (and AlmaLinux, Rocky): marked *Affected*, no fix yet.

## Why this matters on OpenPanel

Every OpenPanel user gets a Linux user on the host and runs their websites in rootless containers under it. Containers isolate files, processes and networks, but **they all share the host kernel**. A kernel bug can be reached from inside a container just as well as from the host.

So any of these is enough to become root on the whole server:

- a PHP script uploaded through a hacked WordPress plugin,
- a user with SSH or terminal access,
- a Node.js, Python or other app an account runs.

### Why not disable user namespaces

One of the suggested mitigations is `user.max_user_namespaces=0`, which stops the public CVE-2026-143204 exploit. **We don't set it**: rootless containers need user namespaces, so it would stop every account's websites. If you see this advice elsewhere, don't apply it on an OpenPanel server.

## What OpenPanel 2.0.34 does

The 2.0.34 update, and every new install from 2.0.34 on, writes this file and applies it right away, without a reboot:

```ini title="/etc/sysctl.d/90-openpanel-cve-2026-143204.conf"
# OpenPanel 2.0.34: CVE-2026-143204 and CVE-2026-143466 mitigation, can be removed once the server runs a fixed kernel
kernel.panic_on_oops = 1
kernel.panic = 10
net.core.optmem_max = 81920
```

| Setting | Why |
|---|---|
| `kernel.panic_on_oops = 1` | When CVE-2026-143466 is triggered, the kernel crashes instead of handing out root. An attacker can still take the server down, but can't take it over. |
| `kernel.panic = 10` | After such a crash the server reboots on its own after 10 seconds. With the default `0` it would stay hung until someone restarts it. Only added when the value was `0`, so a value you set yourself is kept. |
| `net.core.optmem_max = 81920` | The public CVE-2026-143204 exploit needs at least 131072. That has been the kernel default since 6.9, so Ubuntu 24.04/26.04 and EL10 have it, while EL8 and EL9 still use 81920. Only added when the value was higher. |

A few things to know:

- **This is a mitigation, not a fix.** CloudLinux confirmed the `optmem_max` limit only on EL8 and EL9. It makes the public exploit fail, but a modified exploit may get around it. The fixed kernel is the only real fix.
- **With `panic_on_oops` any kernel oops reboots the server**, not only one caused by this exploit. On a healthy server oopses are rare. If you see unexpected reboots after the update, check `journalctl -k -b -1` for the cause.
- Values you set yourself in `/etc/sysctl.conf` still win, because that file is read after ours.
- If the file already exists, the update doesn't touch it.

### It's temporary

These settings are only needed until your server runs a fixed kernel. **OpenPanel 2.0.35 removes the file** and puts the defaults back, but only on a kernel built after the fix. On an older kernel the file stays and OpenAdmin asks you to install the kernel update, remove the file and reboot.

## What you should do

### 1. Update OpenPanel

If autopatch is enabled ([OpenAdmin > Settings > Updates](/docs/admin/settings/updates)), 2.0.34 installs on its own. To install it right away:

```bash
opencli update --force
```

### 2. Install the fixed kernel as soon as it's out

On Debian it's available now. On Ubuntu and AlmaLinux/RHEL, keep checking for kernel updates over the next days:

```bash
# Debian / Ubuntu
apt update && apt full-upgrade -y

# AlmaLinux / Rocky / RHEL
dnf upgrade -y kernel\*
```

A new kernel is only used after a **reboot**. To compare the running kernel with the newest installed one:

```bash
uname -r
ls /boot/vmlinuz-* | sort -V | tail -1
```

If you use KernelCare, check whether the livepatch is applied with `kcarectl --patch-info | grep -E 'CVE-2026-143204|CVE-2026-143466'`.

### 3. Check the settings

```bash
sysctl kernel.panic_on_oops kernel.panic net.core.optmem_max user.max_user_namespaces
```

After 2.0.34 you should see `kernel.panic_on_oops = 1`, a `kernel.panic` higher than 0 and `net.core.optmem_max = 81920` or lower. `user.max_user_namespaces` must stay above 0.

### Can't update yet?

You can apply the same settings by hand. It's the same file the update writes, so 2.0.34 will leave it alone and 2.0.35 will remove it:

```bash
cat > /etc/sysctl.d/90-openpanel-cve-2026-143204.conf <<'EOF'
# OpenPanel 2.0.34: CVE-2026-143204 and CVE-2026-143466 mitigation, can be removed once the server runs a fixed kernel
kernel.panic_on_oops = 1
kernel.panic = 10
net.core.optmem_max = 81920
EOF
sysctl -p /etc/sysctl.d/90-openpanel-cve-2026-143204.conf
```

If you already set `kernel.panic` to something other than 0, leave that line out.

## A note on the kernel fix

The upstream fix doesn't repair the old behavior, it removes it. After the fixed kernel (or a livepatch built from it) is installed, reusing a TCP socket in a different role returns `EINVAL`, and the `IPV6_ADDRFORM` socket option no longer exists. We haven't found anything in OpenPanel or the services it runs that depends on either. If a custom application on your server stops working after the kernel update, this is the first thing to check.

## Summary

- CVE-2026-143204 and CVE-2026-143466 let any local user become root, and on OpenPanel every account is a local user. Containers don't help because they share the kernel.
- OpenPanel 2.0.34 and new installs set `kernel.panic_on_oops=1`, `kernel.panic=10` and `net.core.optmem_max=81920` to block the public exploits. User namespaces stay on.
- The settings are temporary. 2.0.35 removes them.
- The real fix is the patched kernel plus a reboot. Install it as soon as your OS releases it.

Another local root bug followed a few days later, with its own mitigation: [Dirty Wrap (CVE-2026-145930)](/blog/linux-kernel-dirty-wrap-openpanel).
