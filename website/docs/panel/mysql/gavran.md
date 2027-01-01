---
sidebar_position: 10
---

# Gavran

[Gavran](https://github.com/stefanpejcic/Gavran) is a lightweight database client for MySQL, MariaDB and PostgreSQL. It opens inside OpenPanel, on the same address and with your OpenPanel login, so there is no separate password.

Gavran is available when your hosting provider has enabled it, and it can be used next to [phpMyAdmin](/docs/panel/mysql/phpmyadmin/).

## Open Gavran

![Gavran link in the list of MySQL pages, next to phpMyAdmin](/img/openpanel-screenshots/mysql/gavran-tab.png#gh-light-mode-only)
![Gavran link in the list of MySQL pages, next to phpMyAdmin](/img/openpanel-screenshots/mysql/gavran-tab_dark.png#gh-dark-mode-only)

- For MySQL and MariaDB, go to **MySQL > Gavran**.
- For PostgreSQL, go to **PostgreSQL > Gavran**.

It opens in a new tab with all databases of your account. The database service has to be running. Click **Back to the control panel** in the top right corner to return to OpenPanel.

![Gavran open on a database with its tables, and the Back to the control panel button at the top right](/img/openpanel-screenshots/mysql/gavran-window.png#gh-light-mode-only)
![Gavran open on a database with its tables, and the Back to the control panel button at the top right](/img/openpanel-screenshots/mysql/gavran-window_dark.png#gh-dark-mode-only)

:::danger
Gavran has full access to your databases. Editing or deleting tables directly can break your site, so export the database first if you are unsure.
:::

## What you can do

- Browse tables, search and filter rows, and add, edit or delete them
- Run SQL queries, with autocomplete and query history
- Create and change tables, columns, indexes and foreign keys
- Import and export databases and tables
- Copy and rename databases

Before it runs a statement that deletes data, like `DROP` or `TRUNCATE`, Gavran shows the exact SQL and asks you to confirm.

## Import a file

![Gavran import dialog for a database with the file picker](/img/openpanel-screenshots/mysql/gavran-import.png#gh-light-mode-only)
![Gavran import dialog for a database with the file picker](/img/openpanel-screenshots/mysql/gavran-import_dark.png#gh-dark-mode-only)

1. Open Gavran and select the database you want to import into.
2. Click **Import** in the top menu.
3. Choose the file from your computer, for example a `.sql` or `.sql.gz` file.
4. Start the import and wait for the *Import finished* message.

If a statement fails, Gavran shows its number, its line in the file and the error from the database.

## Export a database

![Gavran export dialog with the tables, the format (SQL, CSV, JSON, Markdown, Excel) and options](/img/openpanel-screenshots/mysql/gavran-export.png#gh-light-mode-only)
![Gavran export dialog with the tables, the format (SQL, CSV, JSON, Markdown, Excel) and options](/img/openpanel-screenshots/mysql/gavran-export_dark.png#gh-dark-mode-only)

1. Open Gavran and select the database, or a single table in it.
2. Click **Export** in the top menu.
3. Choose the format and start the export. The file is downloaded to your computer.
