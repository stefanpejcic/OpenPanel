---
sidebar_position: 99
---

# License

Add your OpenPanel Enterprise license key to unlock premium features.

## Upgrade from the Community edition

Without a license the page shows the price and what Enterprise adds. You can start a free trial or buy a license without leaving OpenAdmin, see [Trial or license from OpenAdmin](#trial-or-license-from-openadmin). **Compare editions** opens the full comparison.

When the server reaches one of the Community limits, the page also shows how many accounts, domains and websites you have.

![License page of the Community edition with the yearly price and what Enterprise adds](/img/openadmin-screenshots/license-upgrade.png#gh-light-mode-only)
![License page of the Community edition with the yearly price and what Enterprise adds](/img/openadmin-screenshots/license-upgrade_dark.png#gh-dark-mode-only)

### Trial or license from OpenAdmin

**Try 30 days free** and **Buy a license** open a window where you:

1. Pick the free trial, yearly or monthly. Two months are free when you pay yearly.
2. Enter your name, email and country. We send a 6 digit code to the email, it works for 15 minutes.
3. Enter the code. This makes your account on my.openpanel.com. The email with a link to set its password comes to the same address.

The trial turns on right away and doesn't need a credit card. It is for new customers only: an email that already has an account on my.openpanel.com can buy a license, but can't start a trial.

For a yearly or monthly license click **Open the payment** and pay on my.openpanel.com. If you already had an account, you need to log in there first. When the payment is through, the payment window closes and Enterprise turns on. You can also close OpenAdmin before that, the server checks for the payment every 2 minutes. An order that isn't paid is kept for 7 days, click **Buy a license** again to continue it.

The same window opens from the License step of the [setup](/docs/admin/dashboard/), and the setup then goes on where you stopped. Only administrators can order a license, resellers can't.

### Enter a key

If you already have a license, click **I have a key** or **Enter a key**, paste the key and click **Save key**. The key is checked first, then restart OpenAdmin from the message to turn the Enterprise features on. Your accounts and settings stay as they are.

For a step-by-step guide, see [Upgrading to OpenPanel Enterprise and activating License](/docs/articles/license/upgrade_to_openpanel_enterprise_and-activate_license/).

## Your license

With a license the page shows:

- **Status:** **Active**, or **Not confirmed** when my.openpanel.com didn't confirm the license. Check there that it is active and allows the IP of this server, then click **Re-verify**.
- **What you host:** the number of accounts, domains and websites on this server, there is no limit for them. Next to it is when the license renews.
- **Included in your license:** what Enterprise adds, each part opens its page in OpenAdmin.
- **Details:** the owner and email from my.openpanel.com.
- **Servers:** IP addresses the license works on, this server is marked. For servers in the same [cluster](/docs/admin/multi-server) you also see the name, status, version and number of accounts and domains.
- **License key:** hidden until you click **Show**. Replace it here if you get a new one.

**Open a support ticket** and **Manage license** open my.openpanel.com.

![License page with the status, number of accounts, domains and websites, and what the license includes](/img/openadmin-screenshots/license-key.png#gh-light-mode-only)
![License page with the status, number of accounts, domains and websites, and what the license includes](/img/openadmin-screenshots/license-key_dark.png#gh-dark-mode-only)

**Downgrade** removes the license key and turns off all Enterprise features, after you confirm it. You can add the key again later.

When the next due date is 7 days away or less, a warning is shown above the details: the license gets suspended on that date, so either renew it or remove the license key to downgrade to the Community edition.

## Support

When reaching out to support, generate a system report to provide detailed information about your setup. **Generate report** saves the report on the server and shows the path to the file, send its content to the support team.

![Server report section with the Generate report button](/img/openadmin-screenshots/license-support.png#gh-light-mode-only)
![Server report section with the Generate report button](/img/openadmin-screenshots/license-support_dark.png#gh-dark-mode-only)
