---
sidebar_position: 5
---

# Create User

Easily create a new PostgreSQL user in just a few clicks. Users are used for interacting with databases or the PostgreSQL server.

Navigate to **PostgreSQL > Users > Create user**:

1. **Enter a Username**
   Type your desired username into the input field, or click **Generate a random name**. Only letters, numbers, and underscores are allowed, and the username must be between 1 and 31 characters long.

2. **Enter a password**
   Type your desired password, at least 8 characters, in the second input field. To generate a strong random password, click **Generate password**.

3. **Click Create user**
   Once you enter or generate the username and password, click the **Create user** button to create your new PostgreSQL user.

The **Database user created** page shows the username, password, server and port with copy buttons. Save the password now, it is not shown again. From there you can **Assign to a database**, **Create a database**, **Change password** or **Create another** user.

![Create PostgreSQL User form with username and password fields and a password strength bar](/img/openpanel-screenshots/postgresql/new_user-form.png#gh-light-mode-only)
![Create PostgreSQL User form with username and password fields and a password strength bar](/img/openpanel-screenshots/postgresql/new_user-form_dark.png#gh-dark-mode-only)

---

## Best Practices

- Use short and descriptive names (e.g., `app_user`, `django_user`).
- Avoid using uppercase letters, spaces, or special characters.
- Make sure the username is meaningful for easy identification later.
