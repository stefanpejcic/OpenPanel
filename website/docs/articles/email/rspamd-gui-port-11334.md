---
sidebar_label: "Rspamd web interface"
description: "Open the Rspamd web interface from OpenAdmin over HTTPS, without opening port 11334 or setting a password."
---

# How to open the Rspamd web interface

[Rspamd](https://rspamd.com/) is the spam filter of the mail server in [OpenPanel Enterprise edition](/enterprise/). Its web interface shows statistics, the score of every email and the rules behind it.

1. Go to **OpenAdmin > Emails > Rspamd**.
2. If Rspamd is off, click **Turn on Rspamd** and wait for the mail server to restart.
3. The interface opens on the same page, you don't need a separate login.

![Rspamd's web interface inside OpenAdmin](/img/openadmin-screenshots/emails/rspamd-page.png#gh-light-mode-only)
![Rspamd's web interface inside OpenAdmin](/img/openadmin-screenshots/emails/rspamd-page_dark.png#gh-dark-mode-only)

The [Rspamd page in the documentation](/docs/admin/emails/rspamd/) explains the scores, how it [learns from the Junk folder](/docs/admin/emails/rspamd/#learning) for each user, and how to change its settings.

## Port 11334

Before OpenPanel 2.1.2 the interface was opened at `http://<server IP>:11334`, with a port you had to open in the firewall and a password you had to set. From 2.1.2:

- the port listens on the server itself only and `http://<server IP>:11334` doesn't work anymore
- the update removes `11334` from the open ports in CSF
- a password that was set inside the container isn't needed, OpenAdmin has its own

To reach the interface without OpenAdmin, for example from a script, use an SSH tunnel:

```bash
ssh -L 11334:127.0.0.1:11334 root@<server IP>
```

Then open `http://127.0.0.1:11334`. The password is in `/usr/local/mail/openmail/docker-data/dms/config/rspamd/override.d/worker-controller.inc`.
