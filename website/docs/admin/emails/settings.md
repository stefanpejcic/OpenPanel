---
sidebar_position: 4
---

# Email settings

The Email Settings section allows you to configure various parameters for the MailServer stack to ensure efficient and secure email management. 


:::info
Emails are only available on [OpenPanel Enterprise edition](/enterprise)
:::


## MailServer status

The status of the Mail Server service is displayed at the top of the page, where administrators can start, stop, or restart the service as needed.

If the mail server is running but the Emails module is disabled, a warning links to [Modules](/docs/admin/settings/modules), since users can't manage email in OpenPanel until it's enabled.

![MailServer Status section with the running status and the Start, Restart and Stop buttons](/img/openadmin-screenshots/emails/settings-status.png#gh-light-mode-only)
![MailServer Status section with the running status and the Start, Restart and Stop buttons](/img/openadmin-screenshots/emails/settings-status_dark.png#gh-dark-mode-only)


## Accounts

Displays the total number of email accounts currently active on the server. This includes all accounts across all domains configured on the system.

![Accounts section with the total number of email accounts on the server](/img/openadmin-screenshots/emails/settings-accounts.png#gh-light-mode-only)
![Accounts section with the total number of email accounts on the server](/img/openadmin-screenshots/emails/settings-accounts_dark.png#gh-dark-mode-only)

## Webmail

- Status - displays current webmail service status
- Current Software - displays current selected client
- Webmail client - the webmail your users get: **[Golub](https://golubmail.com/)** (the default) or **Roundcube**. Servers that had Roundcube before OpenPanel 2.2 keep it until you switch. Pick one and click **Save client**.
- Webmail domain - Configure domain to be used for webmail service. Webmail will be available on this domain and /webmail on every user domain will redirect to this domain.

Only one webmail client runs at a time. Both use port 8080 behind the same webmail domain, so switching swaps the webmail container and leaves the mail server running. It takes a few seconds, or a few minutes the first time you pick Golub because its image is pulled then. The choice is kept as `WEBMAIL_CLIENT` in the mail server's env file, so restarting the mail server brings back the same client.

Golub shows the brand name, logos and favicon from [Settings > OpenPanel > Branding](/docs/admin/settings/openpanel/#branding).

Users open either client from **Emails > Webmail** in OpenPanel without typing a password, and you can open an account's webmail from the [Email accounts](/docs/admin/emails/emails) page the same way.

The webmail domain needs a DNS A record that points at the server. While it has none, the settings page shows a warning and those webmail links open `http://<server IP>:8080` instead, so webmail keeps working. They switch to the domain within a minute of the record showing up. The `/webmail` path on user domains is a plain redirect and still goes to the domain.

Port 8080 is closed in CSF once the webmail domain works over `https://`, and opened again when webmail has no domain. To reach it from your own IP address anyway, add the address to `csf.allow`.

The same switch from the terminal:

```bash
opencli email-webmail client golub
```

See [`opencli email-webmail`](/docs/opencli/email/#webmail).

If webmail isn't running but email accounts exist, a warning links to [Service Status](/docs/admin/services/status) to start it, since users can't read their mail in the browser until then.

![Webmail section with the webmail status, client dropdown and webmail domain](/img/openadmin-screenshots/emails/settings-webmail.png#gh-light-mode-only)
![Webmail section with the webmail status, client dropdown and webmail domain](/img/openadmin-screenshots/emails/settings-webmail_dark.png#gh-dark-mode-only)

## Mail hostnames per domain {#mail-hostnames-per-domain}

Mail apps of a domain can connect to `mail.<domain>` instead of the server hostname, without a certificate name mismatch in Thunderbird, Outlook or iOS Mail. The mailserver serves each `mail.<domain>` its own certificate by SNI, clients that don't send SNI still get the hostname certificate.

There is nothing to turn on, `opencli email-sni` handles it every 4 hours and when a domain is added or deleted:

- A domain gets `mail.<domain>` and `webmail.<domain>` in Caddy once `mail.<domain>` resolves to this server on public DNS (the default DNS zone already has both as CNAME records). Caddy issues and renews the certificates, `webmail.<domain>` also opens webmail. At most 20 new domains are added per run because of Let's Encrypt order limits.
- Once the certificate is issued, Dovecot and Postfix serve it for `mail.<domain>` on ports 25, 143, 465, 587 and 993. They are reloaded, not restarted, and only when a certificate changed.
- **Connect devices** in OpenPanel and OpenAdmin and the Thunderbird, Outlook and Apple configuration files show `mail.<domain>` when the mailserver serves its certificate and the domain's MX points to this server, otherwise the server hostname as before.

This needs TLS on the mailserver, so a [server hostname](/docs/admin/settings/general/) with an SSL certificate. To set it up right away instead of waiting for the next run, or to see the state of each domain:

```bash
opencli email-sni sync
opencli email-sni list
```

## Storage

Configure where email data (mailboxes) is stored on disk.

- **Email storage location** – Choose between:
  - **Docker volume (legacy)** – emails are stored in each user's home directory, e.g. `/home/<username>/docket-data/volumes/<username>_mail_data/_data/<domain>/<email>/`. This is **not recommended**, since adding or removing a domain will require the mail server to restart.
  - **Custom path** – store all mailboxes under a single custom path on the host, e.g. `/var/mail/`.
- **Custom path** – Only shown when *custom path* is selected. Example values: `/var/mail/`, `/email`, `/storage`.

The storage location is locked (cannot be changed) once email accounts already exist. Click **Save storage** to apply the change.

![Storage section with the email storage location](/img/openadmin-screenshots/emails/settings-storage.png#gh-light-mode-only)
![Storage section with the email storage location](/img/openadmin-screenshots/emails/settings-storage_dark.png#gh-dark-mode-only)

## Services {#enable-services}

Administrators can set and configure different services based on their needs.

![Services section with toggles for the mail server services](/img/openadmin-screenshots/emails/settings-services.png#gh-light-mode-only)
![Services section with toggles for the mail server services](/img/openadmin-screenshots/emails/settings-services_dark.png#gh-dark-mode-only)

Configure services for the MailServer stack:

| Service                                | Description                                                                 |
|----------------------------------------|-----------------------------------------------------------------------------|
| **Postfwd**                             | Postfwd policy weight daemon used for Postfix policy/rate checks.            |
| **Amavis**                             | Amavis content filter (used for ClamAV & SpamAssassin).                      |
| **DNS block lists**                    | Enables DNS block lists in Postscreen.                                       |
| **Rspamd**                              | Spam filter that learns from the Junk folder, see [Rspamd](/docs/admin/emails/rspamd/). |
| **SpamAssassin**                        | Analyzes incoming mail and assigns a spam score.                            |
| **MTA-STS**                            | Enables MTA-STS support for outbound mail.                                  |
| **OpenDKIM service**                   | Enables the OpenDKIM service for email signing.                             |
| **OpenDMARC service**                  | Enables the OpenDMARC service for email domain-based message authentication. |
| **POP3**                               | Enables the POP3 service for email retrieval.                               |
| **IMAP**                               | Enables the IMAP service for email retrieval.                               |
| **ClamAV**                             | Enables the ClamAV antivirus service.                                       |
| **fail2ban**                           | Enables the fail2ban service to ban IPs based on suspicious activity.       |
| **Only SMTP**                          | If enabled, only the Postfix service is started, and users cannot receive incoming email. |
| **Sender Rewriting Scheme**            | Enables the Sender Rewriting Scheme, needed for email forwarding (see [postsrsd](https://github.com/roehling/postsrsd/blob/main/README.rst) for explanation). |
| **Spoof protection**                   | Mailboxes can send only as their own address or an alias that delivers to them, see [Spoof protection](#spoof-protection). |


Changes to this service will interrupt current email traffic and restart the mailserver.

A warning is shown as you toggle the services:

- **Postfwd** off: the hourly email limits set on plans and in [Domain Limits](/docs/admin/emails/domain-limits) aren't enforced, so domains and users can send any number of emails.
- **Spoof protection** off: any mailbox can send emails as any address, also on domains of other users.
- **Only SMTP** on: receiving email won't work, since IMAP and POP3 are disabled.
- **Rspamd**, **Amavis** and **ClamAV** all off: incoming mail isn't checked for spam or viruses, so enabling at least one of them is recommended.

To use Rspamd, turn it on from the [Rspamd](/docs/admin/emails/rspamd/) page. It also turns off the services that do the same job.

### Spoof protection {#spoof-protection}

With spoof protection on, a mailbox that logs in to send mail can use only these sender addresses:

- its own address
- an alias that delivers to it, or any address of a domain whose [default address](/docs/panel/emails/default_address) is that mailbox

Everything else is refused with `553 5.7.1 Sender address rejected: not owned by user`, including other addresses on the same domain and `name+tag@example.com`. Webmail works as before.

It is on for mail servers installed with OpenPanel 2.0.38 or newer. Updating doesn't turn it on for mail servers that are already installed, because websites that log in with one mailbox and send as another address would stop sending. Before you turn it on there, make sure websites send as the mailbox they log in with, or add the sender address as an alias of that mailbox.

## Relay hosts

The **Relay hosts** feature allows you to configure an SMTP relay service (also known as a relay host or smarthost) for relaying (forwarding) outbound email on behalf of third parties. This service does not manage mail domains but helps in routing emails through an external SMTP server.

![Relay Hosts section for sending mail through an external relay](/img/openadmin-screenshots/emails/settings-relay.png#gh-light-mode-only)
![Relay Hosts section for sending mail through an external relay](/img/openadmin-screenshots/emails/settings-relay_dark.png#gh-dark-mode-only)

This feature is useful for organizations that need to route their outgoing email traffic through a trusted third-party service or SMTP server for better deliverability and security.

The following parameters are used to configure the relay host settings:

- **DEFAULT_RELAY_HOST**  
  Default relay host for outgoing emails. This should match the **RELAY_HOST**.
  - Example: `mail.example.com`

- **RELAY_HOST**  
  The SMTP relay host that all outbound emails will be routed through.
  - Example: `mail.example.com`

- **RELAY_PORT**  
  The port to be used for connecting to the SMTP relay host.
  - Example: `25`

- **RELAY_USER (optional)**  
  The username for authenticating with the relay host. If this is set, secure connections will be required for outbound mail traffic.
  - Example: `relay_user`

- **RELAY_PASSWORD**  
  The password for authenticating with the relay host, used alongside the **RELAY_USER**.
  - Example: `relay_password`

When both **RELAY_USER** and **RELAY_PASSWORD** are configured, all outbound mail traffic will require a secure connection and the credentials will be mandatory.

Once configured, click the **Save relay** button to apply the settings and begin routing outbound emails through the specified relay host.

See also: [Port 25 blocked? Use an SMTP relay](/docs/articles/email/port-25-blocked-smtp-relay/) · [Why emails go to spam](/docs/articles/email/why-emails-go-to-spam/)
