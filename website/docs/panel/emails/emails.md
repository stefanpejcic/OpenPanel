---
sidebar_position: 1
---

# Email Accounts

If the **Emails** module is enabled on the server and your user account has access, you'll see a table listing all current email accounts, the total number of accounts, a search bar, and an option to add a new account.

![Email Accounts page listing mailboxes with their storage usage and the Webmail, Manage and Connect Devices buttons](/img/openpanel-screenshots/emails/emails-list.png#gh-light-mode-only)
![Email Accounts page listing mailboxes with their storage usage and the Webmail, Manage and Connect Devices buttons](/img/openpanel-screenshots/emails/emails-list_dark.png#gh-dark-mode-only)

- The total number of email accounts is displayed at the top left.  
- A search bar is available on the top right for quick filtering, next to a **Status** filter: **All**, **Suspended**, **Has filter** (accounts with an email filter) or **Near quota** (more than 80% of the mailbox quota used).
- **Sent this hour**, on the right of the same row, shows how many emails your account sent out of the hourly limit of your plan, and when the count resets. See [Hourly limit](#hourly-limit).

From this interface, you can view all your email accounts and their details:

* **Account @ domain**: the full email address
* **Storage used**: quota usage with a percentage indicator (unit depends on the mailbox's allocated quota: KiB, MiB, GiB, or TiB)
* **Options**: buttons for Webmail, Manage, and Connect Devices

---

## Hourly limit {#hourly-limit}

Your hosting plan can limit how many emails you send per hour. **Sent this hour** on the Emails page shows the current count, for example `42 / 100`, with a bar that turns yellow at 80% and red once the limit is reached.

- Each recipient counts as one email, so a message to 5 addresses counts as 5.
- All mailboxes and domains on your account share the limit. If the administrator set a separate limit for one of your domains, it's shown in its own row.
- Once the limit is reached new emails are rejected until the count resets, the time left is shown next to the bar.
- **no hourly limit** means you can send any number of emails. If nothing is shown, the count isn't available on the server.

The count can be up to 20 seconds old. The same number is on the dashboard as [Emails this hour](/docs/panel/dashboard/#plan-usage).

---

## Create Email

To create a new email account, click the **New email** button.

![Create an Email form with the domain, username, password and storage quota fields](/img/openpanel-screenshots/emails/new-form.png#gh-light-mode-only)
![Create an Email form with the domain, username, password and storage quota fields](/img/openpanel-screenshots/emails/new-form_dark.png#gh-dark-mode-only)

---

## Webmail

Clicking the **Webmail** link autologins you into an email address and opens the RoundCube Webmail client in a new tab.

![Webmail, Manage and Connect Devices buttons in the row of an email account](/img/openpanel-screenshots/emails/emails-buttons.png#gh-light-mode-only)
![Webmail, Manage and Connect Devices buttons in the row of an email account](/img/openpanel-screenshots/emails/emails-buttons_dark.png#gh-dark-mode-only)

---

## Manage

Clicking **Manage** for an account opens the **Edit email account** screen where you can:

- Change the account password (**Generate password** creates a strong one)  
- Change the allocated storage space, in the unit you pick, up to the maximum your plan allows (`0` is unlimited)  
- **Allow** or **Suspend** receiving incoming mail and sending outgoing mail
- **Delete** the account

Click **Update email settings** to save the changes.

### Incoming mail on another server

When a domain has email accounts here but its MX records point to another mail server, or it has no MX record, the Email Accounts page shows a message with the current MX records. Mail sent to the domain is delivered there, not to the accounts on this server.

That is normal if you use another email service, for example when this server only sends mail from a `no-reply@` address. Leave the MX records as they are in that case. Change them to `mail.<your-domain>` only if you want to receive mail on this server; the message also says when `mail.<your-domain>` needs an A record pointing to the server, without a proxy.

The message shows once a week per domain, and again right away when the MX records change.

![Edit Email account page with storage quota, incoming and outgoing mail toggles and a password field](/img/openpanel-screenshots/emails/edit-form.png#gh-light-mode-only)
![Edit Email account page with storage quota, incoming and outgoing mail toggles and a password field](/img/openpanel-screenshots/emails/edit-form_dark.png#gh-dark-mode-only)

---

## Bulk Actions

Tick the checkbox of one or more accounts, or the checkbox in the table header to select every account shown by the current search. A bar appears at the bottom of the page with the number selected, a **Clear** link and these actions:

![Two email accounts selected with the bulk actions bar offering suspend and unsuspend of incoming and outgoing email, Change quota, Change password and Delete](/img/openpanel-screenshots/emails/emails-bulk.png#gh-light-mode-only)
![Two email accounts selected with the bulk actions bar offering suspend and unsuspend of incoming and outgoing email, Change quota, Change password and Delete](/img/openpanel-screenshots/emails/emails-bulk_dark.png#gh-dark-mode-only)

| Action | What it does |
|---|---|
| **Suspend incoming** | Stops the selected accounts from receiving emails. |
| **Unsuspend incoming** | Lets them receive emails again. |
| **Suspend outgoing** | Stops the selected accounts from sending emails. |
| **Unsuspend outgoing** | Lets them send emails again. |
| **Change quota** | Sets the mailbox size in GB, `0` is unlimited. It can't be more than your plan allows. |
| **Change password** | Sets the same new password on the selected accounts. |
| **Export** | Downloads a CSV with the selected accounts, see [Export](#export). |
| **Delete** | Deletes the selected accounts. Check **Also permanently delete all stored emails** to delete their emails too, otherwise the emails are kept. |

**Export** downloads the file right away. For the other actions, click one, confirm it, and it runs on the selected accounts one after another. When it's done the page reloads with a notice listing the accounts it worked for, or which ones failed and why.

## Export

When the **Export** feature (`email_export`) is enabled on your plan, you can download `mailboxes-<username>.csv` with the `email`, `password` (always empty) and `quota` columns, for example to import the accounts on another server:

- for some accounts, tick them on the Emails page and click **Export** in the bar at the bottom
- for every account, tick the checkbox in the table header first, or use the **Export** tool in the Email section of the dashboard's [Tools](/docs/panel/dashboard/#tools) view

## Connect Devices

Click **Connect devices** to view the email server settings for that account.

The server is `mail.<your-domain>` when the mail server has its own certificate for that name and the domain's MX record points to this server. Otherwise it's the server hostname, which works the same: both are the same mail server.

![Connect Devices page with the username, incoming and outgoing servers and the IMAP and SMTP ports](/img/openpanel-screenshots/emails/connect-page.png#gh-light-mode-only)
![Connect Devices page with the username, incoming and outgoing servers and the IMAP and SMTP ports](/img/openpanel-screenshots/emails/connect-page_dark.png#gh-dark-mode-only)

Specific guides on how to set an email client using a specific device or service:

- [How to setup email on iPhone](/docs/articles/email/how-to-setup-email-on-iphone)
- [How to setup email on Android](/docs/articles/email/how-to-setup-email-on-android)
- [How to setup email on Apple Mail app](/docs/articles/email/how-to-setup-email-on-apple-mail-app)
- [How to setup email on Thunderbird](/docs/articles/email/how-to-setup-email-on-thunderbird)
- [How to setup email on Outlook 365 desktop app](/docs/articles/email/how-to-setup-email-on-outlook-365-desktop-app)
- [How to setup email on Gmail using desktop / browser](/docs/articles/email/how-to-setup-email-in-gmail)
