---
sidebar_position: 6
---

# Email Deliverability

Checks the live DNS records for your domains against the SPF, DKIM, and DMARC records OpenPanel expects, and shows whether email sent from each domain is likely to be trusted by recipient mail servers.

The page needs the DNS feature. If your administrator turned it off, records aren't checked and the page says so.

## Overview

Go to **OpenPanel > Email > Deliverability** to see a table of all your domains with a status badge for each record:

| Column | Description |
|---|---|
| **Domain** | The domain being checked |
| **SPF** | Status of the domain's SPF TXT record |
| **DKIM** | Status of the `mail._domainkey` DKIM TXT record |
| **DMARC** | Status of the `_dmarc` DMARC TXT record |
| **Options** | **Details** button, opens the full record comparison for that domain |

![Email Deliverability overview listing domains with the status of their email DNS records](/img/openpanel-screenshots/emails/deliverability_list-list.png#gh-light-mode-only)
![Email Deliverability overview listing domains with the status of their email DNS records](/img/openpanel-screenshots/emails/deliverability_list-list_dark.png#gh-dark-mode-only)

Records are checked live via DNS lookup, so each row briefly shows "Checking..." before the status badge loads. Domains whose DNS is hosted elsewhere are marked **DNS at another provider**: the records have to be added at that provider.

### Status badges

| Badge | Meaning |
|---|---|
| **OK** | The record is published and matches what OpenPanel expects |
| **Missing** | No matching TXT record was found |
| **Mismatch** | A DKIM record was found, but its value does not match the key generated for this server |
| **Wrong IP** | An SPF record was found, but it does not include this server's IP address |
| **Not verified** | A DKIM record was found, but the server has no key for this domain to compare it with |

## Viewing record details

![Email Deliverability details for a domain comparing the current and expected SPF, DKIM and DMARC records](/img/openpanel-screenshots/emails/deliverability-page.png#gh-light-mode-only)
![Email Deliverability details for a domain comparing the current and expected SPF, DKIM and DMARC records](/img/openpanel-screenshots/emails/deliverability-page_dark.png#gh-dark-mode-only)

Click **Details** next to a domain to see, for each of SPF, DKIM, and DMARC:

- **Current**: the value currently published in DNS for that record (or "Not found" if none exists)
- **Expected**: the value OpenPanel expects, based on this server's configuration

The page also says whether this server hosts the domain's DNS and publishes the records from its DNS zone, or whether the DNS is hosted at another provider, where you have to add the records yourself.

Below them, **Incoming mail (MX)** shows the domain's MX records and whether mail sent to the domain arrives on **This server** or **Another server**. It is only information, not a check: receiving mail at an outside provider is a normal setup and doesn't affect mail sent from this server.

Use this comparison to update your DNS zone so that the current value matches the expected one.

If the mail server has no DKIM key for the domain yet, a **Generate DKIM key** button appears under the DKIM row. It creates the key, adds the record to the DNS zone when this server hosts it, and reloads the page with the record to publish. The button is not shown for a domain that already has a key.

---

For a full deliverability checklist, including reverse DNS and blocklists, see [Why Do My Emails Go to Spam?](/docs/articles/email/why-emails-go-to-spam/)
