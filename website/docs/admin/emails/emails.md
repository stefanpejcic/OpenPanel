---
sidebar_position: 1
---

# Email accounts

The Emails > Accounts page provides an overview of all email accounts managed through OpenPanel.

Use this interface to review usage, access webmail, and manage individual or multiple email accounts.

![Emails page listing email accounts with their quota usage, webmail button and actions menu](/img/openadmin-screenshots/emails/emails-list.png#gh-light-mode-only)
![Emails page listing email accounts with their quota usage, webmail button and actions menu](/img/openadmin-screenshots/emails/emails-list_dark.png#gh-dark-mode-only)

The table includes the following information:

- **Email** – The full email address of the account.
- **Quota** – The storage limit assigned to the account, together with a usage progress bar.
- **Webmail** – A quick-access button to log in directly to the webmail interface for that account.
- **Actions** – A per-row menu with:
  - **Change password** – set a new password for the mailbox.
  - **Set quota** – set or remove the mailbox storage quota.
  - **Restrictions** – shows whether the account can send and receive mail, with a button to block or allow each.
  - **Fix permissions** – set the owner of the mailbox to the user its domain is on, see [Mailboxes with the wrong owner](#wrong-owner).
  - **Delete account** – remove the mailbox. The stored emails stay on the server unless **Also permanently delete all stored emails** is checked in the confirmation.

![Actions menu of an email account with Change password, Set quota, Restrictions and Delete account](/img/openadmin-screenshots/emails/emails-menu.png#gh-light-mode-only)
![Actions menu of an email account with Change password, Set quota, Restrictions and Delete account](/img/openadmin-screenshots/emails/emails-menu_dark.png#gh-dark-mode-only)

A search box is also available to filter the list by email address.

## Mailboxes without an account

When an email account is deleted without its emails, the emails stay on the server and come back if the same address is created again. The page header shows how many such mailboxes there are next to the number of email accounts, for example *2 emails hosted on this server. 5 mailboxes without an account*.

Click the link to open the list with each mailbox's user, size and last change. Select the mailboxes and click **Delete stored emails**, then confirm, to delete their emails permanently and free the space. Only administrators see this list, resellers don't.

## Mailboxes with the wrong owner {#wrong-owner}

A mailbox has to belong to the user its domain is on. When it doesn't, for example after files were copied by hand, email to it can be delayed and then returned to the sender.

The page header shows how many such mailboxes there are, next to the number of email accounts. Click the number to see which ones and why, or **Fix all** to correct them. The emails stay as they are. It runs in the background and is listed in [Server > Tasks](/docs/admin/advanced/tasks/).

Mailboxes are checked once a day, and sooner after accounts are added, when you open the page. If the check can't be done, administrators see why in the header and it's tried again after 10 minutes. Resellers see and fix only the mailboxes of their own users. In the terminal use [`opencli email-quotas`](/docs/opencli/email/#fix-mail-permissions).

## Add an email account

Click **Add email** in the page header to open the form:

- **Email**: the part before the @, and the domain picked from the domains on the server. The domain's owner is shown below it.
- **Password**: type one, or click **Generate** for a random one and **Show** to see it.
- **Storage quota**: the mailbox size in KiB, MiB, GiB or TiB, 0 for unlimited.
- **Send welcome email**: sends the new mailbox a welcome message.

![Add Email form with the username, a domain picked from the existing domains, its owner, the password with Generate and Show, the storage quota and Send welcome email](/img/openadmin-screenshots/emails/emails-add.png#gh-light-mode-only)
![Add Email form with the username, a domain picked from the existing domains, its owner, the password with Generate and Show, the storage quota and Send welcome email](/img/openadmin-screenshots/emails/emails-add_dark.png#gh-dark-mode-only)

Click **Add email** to create it. The account is created the same way as when the user adds it in OpenPanel, with `opencli email-setup email add`, and the quota is set right after. The mail server has to be running.

## Bulk actions

Tick the checkbox of one or more email accounts, or the checkbox in the table header to select all email accounts shown by the current search. A bar appears at the bottom of the page with the number selected, a **Clear** link and these actions:

![Two email accounts selected with the bulk actions bar offering Change password, Set quota, Remove quota, Restrict sending, Restrict receiving, Allow sending, Allow receiving and Delete](/img/openadmin-screenshots/emails/emails-bulk.png#gh-light-mode-only)
![Two email accounts selected with the bulk actions bar offering Change password, Set quota, Remove quota, Restrict sending, Restrict receiving, Allow sending, Allow receiving and Delete](/img/openadmin-screenshots/emails/emails-bulk_dark.png#gh-dark-mode-only)

| Action | What it does |
|---|---|
| **Change password** | Sets the password you enter for all selected accounts. |
| **Set quota** | Sets the mailbox quota you enter, a number with K, M, G or T like `512M` or `2G`. |
| **Fix permissions** | Sets the owner of the selected mailboxes to the user their domain is on, in the background. |
| **Remove quota** | Removes the mailbox quota limit. |
| **Restrict sending** | Blocks the selected accounts from sending mail. |
| **Restrict receiving** | Blocks the selected accounts from receiving mail. |
| **Allow sending** | Removes the sending restriction. |
| **Allow receiving** | Removes the receiving restriction. |
| **Delete** | Deletes the selected accounts. Check **Also permanently delete all stored emails** to delete their emails too, otherwise the emails are kept. |

Click an action, confirm it, and it runs on the selected email accounts one after another. When it's done the page reloads with a notice listing the email accounts it worked for, or which ones failed and why.

This section is useful for monitoring email resource usage and offering users easy access to their inbox.

Outgoing/incoming mail that is queued but not yet delivered can be reviewed separately on the **Queue** page (*Emails > Queue*), where messages can be retried or deleted individually, in bulk, or all at once.

:::info
Emails are only available on [OpenPanel Enterprise edition](/enterprise)
:::
