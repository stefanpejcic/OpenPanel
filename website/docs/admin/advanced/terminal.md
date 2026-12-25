---
sidebar_position: 3
---

# Terminal

The Web Terminal is available in **OpenAdmin**, allowing Administrators to manage their server environment directly from the browser.

1. Log in to your OpenAdmin panel.
2. Navigate to **Server > Terminal**.
3. Use the dropdown menu or selector to choose your preferred shell type: `sh` or `bash`.
4. The first line of the terminal asks for your OpenAdmin password again, because commands run as root. Type it and press Enter.

The terminal fills the page and is always dark, also in light mode. Once it is connected, **Connected** is shown next to the title. If the connection drops, it says **Disconnected** and a **Reconnect** button appears.

Other sessions already open on the server are shown next to the page description: web terminals with the admin, IP and start time, and SSH sessions with the IP they're from. On a user's container terminal, other web terminals open on the same container are shown.

![Web Terminal asking for the password on its first line, with the shell dropdown](/img/openadmin-screenshots/advanced/terminal-page.png#gh-light-mode-only)
![Web Terminal asking for the password on its first line, with the shell dropdown](/img/openadmin-screenshots/advanced/terminal-page_dark.png#gh-dark-mode-only)

## Open with a command

Add `?cmd=` to the terminal address to type a command as soon as the shell is ready, for example `/terminal?cmd=uptime` or `/terminal/john/mariadb?cmd=mariadb%20wp_blog`. The [Terminal action on the Databases page](/docs/admin/databases/mysql#terminal) uses it to open a database client.

The command is run right away only when you came from a link inside OpenAdmin. When the link comes from anywhere else, like an email or chat, the command is typed but not run, and the terminal asks you to check it and press Enter.

:::info 
The web terminal is available to Super Admin and Admin (staff) logins. Reseller logins will see a 403 error on this page.

To disable the web terminal entirely, refer to [How to disable the Terminal feature in OpenAdmin](/docs/articles/dev-experience/disable-openadmin-web-terminal/)
:::
