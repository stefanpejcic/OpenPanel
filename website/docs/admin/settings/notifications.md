---
sidebar_position: 7
---

# Notifications

Configure OpenAdmin notifications and Email alerts settings.

Resellers have a shorter page here, with a contact email and their own alerts. See [Reseller notifications](/docs/admin/accounts/resellers#reseller-notifications).

<Tabs>
  <TabItem value="openadmin-notifications-view" label="With OpenAdmin" default>

  To view or edit current notification settings, go to **Settings > Notifications** or click the 'Edit Settings' button on the Notification page.
  
  ![Email section with the address for notifications and daily usage reports](/img/openadmin-screenshots/settings/notifications-email.png#gh-light-mode-only)
  ![Email section with the address for notifications and daily usage reports](/img/openadmin-screenshots/settings/notifications-email_dark.png#gh-dark-mode-only)

  </TabItem>
  <TabItem value="CLI-notifications-view" label="With OpenCLI">

To view notification settings, run:

```bash
opencli admin notifications get <OPTION>
```

Example:

```bash
# opencli admin notifications get reboot
yes
```

To update notification settings, run:

```bash
opencli admin notifications update <OPTION> <NEW-VALUE>
```

Example:

```bash
opencli admin notifications update load 10
Updated load to 10
```

  </TabItem>
</Tabs>

---

## Pause notifications

Temporarily silence email and webhook alerts without changing any of the settings below, useful during planned maintenance so a batch of expected service restarts doesn't flood your inbox.

The control lives on the **Notifications** page itself above the list, not here. Click **Pause notifications** and pick a duration: 10 minutes, 30 minutes, 1 hour, 6 hours, or 1 day. While paused, the button shows "Paused until \<time\>, resume" and ends the pause when you click it.

Pausing only skips the email/webhook sends, notifications still get logged and show up on the Notifications page as usual, and the pause always expires on its own even if you never click resume.

Under the hood this writes a timestamp to a flag file (`/tmp/openpanel_notifications_paused`) that `opencli sentinel` checks before sending any alert. See [`GET/POST /api/notifications/pause`](/docs/admin/settings/api) and [`POST /api/notifications/resume`](/docs/admin/settings/api) to control it via the API.

---

## Email

Configure email address to be used for receiving system notifications and alerts.

Enter your email address in the **Email address** field. Leave it empty to disable email alerts.

To send alerts to more than one person, click **+** below the field to add another address, and **−** next to an address to remove it. Every address gets the same email. They're stored comma separated, so with `opencli config update email` or the API use `admin@example.com,ops@example.com`. If the mail server rejects one of the addresses, the email is still sent to the rest and the rejected address is skipped.

If email address is set, daily usage report will be sent to the address, schedule is configurable from 'Server > Scheduled Actions'.

![report example](/img/admin/daily_report.png)


---

## Webhooks {#webhook}

Send notifications to one or more webhook URLs (Discord, Slack or any other service that accepts a JSON POST).

- Each webhook has its own field. Once a field has a URL, a **+** button shows below it to add another one.
- Click **−** next to a field to remove that webhook (the first field can't be removed, leave it empty to disable webhooks).
- Click **Test** next to a field to send a test notification to that URL right away, even before saving. The result is shown under the field, with the error or HTTP status if the webhook didn't accept it.

Every alert is sent to all of the webhooks. Only `http://` and `https://` URLs are accepted.

![Webhooks section with the webhook URL field](/img/openadmin-screenshots/settings/notifications-webhook.png#gh-light-mode-only)
![Webhooks section with the webhook URL field](/img/openadmin-screenshots/settings/notifications-webhook_dark.png#gh-dark-mode-only)

---

## Services

Receive notifications when services are down or unresponsive. Services are checked every 5 minutes.

![Services section with a toggle per monitored service](/img/openadmin-screenshots/settings/notifications-services.png#gh-light-mode-only)
![Services section with a toggle per monitored service](/img/openadmin-screenshots/settings/notifications-services_dark.png#gh-dark-mode-only)

- **OpenPanel:** Notification if OpenPanel UI fails, or the services it logs users in and opens their files with (`openpanel-broker` and `openpanel-fsagent`). Sentinel starts them again first.
- **OpenAdmin:** Notification if OpenAdmin UI fails.
- **Caddy:** Notification if webserver is not responding.
- **MySQL:** Notification if database is unreachable.
- **phpMyAdmin:** Notification if phpMyAdmin is down and users can't open their databases.
- **Podman:** Notification if Podman service is down.
- **BIND9:** Notification if DNS service is down or unresponsive.
- **Sentinel Firewall:** Notification if Sentinel (CSF) is disabled.

When a service is turned off but should be monitored, a recommendation is shown under it: the core services (OpenPanel, OpenAdmin, Caddy, MySQL, Podman), BIND9 when the DNS module is enabled, and Sentinel Firewall when CSF is installed. A note is also shown when BIND9 is on but the DNS module is disabled, or Sentinel Firewall is on but CSF isn't installed. For phpMyAdmin, the recommendation shows when the phpMyAdmin module is enabled, and a note when it's disabled.

Services in the `services` option of `notifications.ini` that have no switch on this page, for example ones added with `opencli admin notifications update services`, stay monitored when the page is saved.

---

## Resource usage

Get alerts when resource usage exceeds thresholds (checked every 5 minutes):

* **Load average** - recommended at least 2× the number of CPU cores (max 100). No email is sent when only accounts at their own CPU limit raise the load and the server has free CPU, that is only listed on the **Notifications** page.
* **CPU %** - recommended 85-95%.
* **RAM %** - recommended 85-95%, cache isn't counted as used.
* **Disk Usage %** - recommended 85-95% of the `/` disk, leaving at least 5 GB (or 10% on small disks) when the alert fires.
* **Swap %** - recommended 40-80%, above it Sentinel clears swap if there's enough free RAM. Skipped on servers without swap.

Under each field the recommended value is calculated for your server (CPU cores, RAM, disk and swap size), and a warning is shown when the value is set too low (alerts on normal usage) or, for disk, too high to react in time.

![Resource Usage section with the load, CPU, memory, disk and swap thresholds](/img/openadmin-screenshots/settings/notifications-thresholds.png#gh-light-mode-only)
![Resource Usage section with the load, CPU, memory, disk and swap thresholds](/img/openadmin-screenshots/settings/notifications-thresholds_dark.png#gh-dark-mode-only)

---

## Server actions

Receive notifications when specific server-level actions are detected:

* **Server reboot:** Triggered when the server is restarted.
* **Unusual traffic or SYN flood:** Fires when suspicious traffic or DDoS attacks are detected. When enabled, an additional **Website traffic** section appears where you can set the **Max total connections** and **Max connections per IP** thresholds (on ports 80/443) that trigger the notification.

  Under each field the highest value recorded by Sentinel (it saves the number of connections every 5 minutes, for up to 30 days) is shown with a recommended limit of 2× that peak, at least 500 total and 50 per IP. Click **Use** to fill it in. A warning shows if the limit is at or below the recorded peak, since you'd have been alerted then. Recommendations show once there are domains on the server and Sentinel has collected at least 24 hours of data.
* **Visitors blocked by rate limit:** Checked every 6 hours, fires when visitors to a domain got **429 Too Many Requests** from the [request rate limits](/docs/admin/domains/ratelimit/). The notification lists each domain with how many requests were blocked and the IP blocked the most. Under each domain, **View blocked requests** opens its access log with only the blocked requests, and **Edit limit** opens its [rate limit](/docs/admin/domains/ratelimit/#change-a-domain). Users who turned on **Visitors blocked by rate limit** on their [Notifications](/docs/panel/account/notifications/#visitors-blocked-by-rate-limit) page also get an email about their own domains. Off by default.
* **Out of Memory (OOM) errors:** Checks journal logs for system services and user processes killed by OOM in the last 24 hours.
* **Disk problems (SMART):** Only on dedicated servers, checked once an hour. Fires when a disk reports that it's failing, has bad or unreadable sectors, is almost worn out, too hot, stops answering or disappears. When this is off, **Server > Resource usage** still shows the health of the disks. See [Disk health](/docs/opencli/sentinel#disk-health).
* **DNS issue detected:** Triggered when the panel domain or nameservers are misconfigured or not resolving to this server. Disable if using external nameservers or a Cloudflare proxy.
* **OpenAdmin login from new IP:** Triggered when the OpenAdmin panel is accessed from an unrecognized IP address. An email or webhook is sent for every new IP, while **Notifications** keeps the unread ones of the same administrator in one entry with all the addresses.
* **SSH login from new IP:** Triggered when root SSH access is detected from an unknown IP address. Every new IP is sent by email or webhook and added to the same unread notification. The IP can be added to the [Login whitelist](#login-whitelist) below.
* **New update available:** Triggered when a new version of OpenPanel is available for update.
* **Blocked outgoing mail on port 25:** Only checked while [SMTP restrictions](/docs/admin/security/smtp-restrictions/) are enabled. Fires when an account tried to connect straight to other mail servers, which is how malware on a hacked website sends spam. The notification lists each account with the number of blocked attempts, and every detection is also written to `/var/log/openpanel/admin/smtp_block.log`. See [Blocked outgoing mail](/docs/opencli/sentinel/#blocked-outgoing-mail).

![Server actions section with toggles for reboot, OOM, DNS and other server events](/img/openadmin-screenshots/settings/notifications-server.png#gh-light-mode-only)
![Server actions section with toggles for reboot, OOM, DNS and other server events](/img/openadmin-screenshots/settings/notifications-server_dark.png#gh-dark-mode-only)

---

## Mail queue

Receive a notification when too many emails are waiting to be sent. A sudden big queue usually means a stolen mailbox password or a website form abused by spammers.

* **Emails waiting:** the number of queued emails that triggers the notification, 500 by default. Set it lower on a small server. `0` turns the check off.
* **Hold the top sender's mail:** on by default. When one account on this server has sent at least half of that number, its queued emails are put on hold until you release or delete them in **Emails > Email queue**.

See [Mail queue](/docs/opencli/sentinel/#mail-queue) for what the check does.

---

## User actions

Get notified whenever an action occurs in the admin or user panels.

Actions are grouped into **OpenAdmin**, **Web Firewall**, **Users**, **FTP**, **Domains**, **ImunifyAV** and **Backups**. Each group shows how many are on and has **All on** / **All off** buttons to toggle the whole group at once.

![User actions section with toggles for account and domain change notifications](/img/openadmin-screenshots/settings/notifications-users.png#gh-light-mode-only)
![User actions section with toggles for account and domain change notifications](/img/openadmin-screenshots/settings/notifications-users_dark.png#gh-dark-mode-only)

- OpenAdmin enabled/disabled
- API access enabled/disabled
- Admin account created
- Reseller account created
- Admin password changed
- Admin/Reseller renamed
- Admin/Reseller suspended
- Admin/Reseller unsuspended
- WAF enabled/disabled for a domain
- WAF enabled/disabled on the server
- User added
- User deleted
- User suspended/unsuspended
- User email changed
- User IP changed
- User password changed
- User renamed
- User transferred
- FTP account created
- FTP account deleted
- FTP account password change
- Domain added
- Domain deleted
- Domain suspended/unsuspended
- SSL type changed
- HSTS enabled/disabled
- ImunifyAV scan started/finished
- Backup failed (the scheduled `opencli docker-backup` run failed for one or more users)

---

## Login whitelist

IP addresses or CIDR ranges you trust, one per line. They are used for:

- **SSH and OpenAdmin logins:** a login from these addresses doesn't send a notification.
- **CrowdSec:** if [CrowdSec](/docs/admin/security/crowdsec/) is installed, it never blocks them, for example after a few failed SSH logins. A change reaches CrowdSec in a few seconds, and an address you remove from the list can be blocked again.

Only add addresses you trust, because attacks from them aren't blocked by CrowdSec either. Sentinel Firewall (CSF) has its own allow list and can still block them.

Below the list, your current IP and the IPs that logged into OpenAdmin before (from `/var/log/openpanel/admin/login.log`, with the usernames and the last login date) are suggested. Click one to add it to the list. IPs already covered by the list aren't suggested.

![Login whitelist section with the allowed IP addresses](/img/openadmin-screenshots/settings/notifications-ssh.png#gh-light-mode-only)
![Login whitelist section with the allowed IP addresses](/img/openadmin-screenshots/settings/notifications-ssh_dark.png#gh-dark-mode-only)

---

## SMTP settings

No SMTP server is configured by default, email notifications will **not** be sent until you set one up here.

![SMTP section with the mail server settings and the Test SMTP connection button](/img/openadmin-screenshots/settings/notifications-smtp.png#gh-light-mode-only)
![SMTP section with the mail server settings and the Test SMTP connection button](/img/openadmin-screenshots/settings/notifications-smtp_dark.png#gh-dark-mode-only)

To configure an SMTP server for email delivery, configure the following:

<Tabs>
  <TabItem value="openadmin-notifications-smtp" label="With OpenAdmin" default>
    Set server port, TLS or SSL, Username and Password to use for authentication.
  </TabItem>
  <TabItem value="CLI-notifications-smtp" label="With OpenCLI">

Configure each value via `opencli config update` commands, for example:

```bash
opencli config update mail_server example.net
```

```bash
opencli config update mail_port 465
```

```bash
opencli config update mail_use_tls False
```

```bash
opencli config update mail_use_ssl True
```

```bash
opencli config update mail_username user@example.net
```

```bash
opencli config update mail_password strongpassword123
```

```bash
opencli config update mail_default_sender user@example.net
```

  </TabItem>
</Tabs>
