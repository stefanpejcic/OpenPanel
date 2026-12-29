---
sidebar_position: 6
---

# Assign User to DB

Assign a MySQL user to an existing database to grant permissions for executing queries, modifying tables, and managing data.

This is a critical step after creating a database and user - without it, the user won't be able to interact with the database.

To assign an existing user to a database, navigate to **MySQL > Users > Assign user**, or click **Manage privileges** next to a database. The **Manage user privileges** page opens:

1. **Select a user**  
   Choose the MySQL user you want to grant access to.

2. **Select a database**  
   Choose the existing database the user should be assigned to.

3. **Select privileges**  
   Pick one or more privileges to grant (e.g. `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `CREATE`, `DROP`, ...), or check **Select all** to select all of them at once.  
   If the selected user already has privileges on the selected database, the matching checkboxes are pre-selected automatically so you can see (and adjust) their current access.

4. **Click Make changes**  
   After selecting the user, database, and privileges, click the **Make changes** button. The selected privileges replace any privileges the user previously had on that database.

![Assign User to Database form with user and database dropdowns and a grid of privilege checkboxes](/img/openpanel-screenshots/mysql/assign-form.png#gh-light-mode-only)
![Assign User to Database form with user and database dropdowns and a grid of privilege checkboxes](/img/openpanel-screenshots/mysql/assign-form_dark.png#gh-dark-mode-only)
