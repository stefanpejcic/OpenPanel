---
sidebar_position: 12
---

# Change Root Password

This page lets you change the MySQL/MariaDB **root** user's password for your account's database service.

## Usage

![Change MySQL root password form with a new password field and a password strength bar](/img/openpanel-screenshots/mysql/root-password-form.png#gh-light-mode-only)
![Change MySQL root password form with a new password field and a password strength bar](/img/openpanel-screenshots/mysql/root-password-form_dark.png#gh-dark-mode-only)

1. Open **OpenPanel** and navigate to **MySQL > Root password**.
2. Enter the new password (8 to 30 characters, no spaces or the characters `"` `\` `$` `` ` `` `#`), or click **Generate password**.
3. Click **Change password** and confirm. Apps that sign in as root with the old password stop connecting.

Behind the scenes, the panel updates the `root` user for both `%` (remote) and `localhost` hosts and saves the new password to your account's `my.cnf` (used by the panel) and `.env` (used by phpMyAdmin). The database keeps running. The result lists each of these steps, and the new password is shown once with a **Copy** button.

The database service must be running to change the password. If remote access is on, root can also sign in from outside with the new password.

:::danger
There's no way to view the current root password from the panel, this page only sets a new one. If the root password is lost, this is the way to recover access.
:::
