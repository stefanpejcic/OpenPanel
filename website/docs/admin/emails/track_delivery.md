---
sidebar_position: 7
---

# Track delivery

Track delivery shows sent and received emails of every user, and what happened to each one. Use it when a customer says an email did not arrive.

Use **Emails > Track delivery** to access it.

The page needs the [`email_track`](/docs/admin/settings/modules/#email-track) module, which is not turned on by default. While it is off, a message at the top says so and no new emails are saved.

## Find an email

Search by an address, message ID or server answer, and filter by user, direction, time and status. The list shows 50 emails at a time, choose up to 500 under **Per page** at the bottom.

| Status | Meaning |
|---|---|
| **Delivered** | The mail server of the recipient accepted the email |
| **Waiting** | The other server did not accept the email yet, it is sent again automatically |
| **Not delivered** | The other server refused the email, or it could not be delivered for days |
| **Rejected** | The mail server refused the email before accepting it, for example when the address does not exist or the hourly limit is reached |
| **Blocked** | The spam and virus filter stopped the email |

**Direction** is *Sent*, *Received*, or *Internal* for emails between two mailboxes of the same user. Click a user to open the account.

## See why an email was not delivered

Click **Details** to see the reason in plain words when it is a known one, every step with the exact answer of the other mail server, the mailbox that sent the email, and for received emails the address and folder it was delivered to.

The subject and content of emails are not saved.

## How long emails are kept

Emails are kept for 10 days. To change it, enter the number of days next to **Keep emails for** and click **Save**. It is the same as:

```bash
opencli config update email_track_days <DAYS>
```

Older emails are deleted within a minute after the number is lowered. Read more in [How to change how long Track delivery keeps emails](/docs/articles/email/track-delivery-history/).

## Resellers

Resellers can open Track delivery too, and only see the emails of their own users. They can't change how long emails are kept.

:::info
Emails are only available on [OpenPanel Enterprise edition](/enterprise)
:::
