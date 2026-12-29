---
sidebar_position: 1
---

# User packages

Hosting plans set limits for users. 

## List hosting plans

<Tabs>
  <TabItem value="openadmin-plan-list" label="With OpenAdmin" default>


To list existing plans navigate to **Hosting plans > User packages**:


| Field              | Description                                                               |
| ------------------ | ------------------------------------------------------------------------- |
| **Name**      | Display name of the plan.            |
| **Description**   | Optional plan description, shown to users on their Server Information page. |
| **Memory**            | Physical Memory (RAM) in GB allocated to the user on this hosting plan.     |
| **CPU**            | Number of CPU cores dedicated to the user on this hosting plan.             |
| **Disk**     | Disk space in GB allocated for all user files.           |
| **Inodes**   | Limits the total number of files allowed for the user.   |
| **Port speed**            | Maximum bandwidth (port speed) for the user, in mbit/s.     |
| **Domains**  | Total number of domain names allowed per user on the plan.                  |
| **Websites** | Total number of websites (WordPress, Website Builder, NodeJS, Python) per user on the plan.   |
| **Databases** | Total number of MySQL and PostgreSQL databases allowed per user on the plan. The limit applies separately to each database engine.              |
| **Email accounts** | Total number of email accounts that user can create on the plan.              |
| **Mailbox quota** | Max mailbox size for email accounts that user can set on this plan.              |
| **Max hourly emails** | Max number of emails that all addresses under this account can send within one hour.              |
| **FTP accounts** | Total number of ftp accounts that user can create on the plan.             |
| **Feature set** | [Feature Sets](/docs/admin/plans/feature-manager) determine which pages users can access from the OpenPanel interface.               |
| **Used by** | Number of users currently on this plan. Click the number to view those users. |

![User Packages page listing hosting plans with their memory, CPU, disk, inodes, port speed and other limits](/img/openadmin-screenshots/plans/hosting_plans-list.png#gh-light-mode-only)
![User Packages page listing hosting plans with their memory, CPU, disk, inodes, port speed and other limits](/img/openadmin-screenshots/plans/hosting_plans-list_dark.png#gh-dark-mode-only)



  </TabItem>
  <TabItem value="CLI-plan-list" label="With OpenCLI">

To list all current hosting packages (plans) run:

```bash
opencli plan-list
```

Example output:
```bash
[root@fajlovi ~]# opencli plan-list
+----+----------------+------------------------+---------------+----------------+-------------+-----------+------------+--------------+----------+------+------+-----------+-------------+-----------------+------------------+
| id | name           | description            | domains_limit | websites_limit | email_limit | ftp_limit | disk_limit | inodes_limit | db_limit | cpu  | ram  | bandwidth | feature_set | max_email_quota | max_hourly_email |
+----+----------------+------------------------+---------------+----------------+-------------+-----------+------------+--------------+----------+------+------+-----------+-------------+-----------------+------------------+
|  1 | Standard plan  | Small plan for testing |             0 |             10 |           0 |         0 | 5 GB       |      1000000 |        0 | 2    | 2g   |        10 | basic       | 0               | 0                |
|  2 | Developer Plus | 4 cores, 6G ram        |             0 |             10 |           0 |         0 | 20 GB      |      2500000 |        0 | 4    | 6g   |       100 | default     | 0               | 1000             |
+----+----------------+------------------------+---------------+----------------+-------------+-----------+------------+--------------+----------+------+------+-----------+-------------+-----------------+------------------+

```

You can also format the data as JSON:

```bash
opencli plan-list --json
```

  </TabItem>
</Tabs>

## Bulk actions

Tick the checkbox of one or more plans, or the checkbox in the table header to select all plans shown by the current search. A bar appears at the bottom of the page with the number selected, a **Clear** link and these actions:

![Two hosting plans selected with the bulk actions bar offering Update and Delete](/img/openadmin-screenshots/plans/hosting_plans-bulk.png#gh-light-mode-only)
![Two hosting plans selected with the bulk actions bar offering Update and Delete](/img/openadmin-screenshots/plans/hosting_plans-bulk_dark.png#gh-dark-mode-only)

| Action | What it does |
|---|---|
| **Update** | Sets one limit on all selected plans: pick the limit (disk, inodes, CPU, memory, port speed, domains, websites, databases, email accounts, max email quota, max emails per hour, FTP accounts or feature set) and enter the new value. The other limits of each plan stay as they are, and users on the plans get the new limit too. |
| **Delete** | Deletes the selected plans. Plans that still have users on them are skipped, move their users to another plan first. |

![Update step of the bulk actions bar with the limit to change set to CPU (cores) and the new value](/img/openadmin-screenshots/plans/hosting_plans-bulk-update.png#gh-light-mode-only)
![Update step of the bulk actions bar with the limit to change set to CPU (cores) and the new value](/img/openadmin-screenshots/plans/hosting_plans-bulk-update_dark.png#gh-dark-mode-only)

Values are checked the same way as on the Edit plan page: limits are whole numbers of 0 or more, and the max email quota is a number followed by K, M, G or T, like `1G`.

Click an action, confirm it, and it runs on the selected plans one after another. When it's done the page reloads with a notice listing the plans it worked for, or which ones failed and why.

## Create a plan

<Tabs>
  <TabItem value="openadmin-plan-new" label="With OpenAdmin" default>

To create a new hosting package, click the **Create new** button and configure the desired limits:

To start from the limits of another plan, pick it under **Copy from an existing plan**. It fills in the limits and the feature set, the name and description stay empty. Resellers can copy only plans they created.

Click **∞** in a field for no limit, it's the same as entering `0`. Under disk, CPU and memory you see how much the server has, and a warning when the plan has more than that. Port speed shows the speed of the network card when the server knows it, most VPSes don't. Your provider can give you less than the card supports.

If the plan can't be created, for example because the name is taken, the form stays open with everything you entered.


* **Name** – Plan name.
* **Description** – Optional plan description. It is visible to users on their Server Information page, not just to admins.
* **Disk** – Disk space in GB to allocate for user services, files and logs. Use `0` for unlimited.
* **Inodes** – Total number of files to allow the user on this plan. Use `0` for unlimited.
* **CPU cores** – Limits the total CPU (cores) used by all of the user's running services combined. Set to `0` for unlimited, the user can then use all cores but 2.
* **Memory** – Limits the total memory (in GB) used by all of the user's running services combined, swap isn't used. Set to `0` for unlimited, the user is then slowed down above 80% of the server's RAM and stopped at 90%. The process limit follows the memory limit.
* **Port speed** – Bandwidth (port speed) limit, in Mbit/s, for the user's services.
* **Domains** – Total number of domains: primary, addons, aliases. Subdomains are excluded.
* **Websites** – Max number of websites the user can install/manage on this plan. Includes WordPress, NodeJS, Python and Website Builder. Use `0` for unlimited.
* **Databases** – Max number of MySQL and PostgreSQL databases the user can have on this plan. The limit applies separately to each engine (e.g. a value of `10` allows up to 10 MySQL databases *and* up to 10 PostgreSQL databases). Use `0` for unlimited.
* **Email Accounts** – Max number of email accounts the user can create and manage on this plan. Use `0` for unlimited.
* **Mailbox quota** – Max mailbox size for email accounts that user can set on this plan. Enter a number and pick KB, MB, GB or TB, or use `0` for unlimited.
* **Max hourly emails** – Max number of emails that all addresses under this account can send within one hour. Use `0` for unlimited. The limit of each domain can be changed in [Emails > Domain Limits](/docs/admin/emails/domain-limits).
* **FTP accounts** – Max number of FTP accounts the user can create and manage on this plan. Use `0` for unlimited.
* **Feature set** – Feature set that determines which features users on this plan have access to.

![New Package form with name, description, disk, inodes, CPU, memory, port speed, domains, websites, databases, email, FTP and feature set fields](/img/openadmin-screenshots/plans/hosting_plans-new.png#gh-light-mode-only)
![New Package form with name, description, disk, inodes, CPU, memory, port speed, domains, websites, databases, email, FTP and feature set fields](/img/openadmin-screenshots/plans/hosting_plans-new_dark.png#gh-dark-mode-only)

</TabItem>
<TabItem value="CLI-plan-new" label="With OpenCLI">
    
To create a new plan run the following command:

```bash
pencli plan-create name"<TEXT>" description="<TEXT>" emails=<COUNT> ftp=<COUNT> domains=<COUNT> websites=<COUNT> disk=<COUNT> inodes=<COUNT> databases=<COUNT> cpu=<COUNT> ram=<COUNT> bandwidth=<COUNT> feature_set=<NAME> max_email_quota=<COUNT> max_hourly_email=<COUNT>
```

Example:
```bash
opencli plan-create name="New Plan" description="This is a new plan" emails=100 ftp=50 domains=20 websites=30 disk=100 inodes=100000 databases=10 cpu=4 ram=8 bandwidth=100 feature_set=default max_email_quota=2G max_hourly_email=1000
```

  </TabItem>
</Tabs>


## Modify plan

To change plan limits, go to **Hosting plans > User packages**, click the **...** (kebab) menu at the end of the plan's row, choose **Edit**, and set the new limits.

![Row menu of a hosting plan that is in use, with the Edit option](/img/openadmin-screenshots/plans/hosting_plans-menu.png#gh-light-mode-only)
![Row menu of a hosting plan that is in use, with the Edit option](/img/openadmin-screenshots/plans/hosting_plans-menu_dark.png#gh-dark-mode-only)

![Edit plan page with the limits of an existing hosting package](/img/openadmin-screenshots/plans/hosting_plans-edit.png#gh-light-mode-only)
![Edit plan page with the limits of an existing hosting package](/img/openadmin-screenshots/plans/hosting_plans-edit_dark.png#gh-dark-mode-only)


Under the title you see how many users are on the plan, and who they are when there are 10 or fewer. Click the number to open them on the Users page.

When the plan has users and you change its disk, inodes, CPU, memory, port speed or max hourly emails, saving asks who gets the new limits. The question lists the users on the plan, or links to them when there are more than 10:

- **Apply to existing users** – new users and everyone already on the plan.
- **Only new users** – users already on the plan keep their current limits. To apply the new ones to them later, use [`opencli plan-apply`](/docs/opencli/plan/#apply-plan).

All other limits and the feature set always change for everyone on the plan. Port speed is set again from the plan after a server reboot, and max hourly emails whenever email limits are regenerated, so existing users get the new values of those two then.

## List users on plan

<Tabs>
  <TabItem value="openadmin-plan-usage" label="With OpenAdmin" default>

To view all users that are currently using a hosting package, click the number shown in the **Used by** column for that plan on the User Packages page - this opens the Users list already filtered to that package. Alternatively, on the Users page, sort the table by the **Package** column, or type the package name in the search field.


![Users page filtered to the users on one hosting plan](/img/openadmin-screenshots/plans/hosting_plans-usage.png#gh-light-mode-only)
![Users page filtered to the users on one hosting plan](/img/openadmin-screenshots/plans/hosting_plans-usage_dark.png#gh-dark-mode-only)

  </TabItem>
  <TabItem value="CLI-plan-usage" label="With OpenCLI">
    
List all users that are currently using a plan:

```bash
opencli plan-usage
```

Example:
```bash
[root@fajlovi ~]# opencli plan-usage 'Standard plan'
+----+----------------------------------+----------------------+---------------+---------------------+
| id | username                         | email                | plan_name     | registered_date     |
+----+----------------------------------+----------------------+---------------+---------------------+
|  3 | forums                           | stefan@openpanel.com | Standard plan | 2025-05-08 19:25:47 |
| 19 | radovan                          | radovan@jecmenica.rs | Standard plan | 2025-05-29 07:47:15 |
+----+----------------------------------+----------------------+---------------+---------------------+
```

You can also format the data as JSON:

```bash
opencli plan-usage --json
```
  </TabItem>
</Tabs>

## Delete plan

<Tabs>
  <TabItem value="openadmin-plan-delete" label="With OpenAdmin" default>
    
To delete a hosting package, click the **...** (kebab) menu at the end of the package's row and choose **Delete**. The **Delete** option only appears in the menu when the package has no users assigned to it.

![Row menu of a hosting plan that is in use, with the Edit option](/img/openadmin-screenshots/plans/hosting_plans-menu.png#gh-light-mode-only)
![Row menu of a hosting plan that is in use, with the Edit option](/img/openadmin-screenshots/plans/hosting_plans-menu_dark.png#gh-dark-mode-only)


  </TabItem>
  <TabItem value="CLI-plan-delete" label="With OpenCLI">

To delete a hosting plan: 

```bash
opencli plan-delete <PLAN_NAME> 
```

Example:
```bash
opencli plan-delete 'Standard plan'
```
  </TabItem>
</Tabs>

Note: A package cannot be deleted if it has users assigned to it.

Need a starting point? See [Suggested hosting plan limits](/docs/articles/hosting-business/hosting-plan-templates/).
