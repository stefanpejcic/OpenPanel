---
description: "Create a PostgreSQL database and a user, and connect them, in one step with the OpenPanel Database Wizard."
sidebar_position: 3
---

# Database Wizard

![PostgreSQL Database Wizard with steps to create a database, create a user with a password, and a preview of the GRANT statement](/img/openpanel-screenshots/postgresql/wizard-form.png#gh-light-mode-only)
![PostgreSQL Database Wizard with steps to create a database, create a user with a password, and a preview of the GRANT statement](/img/openpanel-screenshots/postgresql/wizard-form_dark.png#gh-dark-mode-only)

The Database Wizard can be accessed on the [PostgreSQL](/docs/category/postgresql/) page by clicking the **Database wizard** button. This tool is designed to streamline the creation of a new database, a new user, and their assignment to the database. When you initiate the database wizard, it will provide a secure, randomly generated password for the user, as well as a random username and database name. You have the flexibility to modify these options, and there is also an option to generate random values for each field.

The wizard performs three steps in sequence:

1. **Create a database**
2. **Create a user**
3. **Assign the user to the database**, granting all privileges on it

Click **Create DB, user, and grant privileges** to run all three steps automatically.

When it's done, the **Credentials** show the database, username, password, server and port and a **Connection URI**, each with a copy button. Please ensure to save this data as the password will not be displayed again. However, you have the option to reset it at any time from the [Users](/docs/panel/postgresql/users) page.
