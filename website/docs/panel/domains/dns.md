---
description: "Edit DNS records in OpenPanel: add A, AAAA, CNAME, MX and TXT records for your domains with the DNS Zone Editor."
sidebar_position: 3
---

# DNS

![DNS zone editor listing A, MX, CNAME and TXT records with Edit and Delete buttons](/img/openpanel-screenshots/domains/dns-list.png#gh-light-mode-only)
![DNS zone editor listing A, MX, CNAME and TXT records with Edit and Delete buttons](/img/openpanel-screenshots/domains/dns-list_dark.png#gh-dark-mode-only)


The DNS Zone Editor enables you to manage and edit Domain Name System (DNS) zone files, which are essential for mapping domain names to IP addresses and handling various DNS records such as A, CNAME, MX, and TXT records.

On the main **DNS zone editor** page (**Domains > DNS zone editor**), a **DNS summary** shows your zones, records and record types and your nameservers with a copy button. Click **Edit zone** next to a domain to view and modify its records.

## Edit record

To modify an existing record, click on the **Edit** button next to it. This will make the row editable, allowing you to save changes by clicking the **Save** button or discard them by selecting the **Cancel** button.

Records of a type your administrator hasn't [allowed](/docs/admin/settings/openpanel/#dns-record-types) have no **Edit** button. They keep working and you can still delete them.

![A DNS record row in edit mode with editable fields and the Save and Cancel buttons](/img/openpanel-screenshots/domains/dns_sections-edit.png#gh-light-mode-only)
![A DNS record row in edit mode with editable fields and the Save and Cancel buttons](/img/openpanel-screenshots/domains/dns_sections-edit_dark.png#gh-dark-mode-only)

## Create record

To create a new DNS record, click on the **New record** button.

This will add a new row at the top of the table where you can enter the record.

![New Record row added at the top of the DNS table with the record type, name, TTL and value fields](/img/openpanel-screenshots/domains/dns_sections-create.png#gh-light-mode-only)
![New Record row added at the top of the DNS table with the record type, name, TTL and value fields](/img/openpanel-screenshots/domains/dns_sections-create_dark.png#gh-dark-mode-only)

The _Type_ list shows the record types your server administrator allows, set in [OpenAdmin > Settings > OpenPanel](/docs/admin/settings/openpanel/#dns-record-types). By default these are `A`, `AAAA`, `CAA`, `CNAME`, `MX`, `SRV`, `TLSA` and `TXT`. An administrator can also allow `HTTPS`, `SVCB`, `NS`, `SSHFP`, `URI` and a `DMARC` helper.

| Type | Value example | Note |
|---|---|---|
| `HTTPS` | `1 . alpn="h2,h3"` | |
| `SVCB` | `1 svc.example.com. port=8443` | |
| `NS` | `ns1.example.net` | For a subdomain only, not for the domain itself. |
| `SSHFP` | `4 2 <fingerprint>` | Algorithm, fingerprint type, then the fingerprint. |
| `URI` | `10 1 https://example.com/` | |
| `DMARC` | Filled in for you | Pick a policy and an optional email for reports. It's saved as a `TXT` record on `_dmarc`, and a name can only have one. |

For a `TLSA` record, click **Generate from existing SSL cert** to fill in the hash of the domain's current certificate. Let's Encrypt certificates are renewed with a new key, so the record goes stale after the next renewal: click **Regenerate** then, or whenever you replace a custom certificate.

A record the DNS server can't load is refused with the reason, and the zone stays as it was.

## Delete record

To remove an existing DNS record, click the **Delete** button next to it. The button text will change to **Confirm**, and on the second click, it will permanently delete the record.

![Delete button of a DNS record turned into a Confirm button after the first click](/img/openpanel-screenshots/domains/dns_sections-delete.png#gh-light-mode-only)
![Delete button of a DNS record turned into a Confirm button after the first click](/img/openpanel-screenshots/domains/dns_sections-delete_dark.png#gh-dark-mode-only)

## Bulk Actions

Tick the checkbox of one or more records, or the checkbox in the table header to select every record shown by the current search. A bar appears at the bottom of the page with the number selected, a **Clear** link and these actions:

![Two DNS records selected with the bulk actions bar offering Update TTL and Delete](/img/openpanel-screenshots/domains/dns-bulk.png#gh-light-mode-only)
![Two DNS records selected with the bulk actions bar offering Update TTL and Delete](/img/openpanel-screenshots/domains/dns-bulk_dark.png#gh-dark-mode-only)

| Action | What it does |
|---|---|
| **Update TTL** | Sets the TTL, in seconds (at least 60), of the selected records. |
| **Delete** | Deletes the selected records. |

All selected records are changed in one edit of the zone file, then the zone is reloaded once. If the zone changed since you opened the page, reload it and select the records again.

Click an action, confirm it, and it runs on the selected records one after another. When it's done the page reloads with a notice listing the records it worked for, or which ones failed and why.

## Export Zone
To export a DNS zone, open the **More actions** menu (⋮) next to **New record** and click **Export zone**. The zone file will be downloaded immediately.

![DNS Zone Editor menu with the Edit DNS File, Export Zone and Reset options](/img/openpanel-screenshots/domains/dns_sections-toolbar.png#gh-light-mode-only)
![DNS Zone Editor menu with the Edit DNS File, Export Zone and Reset options](/img/openpanel-screenshots/domains/dns_sections-toolbar_dark.png#gh-dark-mode-only)

## Reset Zone

Click **Reset Zone** in the **More actions** menu and confirm with **Reset Zone**. Resetting the zone will delete all existing records and create a default DNS zone, as if the domain had just been added again.

![Reset Zone panel asking for confirmation before the DNS zone is restored to its default records](/img/openpanel-screenshots/domains/dns_sections-reset.png#gh-light-mode-only)
![Reset Zone panel asking for confirmation before the DNS zone is restored to its default records](/img/openpanel-screenshots/domains/dns_sections-reset_dark.png#gh-dark-mode-only)

## Advanced Editor

The Advanced Editor (**Edit DNS file** in the **More actions** menu) allows direct editing of the DNS zone file, including adding custom records or comments. It can also be used to import a DNS zone by pasting content from another server. **Edit as table** goes back to the records table, and **Download file** downloads the zone file.

![Advanced Editor showing the DNS zone file of the domain for direct editing](/img/openpanel-screenshots/domains/dns_editor-editor.png#gh-light-mode-only)
![Advanced Editor showing the DNS zone file of the domain for direct editing](/img/openpanel-screenshots/domains/dns_editor-editor_dark.png#gh-dark-mode-only)

Click **Save changes** to write the zone file and reload the zone.

:::tip Unsaved changes
Unsaved edits in this editor are kept as a copy in your browser. If you leave the page, close the tab or the save fails, the next time you open the Advanced Editor for that domain a notice shows when that copy was made, with three options:

- **View changes** shows what's different from the saved file, line by line.
- **Restore** puts the copy back in the editor, then you can save it.
- **Discard** deletes the copy.

The copy stays only in that browser and is removed once the file is saved. Leaving the page with unsaved edits also asks you to confirm first.
:::
