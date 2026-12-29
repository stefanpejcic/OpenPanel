---
sidebar_position: 5
---

# Create User

Easily create a new MySQL user in just a few clicks. Users are used for interacting with databases or the MySQL server.

Navigate to **MySQL > Users > Create user**:

1. **Enter a Username**  
   Type your desired username into the input field. Only letters, numbers, and underscores are allowed, and the name must be between 1 and 31 characters long.

2. **Enter a password**  
   Type your desired password in the second input field (between 8 and 30 characters, and strong enough to pass the password strength check). To generate a strong random password, click **Generate password**.

3. **Click Create user**  
   Once you enter or generate username and password, click the **Create user** button to create your new MySQL user.

The **User created** page shows the username, password, server and port with copy buttons. Save the password now, it can't be retrieved later. The user can't see any database until you assign it to one: click **Assign to a database**, or **Create a database** first.

![Create MySQL User form with username and password fields and a password strength bar](/img/openpanel-screenshots/mysql/new_user-form.png#gh-light-mode-only)
![Create MySQL User form with username and password fields and a password strength bar](/img/openpanel-screenshots/mysql/new_user-form_dark.png#gh-dark-mode-only)

---

## Best Practices

- Use short and descriptive names (e.g., `app_data`, `wordpress_db`).
- Avoid using uppercase letters, spaces, or special characters.
- Make sure the username name is meaningful for easy identification later.
