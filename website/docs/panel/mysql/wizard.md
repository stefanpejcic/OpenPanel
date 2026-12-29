---
description: "Create a MySQL database and a user, and give the user all privileges, in one step with the OpenPanel Database Wizard."
sidebar_position: 3
---

# Database Wizard

![Database Wizard with steps to create a database, create a user with a password, and a preview of the GRANT statement](/img/openpanel-screenshots/mysql/wizard-form.png#gh-light-mode-only)
![Database Wizard with steps to create a database, create a user with a password, and a preview of the GRANT statement](/img/openpanel-screenshots/mysql/wizard-form_dark.png#gh-dark-mode-only)

The Database Wizard can be accessed on the [MySQL](/docs/category/mysql/) page by clicking the **Database wizard** button. This tool is designed to streamline the creation of a new database, a new user, and their assignment to the database with **all privileges**.

Fill in a database name and a username (or click **Generate** to generate a random value), and set a password (or click **Generate password** for a strong random one). A live preview shows the `GRANT` statement that will be executed.

Once you click **Create DB, user, and grant privileges**, a **Setup complete** screen replaces the form and shows your new credentials (Database, Username, Password, Server, Port), each with a copy button. Please ensure to save this data as the password will not be displayed again, however, you have the option to reset it at any time from the [Users](/docs/panel/mysql/users/) page.

The same screen also provides ready-to-use **Configuration code** snippets, for WordPress, Laravel, Django, Node.js, and PHP PDO, that you can copy or save with **Download snippet**.
