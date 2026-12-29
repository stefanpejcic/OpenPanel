---
sidebar_position: 1
---

# Account
OpenPanel offers a unique feature that allows you to change your username, unlike standard control panels that require hosting support for such modifications.  

:::info
Username changes must be enabled by the Administrator (`permit_username_change_by_user`, disabled by default). If the username field is not shown on this page, ask your hosting provider to enable it.
:::

![Email & Password page with the email address, new password and confirm password fields](/img/openpanel-screenshots/account/account-form.png#gh-light-mode-only)
![Email & Password page with the email address, new password and confirm password fields](/img/openpanel-screenshots/account/account-form_dark.png#gh-dark-mode-only)

The **Email & password** page has three parts:

- **Account**: the IP address of your current session, your last login, when the account was created and how many [passkeys](/docs/panel/security/passkeys/) you have, with a **Manage passkeys** link.
- **Contact email**: the address login alerts and password reset links are sent to, and your username if the administrator allows changing it.
- **Password**: set a new password for logging in.

### Changing Email Address
To update your email address:
1. Enter your new address in the **Email address** field.
2. Click **Update** to save the changes.

### Changing Username
To change your username:
1. Enter your desired username in the **Username** field. It must be 3-20 characters long and contain only letters and numbers (no spaces, hyphens, or underscores).
2. Click **Update** to apply the changes.

### Changing Password
To change your password:
1. Enter your new password in the **New password** field, or click the generate icon to create a strong one. A strength meter shows if it's weak, medium or strong, and a password that's too weak is refused.
2. Enter the same password in the **Confirm password** field.
3. Click **Update** to save the new password.

Leave both password fields empty to keep your current password while changing only the email or username.

Note: Once you update your password, you will be **immediately logged out**. All existing sessions are **terminated** and your [MCP tokens](/docs/panel/account/mcp/) are revoked, so you need to log in again with your new credentials and create new tokens.
