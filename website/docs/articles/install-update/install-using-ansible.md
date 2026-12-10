---
sidebar_label: "Installing OpenPanel via Ansible"
---

# How to Install OpenPanel with Ansible

Use the following **Ansible playbook** to install OpenPanel on one or more target machines:

```yaml
---
- name: Install OpenPanel on target machine
  hosts: all
  become: true
  vars:
    # Customize installation flags as needed. Full list: https://openpanel.com/install
    openpanel_install_flags: "--username=admin --password=super123"

  tasks:
    - name: Download and run OpenPanel installer
      shell: |
        curl -sSL https://openpanel.org | bash -s -- {{ openpanel_install_flags }}
      args:
        executable: /bin/bash
```

Save this as `install-openpanel.yml` and run:

```bash
ansible-playbook -i inventory install-openpanel.yml
```

This will automatically install OpenPanel on all machines in your inventory.

:::note AlmaLinux, Rocky Linux and CentOS
If the running kernel is older than the newest installed one, the installer needs a reboot to load the kernel modules ([#745](https://github.com/stefanpejcic/OpenPanel/issues/745)). It asks whether to reboot, and without a terminal to answer it stops. Update the kernel and reboot before installing, or reboot when it stops and run the install again.
:::

