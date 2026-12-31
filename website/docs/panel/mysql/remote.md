---
description: "Allow remote MySQL access in OpenPanel and connect to your databases from another computer or server."
sidebar_position: 10
---

# Remote MySQL

![Remote Access page showing remote access as Disabled with the Enable Remote Database Access button](/img/openpanel-screenshots/mysql/remote-page.png#gh-light-mode-only)
![Remote Access page showing remote access as Disabled with the Enable Remote Database Access button](/img/openpanel-screenshots/mysql/remote-page_dark.png#gh-dark-mode-only)

Remote MySQL access gives you the ability to connect to a MySQL database on this server from an another (remote) device or location over the internet.

Allowing remote MySQL access opens your database to connections from the entire internet, which may pose a security risk. Please consider the following:

- Security Vulnerabilities: Allowing access from the web can expose your database to potential security vulnerabilities, increasing the risk of unauthorized access, data breaches, and data loss.
- Data Privacy: Your sensitive data may be at risk if not properly secured. Make sure to use strong passwords and encryption to protect your information.
- Regular Backups: Ensure that you have regular database backups in place to recover data in case of any security incidents.
- Before enabling remote MySQL access, please review your security settings, and consider the potential risks carefully.

If you're unsure about the security implications or need assistance, consult with your hosting administrator.

---

## Enable remote MySQL access

Remote MySQL access is disabled by default, and while it is disabled the database has no port open on the server. Websites, phpMyAdmin and OpenPanel don't need one, they connect inside your account.

To enable remote access to your databases, go to **MySQL > Remote access** and click **Click to enable** under **Status**.

Once enabled, the page shows two sets of connection details:

- **Remote** - the server IP and port to use when connecting from another server over the internet.
- **Local** - the internal hostname and default port (`3306`) to use when connecting from a site or app on this server.

### Per-user access

The **Per-user access** section controls which hosts each MySQL user is allowed to connect from. Click **Edit** next to a user to change its **Allowed from** host, or **Delete** to remove that access.

To allow a user from a new host, click **Add access**, enter the **Username** (an existing user, or a new one that gets your account's prefix), the **Allowed host** (an IP address such as `192.168.1.10`, `localhost`, or `%` for any host) and a **Password** of at least 8 characters, then click **Grant access**. If the username already exists, the new host inherits its existing database privileges.

![Remote and Local connection details with the server address and port for each](/img/openpanel-screenshots/mysql/remote-connection.png#gh-light-mode-only)
![Remote and Local connection details with the server address and port for each](/img/openpanel-screenshots/mysql/remote-connection_dark.png#gh-dark-mode-only)

:::info
Enabling or disabling remote access restarts only the database, which takes a few seconds, your data stays. The port number is reserved for your account, so it is the same every time you enable it.

The remote port is unique to your MySQL instance. Avoid using the standard port `3306` for remote access, as it will not function.
:::

---

## Test remote MySQL access

To test remote MySQL access from another server, you can use the `mysql` command-line client or a database management tool.

### mysql command-line client

Ensure that you have the MySQL client installed on the server from which you want to access the MySQL database.

Use the following command to connect to the MySQL server from the remote server:
```bash
mysql -h <IP_ADDRESS> -P <PORT> -u <USERNAME> -p <DATABASE_NAME>
```

### PHP

To establish a PHP-based connection from a remote server to a MySQL instance hosted on OpenPanel, here's an example code snippet:

```php
<?php
// MySQL server details
$hostname = 'IP_ADDRESS_HERE';
$port = 'CUSTOM_PORT'; // Custom port from the OpenPanel interface
$username = 'YOUR_MYSQL_USERNAME';
$password = 'YOUR_MYSQL_PASSWORD';
$database = 'YOUR_MYSQL_DATABASE';

// Create a connection
$conn = new mysqli($hostname, $username, $password, $database, $port);

// Check the connection
if ($conn->connect_error) {
   die("Connection failed: " . $conn->connect_error);
}

echo "Connected to the MySQL server on $hostname:$port successfully.";

// Close the connection
$conn->close();
?>
```

### WordPress

To connect to a MySQL instance on OpenPanel from a remote WordPress installation, you need to edit the wp-config.php file and change the database connection information.

```php
// ** MySQL settings - You can get this info from your web host **
/** The name of the database for WordPress */
define('DB_NAME', 'YOUR_MYSQL_DATABASE');

/** MySQL database username */
define('DB_USER', 'YOUR_MYSQL_USERNAME');

/** MySQL database password */
define('DB_PASSWORD', 'YOUR_MYSQL_PASSWORD');

/** MySQL hostname with custom port */
define('DB_HOST', 'IP_ADDRESS:PORT');
```

---

## Per-User Access

While remote access is enabled, the page also shows a **Per-user access** table that lets you control which hosts each MySQL user is allowed to connect from:

- **Add access** – Click the "Add Access" button and fill in a **Username** (existing or new), an **Allowed host** (e.g. `%` for any host, `localhost`, or a specific IP such as `192.168.1.10`), and a **Password**. If the username already exists, the new host automatically inherits that user's existing database privileges. Click **Grant access** to save.
- **Edit** – Click **Edit** next to a host entry to change which host it applies to, then click **Save**.
- **Delete** – Click **Delete** next to a host entry and confirm within a few seconds to revoke access from that host.

System usernames (e.g. `root`, `mysql`, `phpmyadmin`) cannot be added, edited, or deleted here.

---

## Bulk Actions

Tick the checkbox of one or more hosts, or the checkbox in the table header to select every host shown by the current search. A bar appears at the bottom of the page with the number selected, a **Clear** link and these actions:

![Two allowed hosts of a user selected in the remote access list with the bulk actions bar offering Remove access](/img/openpanel-screenshots/mysql/remote_access-bulk.png#gh-light-mode-only)
![Two allowed hosts of a user selected in the remote access list with the bulk actions bar offering Remove access](/img/openpanel-screenshots/mysql/remote_access-bulk_dark.png#gh-dark-mode-only)

| Action | What it does |
|---|---|
| **Remove access** | Removes remote access for the selected user and host pairs. |

Each allowed host of a user has its own checkbox, the checkbox in the **Allowed from** header selects all of them.

Click an action, confirm it, and it runs on the selected hosts one after another. When it's done the page reloads with a notice listing the hosts it worked for, or which ones failed and why.

## Disable remote MySQL access

If you wish to disable access, simply click on the "Disable Remote Database Access" button, and it will immediately deactivate remote access in your MySQL configuration. Please be aware that this action will also necessitate a MySQL service restart to apply the new setting.

![Remote access Status row showing Disabled with the Click to Enable button](/img/openpanel-screenshots/mysql/remote-status.png#gh-light-mode-only)
![Remote access Status row showing Disabled with the Click to Enable button](/img/openpanel-screenshots/mysql/remote-status_dark.png#gh-dark-mode-only)
