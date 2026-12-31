---
description: "Allow remote access to your PostgreSQL databases in OpenPanel, so you can connect from another device or server."
sidebar_position: 9
---

# Remote PostgreSQL

![Remote PostgreSQL Access page showing remote access as Disabled with the Enable Remote PostgreSQL Access button](/img/openpanel-screenshots/postgresql/remote-page.png#gh-light-mode-only)
![Remote PostgreSQL Access page showing remote access as Disabled with the Enable Remote PostgreSQL Access button](/img/openpanel-screenshots/postgresql/remote-page_dark.png#gh-dark-mode-only)

Remote PostgreSQL access gives you the ability to connect to a PostgreSQL database on this server from another (remote) device or location over the internet.

Allowing remote PostgreSQL access opens your database to connections from the entire internet, which may pose a security risk. Please consider the following:

- Security Vulnerabilities: Allowing access from the web can expose your database to potential security vulnerabilities, increasing the risk of unauthorized access, data breaches, and data loss.
- Data Privacy: Your sensitive data may be at risk if not properly secured. Make sure to use strong passwords and encryption to protect your information.
- Regular Backups: Ensure that you have regular database backups in place to recover data in case of any security incidents.
- Before enabling remote PostgreSQL access, please review your security settings, and consider the potential risks carefully.

If you're unsure about the security implications or need assistance, consult with your hosting administrator.

---

## Enable remote PostgreSQL access

Remote PostgreSQL access is disabled by default, and while it is disabled the database has no port open on the server. Websites and OpenPanel don't need one, they connect inside your account.

To enable remote access to your databases, go to **PostgreSQL > Remote access** and click **Click to enable** under **Status**.

Once enabled, the page will show two sets of connection details:

- **Remote** - the server IP and port to use when connecting **from a remote server** over the internet.
- **Local** - the internal hostname (`postgres`) and default port (`5432`) to use when connecting **from a local server** inside the same account.

![Remote and Local PostgreSQL connection details with the server address and port for each](/img/openpanel-screenshots/postgresql/remote-connection.png#gh-light-mode-only)
![Remote and Local PostgreSQL connection details with the server address and port for each](/img/openpanel-screenshots/postgresql/remote-connection_dark.png#gh-dark-mode-only)

:::info
Enabling or disabling remote access restarts only the database, which takes a few seconds, your data stays. The port number is reserved for your account, so it is the same every time you enable it.

The remote port is unique to your PostgreSQL instance. Avoid using the standard port `5432` for remote access, as it will not function.
:::

---

## Test remote PostgreSQL access

To test remote PostgreSQL access from another server, you can use the `psql` command-line client or a database management tool.

### psql command-line client

Ensure that you have the PostgreSQL client installed on the server from which you want to access the PostgreSQL database.

Use the following command to connect to the PostgreSQL server from the remote server:
```bash
psql -h <IP_ADDRESS> -p <PORT> -U <USERNAME> -d <DATABASE_NAME>
```

### PHP

To establish a PHP-based connection from a remote server to a PostgreSQL instance hosted on OpenPanel, here's an example code snippet:

```php
<?php
// PostgreSQL server details
$hostname = 'IP_ADDRESS_HERE';
$port = 'CUSTOM_PORT'; // Custom port from the OpenPanel interface
$username = 'YOUR_POSTGRESQL_USERNAME';
$password = 'YOUR_POSTGRESQL_PASSWORD';
$database = 'YOUR_POSTGRESQL_DATABASE';

// Create a connection
$conn = pg_connect("host=$hostname port=$port dbname=$database user=$username password=$password");

// Check the connection
if (!$conn) {
   die("Connection failed.");
}

echo "Connected to the PostgreSQL server on $hostname:$port successfully.";

// Close the connection
pg_close($conn);
?>
```

---

## Disable remote PostgreSQL access

If you wish to disable access, simply click on the "Disable Remote PostgreSQL Access" button, and it will immediately deactivate remote access in your PostgreSQL configuration. Please be aware that this action will also necessitate a PostgreSQL service restart to apply the new setting.

![Remote access Status row showing Disabled with the Click to Enable button](/img/openpanel-screenshots/postgresql/remote-status.png#gh-light-mode-only)
![Remote access Status row showing Disabled with the Click to Enable button](/img/openpanel-screenshots/postgresql/remote-status_dark.png#gh-dark-mode-only)
