---
sidebar_position: 8
sidebar_label: "Rspamd"
description: "Turn the Rspamd spam filter on or off in OpenAdmin, open its web interface without a password or an open port, and see how it learns from the Junk folder for each user."
---

# Rspamd spam filter

[Rspamd](https://rspamd.com/) gives every incoming email a spam score and decides whether it goes to the inbox, to Junk or gets rejected. The **Emails > Rspamd** page shows whether it's on, and opens its web interface inside OpenAdmin.

:::info
Emails are only available on [OpenPanel Enterprise edition](/enterprise)
:::

![Rspamd page in OpenAdmin with the status, the Turn off button and Rspamd's web interface](/img/openadmin-screenshots/emails/rspamd-page.png#gh-light-mode-only)
![Rspamd page in OpenAdmin with the status, the Turn off button and Rspamd's web interface](/img/openadmin-screenshots/emails/rspamd-page_dark.png#gh-dark-mode-only)

## Turn it on or off

Rspamd is on for mail servers installed from December 28, 2026. On older ones it stays as it was, also after the update, click **Turn on Rspamd** when you want it.

The mail server restarts, which usually takes less than a minute. Other servers try again, so mail sent to you meanwhile arrives a bit later.

The mail server starts once there is at least one email account, and Rspamd with it. Until then the page says that there are no accounts yet.

Rspamd does the job of a few other services, so they are switched together:

| Service | With Rspamd on | With Rspamd off |
|---|---|---|
| Rspamd, learning from Junk | On | Off |
| SpamAssassin | Off | Stays off, turn it on in [Settings](/docs/admin/emails/settings/#enable-services) if you want it |
| Amavis | Off, Rspamd talks to ClamAV itself | On |
| OpenDMARC, SPF check | Off, Rspamd checks both | On |
| OpenDKIM | Stays as it is, it signs outgoing email | Stays as it is |

You can turn on [ClamAV](/docs/admin/emails/settings/#enable-services) together with Rspamd to scan attachments for viruses.

## What happens with spam

| Score | What happens |
|---|---|
| Under 6 | Delivered to the inbox |
| 6 to 11 | Marked as spam and moved to **Junk** |
| 11 and more | Rejected, the sender gets an error |

To see why an email got its score, open **History** and click the message. Each rule that matched is listed with its points. The limits are under **Configuration**.

![History in Rspamd's web interface with the action and score of each email](/img/openadmin-screenshots/emails/rspamd-history.png#gh-light-mode-only)
![History in Rspamd's web interface with the action and score of each email](/img/openadmin-screenshots/emails/rspamd-history_dark.png#gh-dark-mode-only)

A common reason for a high score is a sender without a reverse DNS record, with a failed SPF check, or with a DMARC policy that tells others to reject its mail. Those have to be fixed on the sender's side.

## Learning from the Junk folder {#learning}

When a user moves an email to **Junk**, in webmail or in an app on IMAP, Rspamd learns that it's spam. When they move one out of Junk, it learns that it's a normal email.

Learning is separate for each OpenPanel user. All domains and mailboxes of one user share what they learned, and it never changes the score of another user's email. What one customer calls spam can be a newsletter another customer wants.

- It starts to count once a user has 50 spam and 50 normal emails learned. Until then the other rules decide.
- Clearly normal emails, and those rejected with a score of 12 or more, are learned automatically. Users rarely move mail out of Junk, so there wouldn't be enough normal ones otherwise.
- Deleting an email, or moving it to another folder, teaches nothing.
- With POP3 there is no Junk folder on the server, so there's nothing to learn from.

The table **Bayesian statistics** on the **Status** tab shows how many emails were learned and for how many users.

If Rspamd was already on before 2.1.2, learning from Junk stays as it was set. Turn Rspamd off and on again to enable it. What it had learned for the whole server isn't used anymore, since every user starts with their own.

## Access and password

The interface has no address of its own. OpenAdmin opens it for administrators who are logged in, over the same HTTPS connection, and logs in to Rspamd with a password it generates. Resellers can't open it.

Port `11334` listens on the server itself only. The 2.1.2 update removes it from the open ports in CSF if you had it there.

If you have your own password in `/usr/local/mail/openmail/docker-data/dms/config/rspamd/override.d/worker-controller.inc`, OpenAdmin uses that one. When it's saved as a hash, OpenAdmin can't read it and Rspamd asks for it when you open the page.

## Several servers {#servers}

On the master of a [multi-server setup](/docs/admin/multi-server/), the interface shows all servers that have Rspamd on. Status, throughput and history are added together, and the list next to the logo picks one server.

The other servers are reached through the master, so you don't open any port between them for this.

- **Turn on** and **Turn off** change the server you're on. Choose other servers in the **Apply only on this server** menu to change them too.
- Each server learns from its own users.

## Your own settings

Files in `/usr/local/mail/openmail/docker-data/dms/config/rspamd/override.d/` are copied into Rspamd each time the mail server starts, and stay after updates. For example, `actions.conf` changes the limits:

```
add_header = 7;
reject = 15;
```

Restart the mail server to apply them:

```bash
opencli email-server restart
```

See also: [Email settings](/docs/admin/emails/settings/) · [Why emails go to spam](/docs/articles/email/why-emails-go-to-spam/) · [Rspamd documentation](https://docs.rspamd.com/)
