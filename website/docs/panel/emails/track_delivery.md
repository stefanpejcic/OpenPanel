---
sidebar_position: 7
---

# Track Delivery

Shows every email your account sent and received, and what happened to it. Use it when someone says an email did not arrive.

Go to **OpenPanel > Email > Track delivery**. The page is available when your hosting provider enables it.

New emails show up within a minute. They are kept for 10 days unless your provider set another number, the page shows how many. Only addresses, times and server answers are saved, not the subject or content.

## Find an email

Search by an address, or filter by direction, time and status. The page shows 50 emails at a time, choose up to 500 under **Per page** at the bottom of the list.

| Status | Meaning |
|---|---|
| **Delivered** | The mail server of the recipient accepted the email. It can still end up in their spam folder |
| **Waiting** | The other server did not accept the email yet, it is sent again automatically |
| **Not delivered** | The other server refused the email, or it could not be delivered for days |
| **Rejected** | Our mail server refused the email before accepting it, for example when the address does not exist or the hourly limit is reached |
| **Blocked** | The spam and virus filter stopped the email |

**Direction** is *Sent*, *Received*, or *Internal* for emails between two mailboxes of your account.

## See why an email was not delivered

Click an email to open its details:

- the reason in plain words, when it is a known one
- every step, with the exact answer of the other mail server
- the mailbox that sent it, and for received emails the address and folder it was delivered to

Received emails that were rejected are listed too, so you can see if an email was sent to a mistyped address or if its sender is on a blocklist.

## Common reasons

| Reason | What to do |
|---|---|
| The address does not exist | Check it for typing mistakes |
| The mailbox is full | Ask the recipient to free some space, or raise the [quota](/docs/panel/emails/) if it is your mailbox |
| The hourly limit is reached | Wait until it resets, see [Hourly limit](/docs/panel/emails/#hourly-limit) |
| The mailbox may not send as this address | Send as the mailbox itself, or add an [alias](/docs/panel/emails/aliases/) that delivers to it |
| SPF, DKIM or DMARC was not accepted | Check the records on the [Deliverability](/docs/panel/emails/email_deliverability/) page |
| A website did not log in | [Set up SMTP](/docs/articles/email/connect-to-local-mail-server-from-websites/) with a mailbox and its password |
