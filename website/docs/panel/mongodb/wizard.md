---
sidebar_position: 3
---

# Database Wizard

The Database Wizard can be accessed on the [MongoDB](/docs/category/mongodb/) page by clicking the **Database wizard** button. This tool is designed to streamline the creation of a new database, a new user, and granting that user a role on the database.

![MongoDB Database Wizard with steps to create a database, create a user with a password, and grant a role](/img/openpanel-screenshots/mongodb/wizard-form.png#gh-light-mode-only)
![MongoDB Database Wizard with steps to create a database, create a user with a password, and grant a role](/img/openpanel-screenshots/mongodb/wizard-form_dark.png#gh-dark-mode-only)

The wizard performs three steps in sequence:

1. **Create a database**
2. **Create a user**
3. **Grant a role on the database**, using the role selected in step 3 (`readWrite` by default). The user gets this role on the new database only.

Click **Create DB, user, and grant role** to run all three steps automatically.

When it's done, the **Credentials** show the database, the user and password, the role and a **Connection URI** with copy buttons. Please ensure to save this data as the password will not be displayed again. However, you have the option to reset it at any time from the [Users](/docs/panel/mongodb/users) page.
