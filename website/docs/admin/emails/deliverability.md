---
sidebar_position: 6
---

# Email deliverability

Email Deliverability shows which domains need DNS changes so their emails don't end up in spam.

Use **Emails > Email deliverability** to access it. It needs the [DNS module](/docs/admin/settings/modules/#dns), without it no records are looked up.

![Email Deliverability page with the number of domains that need DNS changes and the DKIM, SPF, DMARC and overall status of every domain](/img/openadmin-screenshots/emails/deliverability-list.png#gh-light-mode-only)
![Email Deliverability page with the number of domains that need DNS changes and the DKIM, SPF, DMARC and overall status of every domain](/img/openadmin-screenshots/emails/deliverability-list_dark.png#gh-dark-mode-only)

Every domain on the server is checked the same way as on the user's own **Emails > Email deliverability** page in OpenPanel. The header shows how many domains need changes.

| Record | OK when |
|---|---|
| **DKIM** | The `mail._domainkey` TXT record matches the DKIM key the mail server generated for the domain. **Mismatch** means a different key is published. **Not verified** means a record is published, but the server has no key for the domain to compare it with. |
| **SPF** | The domain's SPF record allows the owner's dedicated IP address, or the server's IP when the user has none. **Wrong IP** means an SPF record exists but doesn't include that address. |
| **DMARC** | A `_dmarc` TXT record exists. |

**No answer** means DNS didn't answer in time, so it isn't known if the record exists.

**Status** is **Good** when all three are OK and **Needs changes** when a record is missing or wrong. It's **Not verified** when nothing is wrong but a record couldn't be compared or DNS didn't answer. Click **Edit DNS** to open the domain in the [DNS Zone Editor](/docs/admin/domains/dns).

When the PTR record (reverse DNS) of the server's IP is missing or wrong, a notification says so and what it should be when you open the page. The check is in the [Security center](/docs/admin/security/center).

The page shows 100 domains at a time. Search by domain or owner, filter by status, or click a column name to sort by it. All three work on all domains, not only the ones on the open page.

Only the domains on the open page are looked up while it opens, for up to 2 seconds. The rest are checked in the background and show **Checking** until their first result is in, reload the page to see them. Results are kept for 5 minutes. Click **Check again** to look them up right away, for example after changing a DNS zone.

## Domain details

Click a domain to see the record that is published now and the one it should be, ready to copy into the DNS zone.

![Details of a domain with the current and expected DKIM, SPF and DMARC records](/img/openadmin-screenshots/emails/deliverability-details.png#gh-light-mode-only)
![Details of a domain with the current and expected DKIM, SPF and DMARC records](/img/openadmin-screenshots/emails/deliverability-details_dark.png#gh-dark-mode-only)

The expected SPF and DMARC records come from the server's DNS zone template. A domain without email has no DKIM key yet, so there is no expected DKIM record for it.

## Resellers

Resellers can open Email Deliverability too, and only see the domains of their own users.

:::info
Emails are only available on [OpenPanel Enterprise edition](/enterprise)
:::
