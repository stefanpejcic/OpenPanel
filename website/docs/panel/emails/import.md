---
sidebar_position: 7
---

# Import Emails

The **Import emails** page allows you to create multiple email accounts at once by uploading a `.csv` file.

### How to Import Email Addresses

1. Navigate to **Email > Import**.
2. Select the `.csv` file from your device and click **Upload**. Excel files (`.xls`, `.xlsx`) are not supported, save them as CSV first.

![Import Emails form with the file picker for a CSV, XLSX or XLS file and the Upload button](/img/openpanel-screenshots/emails/import-form.png#gh-light-mode-only)
![Import Emails form with the file picker for a CSV, XLSX or XLS file and the Upload button](/img/openpanel-screenshots/emails/import-form_dark.png#gh-dark-mode-only)

### File Format Requirements

* Supported delimiters: `,` (comma) or `;` (semicolon)
* The first row is a header and is skipped
* Required columns: `email` (the full address, e.g. `alice@example.com`), `password`
* Optional column: `quota`

  * If included, the quota should specify a unit: `B`, `K`, `M`, `G`, or `T`.
  * If no unit is specified, the default is **MB**.
  * If it's empty or `0`, the account gets the maximum email quota of your plan.

### Example File

```csv
email,password,quota
alice@example.com,pass123,500M
bob@mydomain.com,s3cr3t,1G
charlie@other.com,charliepwd,
diana@example.com,d1@n@pwd,0
eve@unauthorized.com,evepass,100T
new@example.com,ssaaasa2,10M
```

### Review & Confirmation

After uploading the file:

* Under **These accounts will be imported** you’ll see a preview of the email accounts to be created with their quota (if provided). Passwords are shown as **Hidden**.
* Under **These addresses will be skipped** the system lists the entries that won't be imported:

  * Email addresses that already exist (*address already exists*)
  * Domains that are not associated with your account (*domain does not exist*)

### Final Step

Click **Start import** to begin the import process. A log will appear below the table to show the progress and status of the operation. If the import fails, click **Retry import**.

Once completed, all valid email accounts will be successfully imported.
