---
sidebar_label: "Split Delivery with Google Workspace"
description: "Use one domain with both Google Workspace and OpenPanel mailboxes: send email from local mailboxes to Google addresses on the same domain with a Postfix transport map."
---

# How to Use Google Workspace and OpenPanel Mailboxes on the Same Domain

With **split delivery**, some mailboxes of a domain are in Google Workspace and others are on your OpenPanel server. The MX record points to Google, and Google passes emails for the local mailboxes to your server.

One direction needs a change on the server. When a local mailbox writes to a Google address on the same domain, the mail server treats the domain as its own, doesn't find that mailbox and returns the email:

```
550 5.1.1 <anna@example.com> User doesn't exist: anna@example.com
```

The solution is a list of the Google addresses that Postfix sends to Google. Local mailboxes and other domains are delivered as before.

There is no option for this in OpenAdmin. You need [OpenPanel Enterprise](/enterprise/), root access to the server and an open outgoing port 25, see [Port 25 blocked](/docs/articles/email/port-25-blocked-smtp-relay/).

## Example

| Address | Mailbox |
|---|---|
| `anna@example.com` | Google Workspace |
| `mark@example.com` | Google Workspace |
| `shop@example.com` | OpenPanel |

## 1. Send Emails for Local Mailboxes from Google to OpenPanel

Skip this step if Google already delivers to your OpenPanel mailboxes.

Create the local mailboxes in **OpenPanel > Emails**, then set up split delivery in the Google Admin console: add your server as a mail host and a routing rule for the local addresses. Follow [Google's guide for split delivery](https://support.google.com/a/answer/2685650).

## 2. List the Google Addresses

On the server, create `/usr/local/mail/openmail/docker-data/dms/config/postfix-split.cf` with one line for each address that is in Google Workspace:

```
anna@example.com smtp:[smtp.google.com]:25
mark@example.com smtp:[smtp.google.com]:25
```

- Include Google groups and aliases too.
- Don't add the local mailboxes. An address on this list is always sent to Google.

## 3. Turn the List On

Add this line to `postfix-main.cf` in the same folder. Keep the lines that are already there:

```
transport_maps = texthash:/tmp/docker-mailserver/postfix-split.cf
```

`/tmp/docker-mailserver/` is that folder as the mail server sees it. If the file already has a `transport_maps` line, add the new value to it after a comma, Postfix uses only the last line.

Then apply it without stopping the mail server:

```bash
podman exec openadmin_mailserver postconf -e 'transport_maps = texthash:/tmp/docker-mailserver/postfix-split.cf'
podman exec openadmin_mailserver postfix reload
```

:::info
`podman restart openadmin_mailserver` is not enough, `postfix-main.cf` is read only when the container is created.
:::

## 4. Test It

Check where Postfix sends an address:

```bash
podman exec openadmin_mailserver postmap -q anna@example.com texthash:/tmp/docker-mailserver/postfix-split.cf
```

It should print `smtp:[smtp.google.com]:25`, and nothing for a local mailbox.

Send an email from a local mailbox to a Google address, then look at the log:

```bash
podman exec openadmin_mailserver grep 'to=<anna@example.com>' /var/log/mail/mail.log | tail -1
```

The line should have `relay=smtp.google.com` and `status=sent`.

## When Addresses Change

| Change | What to do |
|---|---|
| New mailbox in OpenPanel | Nothing |
| New address in Google Workspace | Add it to `postfix-split.cf` and run `podman exec openadmin_mailserver postfix reload` |
| Mailbox moved from Google to OpenPanel | Create it in OpenPanel, remove it from the list and run the same command |

Both files are outside the container, so they stay when the mail server is recreated.

## If Google Marks These Emails as Spam

The emails come from your server, but the sender is your own domain. Check that:

- the [SPF record](/docs/articles/email/why-emails-go-to-spam/) of the domain includes both Google and your server
- the [DKIM key](/docs/articles/email/how-to-setup-dkim-for-mailserver/) of your server is published in DNS. Google Workspace has its own key with another selector, keep both
- the server's IP address has a [PTR record](/docs/articles/email/reverse-dns-ptr-record/)
