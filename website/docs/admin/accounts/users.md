---
sidebar_position: 1
---

# Users

OpenPanel has a single user role named **User** that can only manage their docker container and inherits settings specified by the Admin user.


## List users


<Tabs>
  <TabItem value="openadmin-users" label="OpenAdmin" default>
  
  To access all OpenPanel users, navigate to **Accounts > Users**.
  
  The Users page displays a table with user information and buttons to manage it.

  Above the table, OpenAdmin warns about accounts that hit their plan limits: a red box lists accounts at 100% of a limit, since websites, email or databases on them can fail until the limit is raised, and an orange box lists accounts at 80% or more. Each name opens that user, and long lists are shortened to the first few accounts.
  
  ![Users page listing OpenPanel accounts with their plan, number of domains, memory, CPU and disk usage, and the Log in, Edit, Suspend and Delete links](/img/openadmin-screenshots/accounts/users-list.png#gh-light-mode-only)
  ![Users page listing OpenPanel accounts with their plan, number of domains, memory, CPU and disk usage, and the Log in, Edit, Suspend and Delete links](/img/openadmin-screenshots/accounts/users-list_dark.png#gh-dark-mode-only)

  The **Memory**, **CPU**, **Disk** and **Inodes** columns show the user's current usage as a percentage of their plan limit. Hover over a bar to see the exact usage and limit, click the Memory or CPU bar to open the user's processes, or the Disk bar to open their Storage tab. A **?** means there is no disk usage data for that user yet.

  The **Created** column shows how long ago the account was created, like *5d ago* or *3mo ago*. Hover over it to see the exact date and time.

  Use the filters above the table to narrow down the list:

  - **Status** – show active users, suspended users, or both.
  - **Package** – show only users on the selected hosting plan. The list includes every plan that has at least one user.
  - **Owner** (Enterprise license only, not shown to resellers) – show only users owned by the selected reseller, or users with no reseller.

  ![Users page with the Package filter open, listing All packages and each hosting plan in use](/img/openadmin-screenshots/accounts/users-filters.png#gh-light-mode-only)
  ![Users page with the Package filter open, listing All packages and each hosting plan in use](/img/openadmin-screenshots/accounts/users-filters_dark.png#gh-dark-mode-only)

  Filters work together with the search box, and **Showing X of Y** below the table counts the users that match. The selected Package and Owner are kept in the page address (for example `/users?plan=Standard+plan`), so a filtered list can be bookmarked or shared. The user count on the **Hosting plans** page links to the Users page with that plan already selected.

  With more than 500 users, the page shows 500 at a time. Use **Search all** above the table to search through all of them, the other search and filters only look at the users on the current page.

  Click the arrows next to a column name to sort the table by that column. Sorting works for Username, Email, 2FA, Passkeys, Package, Domains, Memory, CPU, Disk, Inodes, Context, Created and Owner. The usage columns sort by the percentage shown.

  Additional columns can be displayed using the **Show columns** button.

  ![Show columns menu of the Users table with a toggle for each column, including 2FA and Passkeys](/img/openadmin-screenshots/accounts/users-columns.png#gh-light-mode-only)
  ![Show columns menu of the Users table with a toggle for each column, including 2FA and Passkeys](/img/openadmin-screenshots/accounts/users-columns_dark.png#gh-dark-mode-only)

  - **2FA** – whether the user has two-factor authentication enabled.
  - **Passkeys** – how many passkeys the user has registered, empty if they have none.

  Suspended users are highlighted in red.

  </TabItem>
  <TabItem value="CLI-users" label="OpenCLI">

To list all users, use the following command:

```bash
opencli user-list
```

Example output:
```bash
opencli user-list
+----+----------------------------------+----------------------+----------------+------------------+-------+---------------------+
| id | username                         | email                | plan_name      | server           | owner | registered_date     |
+----+----------------------------------+----------------------+----------------+------------------+-------+---------------------+
|  3 | forums                           | stefan@openpanel.com | Standard plan  | forums           | NULL  | 2025-05-08 19:25:47 |
|  7 | pcx3                             | stefan@pejcic.rs     | Developer Plus | pcx3             | NULL  | 2025-05-09 12:26:20 |
|  9 | openpanelwebsite                 | info@openpanel.com   | Standard plan  | openpanelwebsite | NULL  | 2025-05-09 14:47:27 |
| 19 | SUSPENDED_20250529173435_radovan | radovan@jecmenica.rs | Standard plan  | radovan          | NULL  | 2025-05-29 07:47:15 |
+----+----------------------------------+----------------------+----------------+------------------+-------+---------------------+
```

You can also format the data as JSON:

```bash
opencli user-list --json
```
  </TabItem>
  <TabItem value="API-users" label="API">

To list all users, use the following api endpoint:

```bash
curl -X GET http://PANEL:2087/api/users -H "Authorization: Bearer JWT_TOKEN_HERE"
```

  </TabItem>
</Tabs>


## Bulk actions

Tick the checkbox of one or more users, or the checkbox in the table header to select all users shown by the current search. A bar appears at the bottom of the page with the number selected, a **Clear** link and these actions:

![Two users selected with the bulk actions bar offering Suspend, Unsuspend, Plan, Password, Email, IP, Disable 2FA, Delete Passkeys, Generate backup, Delete and Transfer](/img/openadmin-screenshots/accounts/users-bulk.png#gh-light-mode-only)
![Two users selected with the bulk actions bar offering Suspend, Unsuspend, Plan, Password, Email, IP, Disable 2FA, Delete Passkeys, Generate backup, Delete and Transfer](/img/openadmin-screenshots/accounts/users-bulk_dark.png#gh-dark-mode-only)

| Action | What it does |
|---|---|
| **Suspend** | Suspends the selected users, their websites stop working until they are unsuspended. |
| **Unsuspend** | Unsuspends the selected users. |
| **Plan** | Moves the selected users to the hosting plan you pick, resellers only see their allowed plans. |
| **Password** | Sets the password you enter (at least 8 characters) for all selected users. |
| **Email** | Sets the email address you enter for all selected users. |
| **IP** | Moves the selected users to a dedicated IP address of the server, or back to the shared IP. |
| **Disable 2FA** | Turns off two-factor authentication, users without 2FA are skipped. |
| **Delete Passkeys** | Deletes all passkeys of the selected users, they have to register them again to log in with a passkey. Users without passkeys are skipped. |
| **Generate backup** | Starts a full account backup for each selected user in the background, the same as **Export > Generate full account backup**. |
| **Send message** | Emails the selected or all users, see [Send a message](#send-a-message). |
| **Delete** | Permanently deletes the selected users with all their websites, databases, emails and files. |
| **Scan with ImunifyAV** | Starts an ImunifyAV malware scan of the selected users' files. Shown when ImunifyAV is installed, not to resellers. |
| **Transfer** | Moves the selected accounts to another server over SSH, two at a time, see [Transfer to another server](#export). Enter the remote server, port and SSH login, click **Test connection**, then **Start transfer**. Tick **Live transfer** to suspend each account here and forward DNS to the remote server when it's done. The password is only used for this transfer and isn't saved. Not shown to resellers. |

Only the action that fits a user runs on it: suspended users are skipped by **Suspend** and active ones by **Unsuspend**.

Actions that need a value, like **Plan**, ask for it in the bar before you confirm:

![Plan step of the bulk actions bar with a dropdown of hosting plans for two selected users](/img/openadmin-screenshots/accounts/users-bulk-plan.png#gh-light-mode-only)
![Plan step of the bulk actions bar with a dropdown of hosting plans for two selected users](/img/openadmin-screenshots/accounts/users-bulk-plan_dark.png#gh-dark-mode-only)

Click an action, confirm it, and it runs on the selected users one after another. When it's done the page reloads with a notice listing the users it worked for, or which ones failed and why.

### Send a message

Select one or more users and click **Send message** to email them, for example about planned maintenance. Enter a subject, the text and a reply-to address. Tick **Send to all accounts** to reach everyone, not only the users on this page of the list. Resellers can only write to their own users.

- Each account gets its own email, so users don't see each other's addresses. Accounts with the same address get one email together.
- It's sent from the address in [SMTP settings](/docs/admin/settings/notifications#smtp-settings), replies go to the reply-to address. Resellers have to enter one, their contact email from **Settings > Notifications** is filled in.
- The text is sent as plain text, HTML isn't used.
- One message can go to at most 500 accounts, and the next one can be sent when the previous one is done.

The emails are sent one after another and the dialog shows how many are done. You can leave the page, sending goes on. When it's done the page reloads with a notice that lists who got it, and which accounts were skipped because they have no email address or failed and why.

To show a message on a user's dashboard instead, use **Custom message** on the [Overview](#overview) tab.

## Create users


<Tabs>
  <TabItem value="openadmin-users-new" label="OpenAdmin" default>

To create a new user, click on the **Create new** button on the Users page. The form is split into sections:

- **Account**: the username, email address (tick **Send welcome email** to send the user their login details) and password. Click **Generate** for a strong password.
- **Package**: pick the hosting plan. Each card shows the limits of the plan.
- **Server options**: what the account starts with. The defaults of the server are already picked. Change the webserver (and optionally enable Varnish cache) or the database type (MySQL or MariaDB), and assign a reseller as the account's owner (Enterprise license only, and only when creating the user as a Super Admin/Admin).

Click **Create user** to create the account.

![Create user account form with the Account, Package and Server options sections](/img/openadmin-screenshots/accounts/users-new.png#gh-light-mode-only)
![Create user account form with the Account, Package and Server options sections](/img/openadmin-screenshots/accounts/users-new_dark.png#gh-dark-mode-only)

  </TabItem>
  <TabItem value="CLI-users-new" label="OpenCLI">

To create a new user run the following command:

```bash
opencli user-add <USERNAME> <PASSWORD> <EMAIL> <PLAN_NAME>
```
Example: 
```bash
opencli user-add filip password1234 filip@openadmin.com default_plan_apache
```

:::tip
Provide `generate` as password to generate a strong random password.
:::
  </TabItem>
  <TabItem value="API-users-new" label="API">

To create a new user use the following api call:

```bash
curl -X POST -H "Content-Type: application/json" -H "Authorization: Bearer JWT_TOKEN_HERE" -d '{"email": "EMAIL_HERE", "username": "USERNAME_HERE", "password": "PASSWORD_HERE", "plan_name": "PLAN_NAME_HERE"}' http://PANEL:2087/api/users
```

Example:
```bash
curl -X POST "http://PANEL:2087/api/users" -H "Authorization: Bearer eyJ0eXAiOiJKV1QiLCJhbGcBns" -H "Content-Type: application/json" -d '{"username":"stefan","password":"strongishpassword1234","email":"stefan@pejcic.rs","plan_name":"default_plan_nginx"}'
```

Example response:

```json
{
  "response": {
    "message": "Successfully added user stefan password: strongishpassword1234"
  },
  "success": true
}
```
  
  </TabItem>
</Tabs>

- The OpenPanel username must be 3 to 20 characters long and can only contain letters and numbers.
- The OpenPanel password must be 6 to 30 characters long and cannot contain an apostrophe (`'`).


## Single user

To view detailed information about a user, and edit their settings, click on their username in the users table. The menu on the left of the page has Overview, Services, Storage, Volumes, Networks, Resource usage, Activity and Login log, and below them Permissions, Export, Suspend (Unsuspend if the account is already suspended) and Delete. Every account setting is edited in place on the [Overview](#overview) tab. On a tablet the menu shows only icons, hover one to see its name.

Next to **Log in as user** at the top of the page is the account's private note. Only admins and resellers see it, never the user. Click the dashed field to write one, it's saved as soon as you leave the field. A saved note shows in yellow, hover it and click the pencil to change or clear it.


The drawing at the top shows the account as it runs: its domains, web server, PHP versions, databases and other services, each as one block. Green is a running container, yellow one that is at 80% of its CPU, memory or process limit, and red one that stopped with an error, keeps restarting or fails its health check. Point at a block for the numbers, click it to open the service.

### Statistics

Overview is the default tab. Its top part shows the account's usage against its limits, each as a ring with the percentage:

- **Storage** and **Inodes** from the disk quota. Click Storage to open the [Storage](#storage) tab.
- **CPU**, **Memory** and **Processes** for the whole account, read live from the account's cgroup. When that can't be read they come from the last hourly usage snapshot.
- **Domains**, **Websites**, **Databases**, **Emails** and **FTP** accounts against the plan's limits.

Hover CPU, Memory or Processes and click the pencil to change that limit for this account only, the field starts with the current value:

- **CPU** in cores and **Memory** in GB apply to the running account right away. They are outside the plan, so changing the user's plan later puts the plan's values back. The limits of the user's own services aren't changed, raise them on the [Services](#services) tab if they need more. `0` or an empty field puts the plan's value back.
- **Processes** is the most processes all the account's containers can run together. By default it follows the plan's RAM, 1000 processes per GB and at least 1000. A number set here overrides that and is kept in `/home/<user>/TasksMax`, `0` or an empty field removes it and the plan's value applies again.

Domains, Websites, Databases, Emails and FTP limits come only from the plan, change them by [editing the plan](/docs/admin/plans/hosting_plans) or moving the user to another one.

![Overview tab of a user with cards for disk, inodes, CPU, memory, processes, domains, websites, databases, emails and FTP accounts](/img/openadmin-screenshots/accounts/users-stats.png#gh-light-mode-only)
![Overview tab of a user with cards for disk, inodes, CPU, memory, processes, domains, websites, databases, emails and FTP accounts](/img/openadmin-screenshots/accounts/users-stats_dark.png#gh-dark-mode-only)

Open the **Resource usage** tab to see the user's past resource usage: Date, CPU %, CPU usage, Memory %, Memory usage, Tasks and Warning. Use the search box to filter the rows. **Raw** shows the log as it is in the file, **Formatted** goes back to the table, and **Download** saves it as a `.jsonl` file.

If the usage stats stopped being collected, the tab says so and shows when the newest data is from. Check that the cron service is running and the `opencli docker-collect_stats` schedule on [Scheduled actions](/docs/admin/advanced/crons/).

![Resource usage tab of a user with the past CPU, memory and tasks, and the Formatted, Raw and Download buttons](/img/openadmin-screenshots/accounts/users-history.png#gh-light-mode-only)
![Resource usage tab of a user with the past CPU, memory and tasks, and the Formatted, Raw and Download buttons](/img/openadmin-screenshots/accounts/users-history_dark.png#gh-dark-mode-only)


### Services

Services tab displays all user services (docker containers). Columns can be toggled with the **Show columns** button and include:

- Service name
- Docker Image name and tag
- Published ports
- Environment variables (sensitive values such as passwords are masked and can be revealed on click)
- CPU, memory and processes (PIDs), each with the current usage and the limit
- Actions, including a terminal link to run podman exec commands in that service.

Click the arrows next to Name, Image, CPU, Memory or PIDs to sort the services.

Click the pencil next to a service's CPU, Memory or PIDs to change its limit, it's saved without reloading the page and applied to the running container right away. `0` removes a process limit right away. For CPU or memory, `0` is saved and the page offers to restart the service, since a running container can't drop those limits. Restarting it recreates the container with the new limits.

Click a service name to see its details: status (green running, yellow starting or paused, red stopped or not created), when it started, restarts, image, restart policy, what it depends on, networks with their IPs, ports, volumes, command and healthcheck. **Edit service** in the details opens just that service's part of `docker-compose.yml` and the `.env` variables it uses, one field each. Variables that pick an image tag are a select of the tags on Docker Hub, and ports are read only since OpenPanel sets them. The changes are checked before they're saved, then the page offers to restart the service so they apply.

An 'Edit Services' button also lets Administrators edit the raw service configuration of the whole account.

![Services tab listing the user containers with their status, CPU, memory and process limits and actions](/img/openadmin-screenshots/accounts/users-services.png#gh-light-mode-only)
![Services tab listing the user containers with their status, CPU, memory and process limits and actions](/img/openadmin-screenshots/accounts/users-services_dark.png#gh-dark-mode-only)

#### Bulk actions

Tick the checkbox of one or more services, or the checkbox in the table header to select all services shown by the current search. A bar appears at the bottom of the page with the number selected, a **Clear** link and these actions:

![Two services of a user selected with the bulk actions bar offering Start, Stop, Restart, Edit CPU, Edit RAM and Edit PIDs](/img/openadmin-screenshots/accounts/users-services-bulk.png#gh-light-mode-only)
![Two services of a user selected with the bulk actions bar offering Start, Stop, Restart, Edit CPU, Edit RAM and Edit PIDs](/img/openadmin-screenshots/accounts/users-services-bulk_dark.png#gh-dark-mode-only)

| Action | What it does |
|---|---|
| **Start** | Starts the selected services. |
| **Stop** | Stops the selected services. |
| **Restart** | Restarts the selected services. |
| **Edit CPU** | Sets the CPU limit (cores) you enter, `0` means unlimited. |
| **Edit RAM** | Sets the memory limit in GB you enter, `0` means unlimited. |
| **Edit PIDs** | Sets the max number of processes you enter, `0` means unlimited. |

Click an action, confirm it, and it runs on the selected services one after another. When it's done the page reloads with a notice listing the services it worked for, or which ones failed and why.

### Storage

Storage tab displays data from the [podman system df](https://docs.podman.io/en/latest/markdown/podman-system-df.1.html) command run as the user.

- Volumes: the user's files, databases and other data. Click **Show volumes** to open the [Volumes](#volumes) tab.
- Containers: changes the user's containers made on top of their images. Click **Show services** to open the [Services](#services) tab.
- Images: only the images the user pulled themselves. The images every account gets from the server's shared image store belong to root and aren't counted in the user's disk usage.

![Storage tab with the disk space used by the account's images, containers and volumes](/img/openadmin-screenshots/accounts/users-storage.png#gh-light-mode-only)
![Storage tab with the disk space used by the account's images, containers and volumes](/img/openadmin-screenshots/accounts/users-storage_dark.png#gh-dark-mode-only)

### Volumes

Volumes tab lists the user's podman volumes, biggest first, with the total count and size at the top:

- **Volume**: the volume name and its description, for example *This volume holds the mysql/mariadb databases.*
- **Purpose**: what the volume is for: storage, database or configuration.
- **Used by**: the containers that mount the volume, with a green dot when the container is running. Hover a container to see the path it's mounted at.
- **Created**: when the volume was created.
- **Size**: the disk space the volume uses.

Click a volume to see its mountpoint on the server, driver and scope, compose project, number of links, exact size in bytes, every container that mounts it (path inside the container and whether it's read-write or read-only), and all of its labels and options. **Refresh** reloads the list.

### Overview

Below the usage statistics, the Overview tab displays the account's details. Hover a field to see what it is from its info icon, and click the pencil to change it in place, **Cancel** closes it without saving.

![Account details on the Overview tab with a pencil on each field that can be changed in place](/img/openadmin-screenshots/accounts/users-info.png#gh-light-mode-only)
![Account details on the Overview tab with a pencil on each field that can be changed in place](/img/openadmin-screenshots/accounts/users-info_dark.png#gh-dark-mode-only)

| Field | What you can do |
|---|---|
| **Username** | The name the user logs in with and sees in the user panel. Click the pencil to rename the account. On the server the account goes by its Docker context. |
| **Password** | Never shown. Click the pencil to set a new one or **Generate** one. |
| **Email address** | Where password resets and notifications go, change it with the pencil. |
| **2FA status** | Whether the user signs in with a second factor, the pencil turns it off. |
| **Plan** | Pick another plan from the select. Changing it puts the plan's CPU, memory and process limits back on the account. |
| **Reseller** | The reseller that owns the account, or None. Only Administrators can change it. |
| **Locale** | Language of the user panel. |
| **Setup time** | When the account was created. |
| **IP address** | The shared server IP or a dedicated one, pick it from the select. |
| **Web server** | Can only be changed while the account has no domains. |
| **Default PHP version**, **Database type**, **Varnish caching** | Change them with their pencil. |
| **Docker context**, **User ID (UID)**, **Home dir**, **Server** | Where the account lives on the server, read only. |
| **Custom message** | Shown to the user at the top of their OpenPanel dashboard. The field shows the start of it, the pencil opens the editor with a preview of how it looks on the user's dashboard. |


### Permissions

The Permissions tab lets Administrators view and, for individual users, override which OpenPanel features/pages are enabled. By default a user's permissions follow their hosting plan's defaults; switching to **Custom** mode allows enabling or disabling individual features for that user only, independent of the plan. Plan-wide feature defaults are managed separately in Feature Manager.

![Permissions tab where the enabled OpenPanel features follow the plan or are set per user](/img/openadmin-screenshots/accounts/users-permissions.png#gh-light-mode-only)
![Permissions tab where the enabled OpenPanel features follow the plan or are set per user](/img/openadmin-screenshots/accounts/users-permissions_dark.png#gh-dark-mode-only)

### Activity

Displays [users activity log](/docs/panel/security/account_activity/).

- Date
- Action performed
- IP Address

![Activity Log tab with the date and the action performed](/img/openadmin-screenshots/accounts/users-activity.png#gh-light-mode-only)
![Activity Log tab with the date and the action performed](/img/openadmin-screenshots/accounts/users-activity_dark.png#gh-dark-mode-only)

### Login log

Displays a log of successful logins for the user, separate from the general Activity log:

- Date
- Country
- IP Address

![Login Log tab with the date, country and IP address of each login](/img/openadmin-screenshots/accounts/users-logins.png#gh-light-mode-only)
![Login Log tab with the date, country and IP address of each login](/img/openadmin-screenshots/accounts/users-logins_dark.png#gh-dark-mode-only)

### Export

The Export tab has two options:

- **Generate full account backup** – Creates a compressed archive of the account's home directory, databases, domains, websites, email, FTP, DNS zones, SSL certificates, cronjobs and containers/images. Previously generated backups are listed below, where they can be downloaded or deleted.

![Export tab with the Generate full account backup option and the list of existing backups](/img/openadmin-screenshots/accounts/users-export.png#gh-light-mode-only)
![Export tab with the Generate full account backup option and the list of existing backups](/img/openadmin-screenshots/accounts/users-export_dark.png#gh-dark-mode-only)

- **Transfer to another server** (Enterprise license only) – Migrates the user account, along with all its containers and data, to another OpenPanel server over SSH. You provide the remote server's address/port and root SSH credentials, and can optionally enable "Live Transfer" so that once the migration completes, the account is automatically suspended on the current server and its domains' DNS is updated to point to the new server.

![Transfer to another server form on the Export tab with the remote server, SSH credentials and the Live Transfer option](/img/openadmin-screenshots/accounts/users-transfer.png#gh-light-mode-only)
![Transfer to another server form on the Export tab with the remote server, SSH credentials and the Live Transfer option](/img/openadmin-screenshots/accounts/users-transfer_dark.png#gh-dark-mode-only)

### Suspend

<Tabs>
  <TabItem value="openadmin-user-suspend" label="With OpenAdmin" default>

Suspending an account will immediately disable the user's access to the OpenPanel. This action involves pausing the user's Docker container and revoking access to their email, website, and other associated services. Please be aware of the immediate impact before proceeding.

Users can't log in to their email or FTP accounts or send email, new email still arrives. Unsuspend turns everything on again with the same passwords.

To suspend a user, open the "Suspend" tab on that user's page. It lists what happens to the account. Type the username to confirm, then click the **Suspend account** button.

![Suspend tab asking to type the username before suspending the account](/img/openadmin-screenshots/accounts/users-suspend.png#gh-light-mode-only)
![Suspend tab asking to type the username before suspending the account](/img/openadmin-screenshots/accounts/users-suspend_dark.png#gh-dark-mode-only)

  </TabItem>
  <TabItem value="CLI-user-suspend" label="With OpenCLI">

To suspend (temporary disable access) to user, run the following command:

```bash
opencli user-suspend <USERNAME>
```
Example:

```bash
opencli user-suspend filip
```


  </TabItem>
</Tabs>

### Unsuspend

<Tabs>
  <TabItem value="openadmin-user-unsuspend" label="With OpenAdmin" default>

For a suspended user, the row of tabs on the user's page is replaced with a single **Unsuspend** button. Click it to restore access for the user.

  </TabItem>
  <TabItem value="CLI-user-unsuspend" label="With OpenCLI">
    
To unsuspend (enable access) to user, run the following command:

```bash
opencli user-unsuspend <USERNAME>
```

Example:
```bash
opencli user-unsuspend filip
```

  </TabItem>
</Tabs>


### Reset password

<Tabs>
  <TabItem value="openadmin-users-reset" label="OpenAdmin" default>

To reset password for a user, open the user, hover **Password** on the Overview tab and click the pencil. Type the new password or click **Generate**, then **Save**.


  </TabItem>
  <TabItem value="CLI-users-reset" label="OpenCLI">

To reset the password for a OpenPanel user, you can use the `user-password` command:

```bash
opencli user-password <USERNAME> <NEW_PASSWORD>
```

Use the `--ssh` flag to also change the password for the SSH user in the container.

Example:

```bash
opencli user-password filip Ty7_K8_M2 --ssh
```

  </TabItem>
  <TabItem value="API-users-reset" label="API">

To reset password for an OpenPanel user, use the following api call:

```bash
curl -X PATCH http://PANEL:2087/api/users/USERNAME_HERE -H "Content-Type: application/json" -H "Authorization: Bearer JWT_TOKEN_HERE" -d '{"password": "NEW_PASSWORD_HERE"}'
```
  </TabItem>
</Tabs>



### Rename

<Tabs>
  <TabItem value="openadmin-user-username" label="With OpenAdmin" default>

To rename a user, open the user, hover **Username** on the Overview tab, click the pencil, type the new name and click **Save**.


  </TabItem>
  <TabItem value="CLI-user-email" label="With OpenCLI">

To change username for a user run the following command:

```bash
opencli user-rename <old_username> <new_username>
```

Example:

```bash
#opencli user-rename stefan pejcic
User 'stefan' successfully renamed to 'pejcic'.
```
  </TabItem>
</Tabs>


### Change package

<Tabs>
  <TabItem value="openadmin-user-plan" label="With OpenAdmin" default>

To change a package for a user, open the user, hover **Plan** on the Overview tab, click the pencil, pick the new hosting plan and click **Save**.

  </TabItem>
  <TabItem value="CLI-user-plan" label="With OpenCLI">

To change a package for a user run the following command:

```bash
opencli user-change_plan <USERNAME> '<NEW_PLAN_NAME>'
```
  </TabItem>
</Tabs>


### Change email

<Tabs>
  <TabItem value="openadmin-user-email" label="With OpenAdmin" default>

To change email address for a user, open the user, hover **Email address** on the Overview tab, click the pencil, type the new address and click **Save**.

  </TabItem>
  <TabItem value="CLI-user-email" label="With OpenCLI">

To change email address for a user run the following command:

```bash
opencli user-email <USERNAME> <NEW_EMAIL>
```

Example:

```bash
#opencli user-email stefan stefan@pejcic.rs
Email for user stefan updated to stefan@pejcic.rs.
```
  </TabItem>
</Tabs>



### Login to OpenPanel

To auto-login to a user's OpenPanel account, click **Log in as user** at the top of the user's page.
 

### Delete user


<Tabs>
  <TabItem value="openadmin-user-delete" label="With OpenAdmin" default>

To delete a user, open the "Delete" tab for that user. It lists what is deleted, and **Make a backup first** opens the export. Type the username to confirm, then click **Delete account permanently**.

![Delete tab asking to type the username before deleting the account permanently](/img/openadmin-screenshots/accounts/users-delete.png#gh-light-mode-only)
![Delete tab asking to type the username before deleting the account permanently](/img/openadmin-screenshots/accounts/users-delete_dark.png#gh-dark-mode-only)


  </TabItem>
  <TabItem value="CLI-user-delete" label="With OpenCLI">
    
To delete a user and all his data run the following command:

```bash
opencli user-delete <USERNAME>
```

add `-y` flag to disable prompt.

Example:
```bash
opencli user-delete filip -y
```

  </TabItem>
</Tabs>


:::danger
This action is irreversible and will permanently delete all user data.
:::

