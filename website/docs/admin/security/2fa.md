---
sidebar_position: 5
---

# Two-factor authentication

Two-Factor Authentication (2FA) adds a second login step for your own OpenAdmin account, a time-based one-time password (TOTP) from an authenticator app, in addition to your password.

Use **Security > Two-factor authentication** to set it up.

## Enable 2FA

1. Open the **Two-factor authentication** page.
2. Scan the displayed QR code with an authenticator app (e.g. Google Authenticator), or manually enter the shown secret key.
3. Enter the generated code to confirm and enable 2FA.

![Two-Factor Authentication page with the QR code to scan, the secret key and the field for the authentication code](/img/openadmin-screenshots/security/2fa-page.png#gh-light-mode-only)
![Two-Factor Authentication page with the QR code to scan, the secret key and the field for the authentication code](/img/openadmin-screenshots/security/2fa-page_dark.png#gh-dark-mode-only)

## Sign in with 2FA

After your password, enter the 6-digit code from the authenticator app. You can also paste the whole code. It's sent as soon as all six digits are in.

## Disable 2FA

From the same page, disable 2FA for your account at any time.

:::info
This page manages 2FA for your **own** login. To disable 2FA for a Reseller or Administrator, use the **Disable 2FA** action on their row in [Accounts](/docs/admin/accounts/administrators/) or [Resellers](/docs/admin/accounts/resellers/).
:::
