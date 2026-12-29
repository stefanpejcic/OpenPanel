---
sidebar_position: 2
---

# Create New Account

To create a new email account, go to **Email > Accounts** and click **New email**.

![Create an Email form with the domain, username, password and storage quota fields](/img/openpanel-screenshots/emails/new-form.png#gh-light-mode-only)
![Create an Email form with the domain, username, password and storage quota fields](/img/openpanel-screenshots/emails/new-form_dark.png#gh-dark-mode-only)

Fill in the form:

| Field | Description |
|---|---|
| **Domain** | Select the domain for the account |
| **Username** | The local part of the address (e.g. `info` → `info@yourdomain.com`) |
| **Password** | A password is auto-generated on page load. Click **Generate password** to generate a new one, or type your own. The strength indicator shows if the password is weak, medium, or strong |
| **Storage quota** | Maximum mailbox size. Set to `0` for unlimited. Unit can be KiB, MiB, GiB, or TiB |

Tick **Send a welcome email with instructions to set up a mail client** to send the new account a message with its mail client settings.

Click **Create email** when done.

Notes:
- Username can only contain letters, numbers, and the characters `.` `_` `%` `+` `-`.
- Password must be between 8 and 30 characters.
- If a maximum quota is set by your hosting plan, you cannot exceed it.
