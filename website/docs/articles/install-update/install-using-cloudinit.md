---
sidebar_label: "Installing OpenPanel via Cloud-Init"
---

# How to Install OpenPanel with Cloud-Init (User Data)

Use the following **cloud-init YAML** configuration to automatically install OpenPanel on your server during first boot:

```yaml
#cloud-config
packages:
  - curl
  - lsb-release
  - gnupg

runcmd:
  - curl -fsSL https://openpanel.org/ | bash
```

To pass [installation flags](/install), add them after `bash -s --`, for example `curl -fsSL https://openpanel.org/ | bash -s -- --username=admin`.

:::note AlmaLinux, Rocky Linux and CentOS
If the running kernel is older than the newest installed one, the installer needs a reboot to load the kernel modules ([#745](https://github.com/stefanpejcic/OpenPanel/issues/745)). It asks whether to reboot, and without a terminal to answer it stops. Update the kernel and reboot before installing, or reboot when it stops and run the install again.
:::

