---
sidebar_position: 5
---

# Usage report

**Accounts > Usage report** is for [resellers](/docs/admin/accounts/resellers). It shows the disk, traffic and websites of each of their accounts for one month. Administrators don't have this page.

| Column | What it is |
|---|---|
| **Disk** | Current usage for this month, usage on the last saved day for earlier months. |
| **Traffic** | What the account's websites sent to their visitors. |
| **Requests** | Requests to the account's websites. |
| **Websites** | Websites that had visits in the month. |
| **Days with data** | For how many days of the month there is a saved summary. |

Pick a month above the table. **Download CSV** saves the shown month, with disk and traffic in bytes.

## Where the numbers come from

The report adds up the [daily summaries](/docs/panel/statistics/daily_summary/) that OpenPanel saves for every account each morning, nothing else is collected. That means:

- The days are kept for **90 days**, so the oldest month is usually not complete. Download the CSV each month if you need the numbers for longer.
- The `summary` module has to be on in [Settings > Modules](/docs/admin/settings/modules). Days when it was off are missing.
- No summary is saved while an account is suspended, and today is added tomorrow morning.
- Traffic is only from websites. Emails, FTP and backups are not in it.
- Deleted accounts are not in the report, not even for the months when they existed.
- Disk can be missing for days saved before OpenPanel 2.2.0 on plans without a disk limit.
