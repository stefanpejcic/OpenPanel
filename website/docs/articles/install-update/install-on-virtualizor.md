---
sidebar_label: "Installing OpenPanel on Virtualizor"
---

# How to Install OpenPanel on Virtualizor VPS

To add OpenPanel to your Virtualizor server as an additional control panel available for your users to install:

1. Log in to your server:
   * as root via SSH, or
   * as a user with sudo privileges and type `sudo -i`.

2. Copy and paste the following command into the terminal:
```bash
bash <(curl -sSL https://raw.githubusercontent.com/stefanpejcic/OpenPanel-Virtualizor/refs/heads/main/INSTALL.sh)
```

:::warning KVM only
OpenPanel needs a full virtual machine, so offer it on **KVM** plans. On OpenVZ and LXC containers the installer stops with `Running inside a container is not supported.`
:::
