---
sidebar_position: 5
---

# SSH access

*OpenAdmin > Server > SSH Access* allows Administrators to view and modify current server SSH configuration. The current SSH service status (active/inactive) is shown in the top-right of the page.

![SSH Access page with the port, root login and authentication settings and the menu of its sections](/img/openadmin-screenshots/advanced/ssh-basic.png#gh-light-mode-only)
![SSH Access page with the port, root login and authentication settings and the menu of its sections](/img/openadmin-screenshots/advanced/ssh-basic_dark.png#gh-dark-mode-only)

The settings and the config file are on one page with one **Save** button. The menu on the left jumps to a section.

### Port, root login and authentication

You can change:

- **SSH port** - current SSH port
- **Permit root login** - allow login for *root* user: yes, no, or only with a key (`PermitRootLogin`)
- **Password authentication** - enable usage of passwords for ssh (`PasswordAuthentication`)
- **Public key authentication** - enable usage of ssh keys (`PubkeyAuthentication`)

Click **Save** to apply. Only these lines of the config file are changed, the rest stays as it is.

A recommendation is shown as you change the values:

- **SSH port** 22: the default port is the first one bots try, so block it in the [firewall](/docs/admin/security/firewall) and allow it only for the IPs admins connect from, or move SSH to another port.
- **Password authentication** on: turn it off once public key authentication is on, so passwords can't be brute-forced. If there are no authorized keys yet, add yours first or you'll be locked out.
- **Public key authentication** off: enable it, since key logins can't be brute-forced like passwords.

### Authorized keys

This section is only shown when **Public key authentication** is enabled. Here you can view current authorized ssh keys, remove them, or add a new key.

### Config file

Here you can edit the raw SSH configuration file: `/etc/ssh/sshd_config`

![Config file section of the SSH Access page with the sshd_config editor](/img/openadmin-screenshots/advanced/ssh-advanced.png#gh-light-mode-only)
![Config file section of the SSH Access page with the sshd_config editor](/img/openadmin-screenshots/advanced/ssh-advanced_dark.png#gh-dark-mode-only)

- The fields above and their lines in the file follow each other: change one and the other changes too.
- The file is checked before SSH restarts. If `sshd` refuses it, nothing is changed, the error is shown and what you typed stays on the page.
- If the file was changed on the server while the page was open, for example from the terminal, it isn't replaced. You can load the new one, or save again to replace it with yours.
- Values from the file also go to `/etc/ssh/sshd_config.d/00-openadmin.conf` when the server uses that directory, because SSH reads it first.
