---
title: "Dirty Wrap (CVE-2026-145930): Local Root in the Linux Kernel, and Why Rootless Containers Don't Stop It"
description: "Dirty Wrap lets any local user become root on almost every Linux kernel since 2018, and a rootless container is enough to reach it. Here is how it works, how to check whether your server is affected, and how OpenPanel 2.0.36 blocks it until a fixed kernel is out."
slug: linux-kernel-dirty-wrap-openpanel
authors: stefanpejcic
tags: [Linux, Kernel, Security, Containers, OpenPanel, Updates, existing]
hide_table_of_contents: false
---

On December 16, 2026, a Linux kernel vulnerability nicknamed **Dirty Wrap** and tracked as **CVE-2026-145930** was published on oss-security with a working exploit. It lets **any local user without privileges become root**, and it reaches back to almost every kernel released since 2018.

On an OpenPanel server every hosting account is a local user, and every website can run code, so this is exactly the kind of bug that matters most here. The twist: it works from inside a **rootless container**, which is how OpenPanel runs every account. **OpenPanel 2.0.36 blocks it** until your OS ships a fixed kernel. This post explains the bug, how to check whether you are affected, and what the update does.

<!-- truncate -->

## What is Dirty Wrap (CVE-2026-145930)?

Dirty Wrap is a flaw in **kTLS**, the part of the Linux kernel that handles TLS encryption for programs. A program can hand its TLS to the kernel and then feed it data, either by copying bytes in or by *splicing* file pages straight into the connection. Because of a cursor the kernel trusts but does not re-check, a carefully arranged `send()` after a `splice()` writes into the wrong place: **the page cache of a file the program only opened for reading**.

The page cache is the in-memory copy of a file that every program on the machine reads and runs from. So an unprivileged program can rewrite the cached copy of a root-owned binary such as `/bin/su`, then run it to get a root shell.

| Detail | Value |
|---|---|
| CVE | CVE-2026-145930 |
| Nickname | Dirty Wrap |
| Component | Linux kernel, `net/tls` (kTLS) |
| Type | Local privilege escalation (unprivileged user → root) |
| CVSS 3.1 | 7.8 (High); Red Hat rates it Important |
| Affected | Every kernel from v4.20 (2018) to the fix in v7.4-rc6; backported code makes RHEL 8's 4.18 kernel affected too |
| Fixed upstream | v7.4-rc6, and stable 6.1.195, 6.6.165, 6.12.122, 6.18.68, 7.3.9 (December 14, 2026) |
| In the wild | No known exploitation; not on CISA KEV. Public exploit available |

A key property: the change is **in memory only**. The file on disk is never touched, so a reboot or `echo 3 > /proc/sys/vm/drop_caches` restores the original binary. That also means disk-based integrity checks won't notice the change on their own.

## Why this matters on OpenPanel

Every OpenPanel user gets a Linux user on the host and runs their websites in **rootless containers** under it. Containers isolate files, processes and networks, but they all **share the host kernel**, so a kernel bug can be reached from inside a container just as well as from the host.

Dirty Wrap only works once the `tls` kernel module is loaded. On a plain server an unprivileged user often can't load it, which is why some advisories (CloudLinux among them) list **Ubuntu 26.04 as not exploitable on a default install**.

**That reasoning does not hold on an OpenPanel server.** Rootless containers work through user namespaces, and a process inside one can open its own user namespace (`unshare -Urn`), where it becomes "root" and gains `NET_ADMIN` *inside that namespace*. That is enough to ask the host to bring up a bonded interface, which pulls in the `tls` module, which loads it on the host, which arms Dirty Wrap.

We confirmed this on our own test server (Ubuntu 26.04, vulnerable kernel): from the account's standard `php-fpm` container, as the unprivileged `www-data` user, **with no added capabilities on the container**, `tls` loaded on the host. So any of these is enough to take over an unpatched OpenPanel server:

- a PHP script uploaded through a hacked WordPress plugin,
- a user with SSH or terminal access,
- a Node.js, Python or other app an account runs.

## How to check whether your server is affected

### 1. Is your kernel vulnerable?

Compare the running kernel with the first fixed version for your distribution:

```bash
uname -r
```

- **Debian 12**: fixed in `6.1.195-1` (DLA-4991-1). **Debian 13**: fixed in `6.12.122-1`.
- **Ubuntu**: no fix published yet at the time of writing. A running kernel older than the stable fixes above is vulnerable.
- **AlmaLinux / Rocky / RHEL / CloudLinux 8, 9 and 10**: vulnerable, no distro kernel yet; KernelCare is shipping livepatches ahead of the vendors.
- **RHEL 7, CentOS 7 and older**: not affected (no kTLS).

### 2. Is the vulnerable module loaded right now?

```bash
lsmod | grep -w tls
```

Empty output means it isn't loaded *at this moment*. On an OpenPanel server that is **not** a clean bill of health, because an account can make the host load it (see above). Treat the server as affected unless the kernel is fixed or the module is blocked.

### 3. Is the block in place?

After OpenPanel 2.0.36, this file should exist:

```bash
cat /etc/modprobe.d/90-openpanel-cve-2026-145930.conf
```

It should contain `install tls /bin/false`. Confirm the module can't be loaded even as root:

```bash
modprobe tls; lsmod | grep -w tls
```

The `modprobe` should fail and `grep` should print nothing.

### 4. Does any account's container already have `NET_ADMIN`?

A container that is given `NET_ADMIN` or runs privileged can load the module directly, without the user-namespace trick. OpenPanel doesn't add those to account containers, but if you have customized a `docker-compose.yml`, check:

```bash
grep -rnE 'NET_ADMIN|SYS_MODULE|privileged:\s*true|cap_add:' /home/*/docker-compose.yml
```

Any match means that container can load `tls` on the host outright, so the mitigation below matters even more there.

## What OpenPanel 2.0.36 does

The 2.0.36 update, and every new install from 2.0.36 on, writes this file and applies it right away, without a reboot:

```ini title="/etc/modprobe.d/90-openpanel-cve-2026-145930.conf"
# OpenPanel: CVE-2026-145930 (Dirty Wrap) mitigation, stops the vulnerable kTLS module from loading.
# Remove this file and reboot once the server runs a kernel with the fix.
install tls /bin/false
```

`install tls /bin/false` tells the kernel to run `/bin/false` instead of loading the module, so every attempt to load `tls` fails. If the module is already loaded and nothing is using it, the update unloads it too.

A few things to know:

- **This is a mitigation, not a fix.** It closes the exploit's only route into the kernel's TLS code. The patched kernel is the only real fix.
- **Servers that use network bonding are left alone.** The `bonding` module depends on `tls`, so blocking `tls` would break a bonded interface after the next reboot. On such a server the update skips the file and tells you to install the fixed kernel instead.
- **kTLS offload is disabled** for programs that use it (some nginx, HAProxy or OpenSSL setups). OpenPanel doesn't use it, and on a normal hosting server nothing does. If you rely on it, update the kernel instead of applying the block.
- The file is only written if it doesn't exist yet, so your own version is kept.

### Install OpenPanel 2.0.36

If autopatch is enabled (OpenAdmin > Settings > Updates), 2.0.36 installs on its own. To install it right away:

```bash
opencli update --force
```

### Apply it by hand

If you can't update yet, it's the same file the update writes, so 2.0.36 will leave it alone. **Skip this on a server that uses network bonding.**

```bash
echo "install tls /bin/false" > /etc/modprobe.d/90-openpanel-cve-2026-145930.conf
modprobe -r bonding tls 2>/dev/null
lsmod | grep -w tls   # should print nothing
```

A plain `blacklist tls` is **not** enough, because the `bonding` module pulls `tls` in and `blacklist` doesn't stop that.

## Install the fixed kernel

The block is temporary. Once your OS ships a fixed kernel, install it, remove the file and reboot:

```bash
# Debian / Ubuntu
apt update && apt full-upgrade -y

# AlmaLinux / Rocky / RHEL
dnf upgrade -y kernel\*

rm -f /etc/modprobe.d/90-openpanel-cve-2026-145930.conf
reboot
```

A new kernel is only used after a reboot. To compare the running kernel with the newest installed one:

```bash
uname -r
ls /boot/vmlinuz-* | sort -V | tail -1
```

If you use KernelCare, check whether the livepatch is applied:

```bash
kcarectl --patch-info | grep CVE-2026-145930
```

## Frequently asked questions

### Is Dirty Wrap remotely exploitable?

No. An attacker has to already be able to run code on the machine. The danger is a shared server, a hacked website that can run code, or anyone with SSH or terminal access.

### Can an attacker undo the page-cache change?

The change is only in memory. A reboot or `echo 3 > /proc/sys/vm/drop_caches` restores the original binary from disk. But a livepatch or mitigation applied *after* an attack doesn't undo a change already made, so if you think a server was hit before it was patched, reboot it.

### Does disabling user namespaces fix it?

Not reliably, and on OpenPanel it would break every account's rootless containers, so **we don't do it**. On servers that load `tls` on their own, restricting user namespaces doesn't help anyway. Blocking the module is the mitigation that works without taking the panel down.

### Is OpenPanel itself vulnerable?

The bug is in the Linux kernel, not in OpenPanel. OpenPanel's job here is to apply the mitigation on every server and to keep rootless containers, which accounts need, working while it does.

## Summary

- **CVE-2026-145930 (Dirty Wrap)** lets any local user become root on almost every Linux kernel since 2018, by overwriting the in-memory copy of a read-only file such as `/bin/su`.
- On an OpenPanel server it is reachable from a **rootless container** through a user namespace, so one hacked site is enough, even on Ubuntu 26.04 where a plain user can't load the module.
- **OpenPanel 2.0.36** blocks the vulnerable `tls` module from loading (`install tls /bin/false`), skips servers that use network bonding, and does the same on new installs.
- The real fix is the patched kernel plus a reboot. Install it as soon as your OS releases it (Debian 12 and 13 already have it), then remove the file.

For the previous kernel bug, see [Use-After-Rebirth](/blog/linux-kernel-use-after-rebirth-openpanel).
