---
sidebar_position: 4
---

# Plans

Scripts for creating and editing hosting plans (packages).

:::tip Multi-Server
On a Multi-Server master these commands also reach the other servers, see [OpenCLI on Multi-Server](/docs/opencli/intro/#multi-server).
:::

## List Plans

To list all current hosting packages (plans) run:

```bash
opencli plan-list
```

<details>
  <summary>Example output</summary>

```bash
# opencli plan-list
+----+----------------+------------------------+---------------+----------------+-------------+-----------+------------+--------------+----------+-----+-----+-----------+-------------+-----------------+------------------+----------------+-----------------------------+
| id | name           | description            | domains_limit | websites_limit | email_limit | ftp_limit | disk_limit | inodes_limit | db_limit | cpu | ram | bandwidth | feature_set | max_email_quota | max_hourly_email | upsell_plan_id | upsell_url                  |
+----+----------------+------------------------+---------------+----------------+-------------+-----------+------------+--------------+----------+-----+-----+-----------+-------------+-----------------+------------------+----------------+-----------------------------+
|  1 | Standard plan  | Small plan for testing |             0 |             10 |           0 |         0 | 5 GB       |      1000000 |        0 | 2   | 2g  |       100 | basic       | 10G             |              100 |              2 | NULL                        |
|  2 | Developer Plus | 4 cores, 6G ram        |             0 |             10 |           0 |         0 | 10 GB      |      1000000 |        0 | 4   | 6g  |       500 | default     | 0               |                0 | NULL           | https://example.com/upgrade |
+----+----------------+------------------------+---------------+----------------+-------------+-----------+------------+--------------+----------+-----+-----+-----------+-------------+-----------------+------------------+----------------+-----------------------------+
```
</details>

The `upsell_plan_id` and `upsell_url` columns are added by OpenAdmin and hold the plan's [upsell plan](/docs/admin/plans/hosting_plans/) and its upgrade URL, used on Enterprise for the **Dashboard > Upgrade** page and the *Upgrade to* section in limit emails.

You can also format the data as JSON:

```bash
opencli plan-list --json
```

<details>
  <summary>Example output</summary>

```bash
# opencli plan-list --json
[
  {
    "id": "1",
    "name": "Standard plan",
    "description": "Small plan for testing",
    "domains_limit": "0",
    "websites_limit": "10",
    "email_limit": "0",
    "ftp_limit": "0",
    "disk_limit": "5 GB",
    "inodes_limit": "1000000",
    "db_limit": "0",
    "cpu": "2",
    "ram": "2g",
    "bandwidth": "100",
    "feature_set": "basic",
    "max_email_quota": "10G",
    "max_hourly_email": "100",
    "upsell_plan_id": "2",
    "upsell_url": null
  }
]
```
</details>

## Create Plan

To create a new plan run the following command:

```bash
opencli plan-create name="<TEXT>" description="<TEXT>" emails=<COUNT> ftp=<COUNT> domains=<COUNT> websites=<COUNT> disk=<COUNT> inodes=<COUNT> databases=<COUNT> cpu=<COUNT> ram=<COUNT> bandwidth=<COUNT> feature_set=<NAME> max_email_quota=<COUNT> max_hourly_email=<COUNT> [reseller=<USERNAME>]
```

| Parameter           | Description                                      | Type    | Notes                                                         |
|---------------------|--------------------------------------------------|---------|---------------------------------------------------------------|
| `name`              | Name of the plan                                 | String  | No spaces                                                     |
| `description`       | Plan description                                 | String  | Use quotes for multiple words                                 |
| `feature_set`       | Feature set assigned to the plan                 | String  | Must match an existing feature set name                       |
| `emails`            | Max number of email accounts                     | Integer | `0` for unlimited                                             |
| `max_email_quota`   | Max size per email account                       | String  | Integer followed by `B`, `k`, `M`, `G`, or `T`; `0` unlimited |
| `max_hourly_email`  | Max outgoing emails per hour, across all domains | Integer |                                                               |
| `ftp`               | Max number of FTP accounts                       | Integer | `0` for unlimited                                             |
| `domains`           | Max number of domains                            | Integer | `0` for unlimited                                             |
| `websites`          | Max number of websites                           | Integer | `0` for unlimited                                             |
| `disk`              | Disk space limit in GB                           | Integer |                                                               |
| `inodes`            | Max number of inodes                             | Integer | `0` for unlimited (minimum recommended: 250000)               |
| `databases`         | Max number of databases                          | Integer | `0` for unlimited                                             |
| `cpu`               | CPU core limit                                   | Integer |                                                               |
| `ram`               | RAM limit in GB                                  | Integer |                                                               |
| `bandwidth`         | Port speed in Mbit/s                             | Integer |                                                               |
| `reseller`          | Reseller that can use this plan                  | String  | Optional, username of an existing reseller                    |

Example:
```bash
opencli plan-create name="New Plan" description="This is a new plan" emails=100 ftp=50 domains=20 websites=30 disk=100 inodes=100000 databases=10 cpu=4 ram=8 bandwidth=100 feature_set=default max_email_quota=2G max_hourly_email=1000
```

<details>
  <summary>Example output</summary>

```bash
# opencli plan-create name="New Plan" description="This is a new plan" emails=100 ftp=50 domains=20 websites=30 disk=100 inodes=100000 databases=10 cpu=4 ram=8 bandwidth=100 feature_set=default max_email_quota=2G max_hourly_email=1000
Plan New Plan created successfully.
```
</details>

## List Users on Plan

List all users that are currently using a plan:

```bash
opencli plan-usage <PLAN_NAME>
```

<details>
  <summary>Example output</summary>

```bash
# opencli plan-usage 'Standard plan'
+----+----------+-------------------+---------------+---------------------+
| id | username | email             | plan_name     | registered_date     |
+----+----------+-------------------+---------------+---------------------+
|  3 | demo     | stefan@netops.com | Standard plan | 2025-04-28 14:47:52 |
|  4 | dummy    | dummy             | Standard plan | 2025-04-28 15:20:19 |
+----+----------+-------------------+---------------+---------------------+

```
</details>

You can also format the data as JSON:

```bash
opencli plan-usage <PLAN_NAME> --json
```
An empty array `[]` is returned when no users are on the plan.

<details>
  <summary>Example output</summary>

```bash
# opencli plan-usage 'Standard plan' --json
[
  {
    "id": "3",
    "username": "demo",
    "email": "stefan@netops.com",
    "plan_name": "Standard plan",
    "registered_date": "2025-04-28 14:47:52"
  }
]
```
</details>


## Delete Plan

Delete a plan if no users are currently using it.

```bash
opencli plan-delete <PLAN_NAME> 
```

<details>
  <summary>Example output</summary>
  
```bash
# opencli plan-delete 'ubuntu_nginx_mysql'
Plan 'ubuntu_nginx_mysql' deleted successfully.
```
</details>

TIP: use `'` or `"` around the plan name if it contains spaces: `"plan name here"`.

`--json` flag can be passed to return the response as JSON.

<details>
  <summary>Example output</summary>

```bash
# opencli plan-delete 'ubuntu_nginx_mysql'  --json
{"message": "Plan 'ubuntu_nginx_mysql' deleted successfully."}
```
</details>


## Edit Plan

Change plan limits.

```bash
opencli plan-edit id=<ID> name="<TEXT>" description="<TEXT>" emails=<COUNT> ftp=<COUNT> domains=<COUNT> websites=<COUNT> disk=<COUNT> inodes=<COUNT> databases=<COUNT> cpu=<COUNT> ram=<COUNT> bandwidth=<COUNT> feature_set=<NAME> max_email_quota=<COUNT> max_hourly_email=<COUNT> [--no-apply] [--debug]
```

| Parameter           | Description                                      | Type    | Notes                                                         |
|---------------------|--------------------------------------------------|---------|---------------------------------------------------------------|
| `id`                | ID of the plan to edit                           | Integer | Required                                                      |
| `name`              | Name of the plan                                 | String  | No spaces                                                     |
| `description`       | Plan description                                 | String  | Use quotes for multiple words                                 |
| `feature_set`       | Feature set assigned to the plan                 | String  | Must match an existing feature set name                       |
| `emails`            | Max number of email accounts                     | Integer | `0` for unlimited                                             |
| `max_email_quota`   | Max size per email account                       | String  | Integer followed by `B`, `k`, `M`, `G`, or `T`; `0` unlimited |
| `max_hourly_email`  | Max outgoing emails per hour, across all domains | Integer |                                                               |
| `ftp`               | Max number of FTP accounts                       | Integer | `0` for unlimited                                             |
| `domains`           | Max number of domains                            | Integer | `0` for unlimited                                             |
| `websites`          | Max number of websites                           | Integer | `0` for unlimited                                             |
| `disk`              | Disk space limit in GB                           | Integer |                                                               |
| `inodes`            | Max number of inodes                             | Integer | `0` for unlimited (minimum recommended: 250000)               |
| `databases`         | Max number of databases                          | Integer | `0` for unlimited                                             |
| `cpu`               | CPU core limit                                   | Integer |                                                               |
| `ram`               | RAM limit in GB                                  | Integer |                                                               |
| `bandwidth`         | Port speed in Mbit/s                             | Integer |                                                               |



<details>
  <summary>Example output</summary>

```bash
# opencli plan-edit --debug id=1 name="New Plan" description="This is a new plan" emails=100 ftp=50 domains=20 websites=30 disk=100 inodes=100000 databases=10 cpu=4 ram=8 bandwidth=100 feature_set="default" max_email_quota="2G" max_hourly_email=1000
+===================================+
| PLAN ID: 1
+===================================+
Old Plan Name:        Standard plan
Old Disk Limit:       5 GB
Old Inodes Limit:     1000000
Old CPU:              2
Old RAM:              2g
Old Bandwidth:        10
Old max_hourly_email: 100
Old feature set:      basic
+===================================+
New plan information:
Name:                 New Plan
Description:          This is a new plan
Feature set:          default
Disk limit:           100 GB
Inodes limit:         100000
CPU:                  4 cores
RAM:                  8g
Bandwidth:            100
FTP accounts:         50
Email accounts:       100
Max email quota:      2G
Max hourly email:     1000
Total domains:        20
Total websites:       30
Total databases:      10
+===================================+
...
Plan ID 1 updated successfully. Applying new limits to 2 users on this plan..

You can track progress using the command:
tail -f /tmp/opencli_plan_apply_20260924_103000.log
```
</details>

Changed CPU, RAM, disk, inodes, bandwidth and hourly email limits are also applied to users already on the plan, in the background. Add `--no-apply` to leave those users as they are:

<details>
  <summary>Example output</summary>

```bash
# opencli plan-edit id=1 name="New Plan" description="This is a new plan" emails=100 ftp=50 domains=20 websites=30 disk=100 inodes=100000 databases=10 cpu=4 ram=8 bandwidth=100 feature_set="default" max_email_quota="2G" max_hourly_email=1000 --no-apply
Plan ID 1 updated successfully. New limits are not applied to 2 users already on this plan.
To apply them later run: opencli plan-apply 1 --dsk --cpu --ram --net --email --all
```
</details>

All other limits and the feature set are read from the plan, so they change for everyone also with `--no-apply`. The bandwidth limit is set again from the plan after a server reboot, and the hourly email limit whenever email limits are regenerated, so existing users get the new values of those two then.

## Apply Plan

To (re)apply a plan's limits to its users:

```bash
opencli plan-apply <plan_id> <username1> <username2>... [--all] [--debug]
```

<details>
  <summary>Example output</summary>

```bash
# opencli plan-apply 1 stefan
+=============================================================================+
Processing user: stefan (1/1)

- Tasks:      [OK]   Ceiling set to 400 tasks (derived from RAM; /home/stefan/TasksMax overrides).
- Memory:     [OK]   total limit changed to 8GB.
- CPU:        [OK]   total limit changed to 4 core(s).
- Disk        [OK]   total limit changed to 104857600 blocks.
- Inodes:     [OK]   total limit changed to 100000 inodes.
- Emails      [OK]   max hourly emails for all domains limit changed to 1000.
- Bandwidth:[WARN]   Bandwidth limiting is not implemented yet under podman.
+=============================================================================+
Completed!
```
</details>

A limit that couldn't be set shows `[WARN] Not applied` with the reason, and a plan ID that doesn't exist stops the command before anything is changed.

Use `--all` instead of listing usernames to apply it to every user currently on that plan.

By default all limits (CPU, RAM, disk, bandwidth, email) are applied. Restrict it to specific limits with:

- `--cpu` - apply the CPU limit only.
- `--ram` - apply the RAM limit only.
- `--dsk` - apply the disk limit only.
- `--net` - apply the bandwidth limit only.
- `--email` - apply the email rate limit only.

These flags can be combined, e.g. `--cpu --ram` applies only CPU and RAM limits.
