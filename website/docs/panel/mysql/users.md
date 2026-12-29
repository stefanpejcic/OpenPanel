---
sidebar_position: 4
---

# MySQL Users

This section lists all your MySQL users with the **Databases and privileges** of each, and offers options to edit privileges, reset a user's password or delete a user.

![MySQL Users page listing database users with Change Password and Delete buttons](/img/openpanel-screenshots/mysql/users-list.png#gh-light-mode-only)
![MySQL Users page listing database users with Change Password and Delete buttons](/img/openpanel-screenshots/mysql/users-list_dark.png#gh-dark-mode-only)

Enable **Show system users** at the top of the page to also display internal/system MySQL accounts, which are hidden by default.

Available options on the Users page are:

- **Create a new user**
- **Assign a user to a database**
- **Remove a user from a database**
- **Reset a user's password**
- **Delete a user**

:::info
The **Create user**, **Assign user** and **Remove user** buttons are disabled while the database service is not running.
:::

## Create a New Database User

MySQL users are essential for controlling who can access and interact with your databases, ensuring data security and controlled access to your website's information. 

To create a new database user, click on the **Create user** button and fill in the name and password for the new user.

![Create MySQL User form with username and password fields and a password strength bar](/img/openpanel-screenshots/mysql/new_user-form.png#gh-light-mode-only)
![Create MySQL User form with username and password fields and a password strength bar](/img/openpanel-screenshots/mysql/new_user-form_dark.png#gh-dark-mode-only)

## Assign a User to a Database

For a MySQL user to be allowed to connect to a database, they need to be added (assigned) to that database. To assign a user to a specific database, click on the **Assign user** button (or **Edit privileges** next to a database in the user's row), select a username and database, and choose which privileges to grant.

![Assign User to Database form with user and database dropdowns and a grid of privilege checkboxes](/img/openpanel-screenshots/mysql/assign-form.png#gh-light-mode-only)
![Assign User to Database form with user and database dropdowns and a grid of privilege checkboxes](/img/openpanel-screenshots/mysql/assign-form_dark.png#gh-dark-mode-only)

## Remove a User from a Database

To remove a user from a database, simply click on the **Remove user** button, and on that page select a username and database to revoke access from.

![Remove User from Database form with user and database dropdowns](/img/openpanel-screenshots/mysql/remove-form.png#gh-light-mode-only)
![Remove User from Database form with user and database dropdowns](/img/openpanel-screenshots/mysql/remove-form_dark.png#gh-dark-mode-only)

Removing a user will immediately remove all permissions for that user to the database and is useful when you want to temporarily disable a user's access to a database without actually deleting the user.

## Change User Password

If you need to change a user's password, simply click on the **Change password** button next to that user. On that page, enter the new password (or click **Generate password**), then click the **Change password** button to save it.

![Change User Password form with the username prefilled and a new password field](/img/openpanel-screenshots/mysql/password-form.png#gh-light-mode-only)
![Change User Password form with the username prefilled and a new password field](/img/openpanel-screenshots/mysql/password-form_dark.png#gh-dark-mode-only)

## Delete User

To delete a MySQL user, click the **Delete** button next to the user in the Users table. The button turns into **Confirm** with a 5-second countdown; click it again before the countdown ends to delete the user.

![Delete button turned into a Confirm button with a countdown after the first click](/img/openpanel-screenshots/mysql/users-delete.png#gh-light-mode-only)
![Delete button turned into a Confirm button with a countdown after the first click](/img/openpanel-screenshots/mysql/users-delete_dark.png#gh-dark-mode-only)

:::danger
⚠️ Deleting a MySQL user will immediately remove that user and revoke all privileges to databases.
:::

## Bulk Actions

Tick the checkbox of one or more users, or the checkbox in the table header to select every user shown by the current search. A bar appears at the bottom of the page with the number selected, a **Clear** link and these actions:

![Two database users selected with the bulk actions bar offering Change password, Add to database, Remove from database and Delete](/img/openpanel-screenshots/mysql/users-bulk.png#gh-light-mode-only)
![Two database users selected with the bulk actions bar offering Change password, Add to database, Remove from database and Delete](/img/openpanel-screenshots/mysql/users-bulk_dark.png#gh-dark-mode-only)

| Action | What it does |
|---|---|
| **Change password** | Sets the same new password on the selected users. |
| **Add to database** | Gives the selected users all privileges on the database you pick. |
| **Remove from database** | Removes the selected users from the database you pick. |
| **Delete** | Permanently deletes the selected users. |

System users can't be selected.

Click an action, confirm it, and it runs on the selected users one after another. When it's done the page reloads with a notice listing the users it worked for, or which ones failed and why.
