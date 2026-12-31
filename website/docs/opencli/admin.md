---
sidebar_position: 21
---


# Admin

enable/disable the admin panel, reset password, add admin users, etc.

```bash
Usage: opencli admin <command> [options]

Commands:
  on                                            Enable and start the OpenAdmin service.
  off                                           Stop and disable the OpenAdmin service.
  port [new_port]                               Display or update OpenAdmin port.
  log                                           Display the last 25 lines of the OpenAdmin error log.
  logs                                          Display live logs for all OpenAdmin services.
  list                                          List all current admin users.
  new <user> <pass> [--reseller|--super] [--plan=<name>] Add a new user, optionally as a reseller (on a reseller plan) or super admin.
  password <user> <pass>                        Reset the password for the specified admin user.
  update <user> --plan=<name> --allowed_plans=[] --max_accounts=<int> --max_disk_blocks=1000000 Assign a reseller plan and limits.
  update <user> --brand_name=<name> --logo_url=<url> --logo_dark_url=<url> --favicon_url=<url> --support_url=<url> Branding for the accounts a reseller owns.
  update <user> --ns1=<host> --ns2=<host> [--ns3=<host>] [--ns4=<host>] Nameservers for the domains of a reseller's accounts.
  update <user> --theme=<folder>                OpenPanel theme for a reseller's accounts, default for the built-in one.
  sync-account <username|--reseller=<name>>     Save the owner's branding, nameservers and theme in the account again.
  nameservers <username>                        Nameservers set by the account's reseller, nothing when it uses the server's.
  rename <old> <new>                            Change the admin username.
  suspend <user>                                Suspend admin user.
  unsuspend <user>                              Unsuspend admin user.
  delete <user>                                 Delete admin user.
  notifications <command> <param> [value]       Control notification preferences.

  Notifications Commands:
    check                                       Check and write notifications.
    get <param>                                 Get the value of the specified notification parameter.
    update <param> <value>                      Update the specified notification parameter with the new value.

Examples:
  opencli admin on
  opencli admin off
  opencli admin port
  opencli admin port 8443
  opencli admin log
  opencli admin logs
  opencli admin list
  opencli admin new stefan SuperStrong1
  opencli admin new stefan SuperStrong1 --reseller
  opencli admin new stefan SuperStrong1 --reseller --plan=reseller_basic
  opencli admin update stefan --plan=reseller_pro
  opencli admin update stefan --ns1=ns1.example.com --ns2=ns2.example.com
  opencli admin new stefan SuperStrong1 --super
  opencli admin password stefan SuperStrong2
  opencli admin rename stefan pejcic
  opencli admin suspend pejcic
  opencli admin unsuspend pejcic
  opencli admin notifications check
  opencli admin notifications get reboot
  opencli admin notifications update reboot yes
  opencli admin notifications update load 10
  opencli admin notifications update webhook_url https://discord.com/api/webhooks/XXXX/YYYYYYY
  opencli admin notifications update webhook_url "https://discord.com/api/webhooks/XXXX/YYYYYYY https://hooks.slack.com/services/XXX"
```



### Check Status

Check if admin panel is enabled or disabled and display link on which the OpenAdmin is accessibe:

```bash
opencli admin
```

<details>
  <summary>Example output</summary>

```bash
# opencli admin
● OpenAdmin is running and is available on: https://server.example.com:2087/
```
</details>

### Enable / Disable OpenAdmin

OpenAdmin can run in headless mode, that is to say without a front-end UI. This can further save on memory requirements and keep your server secure.

To disable access to the OpenAdmin panel:

```bash
opencli admin off
```

<details>
  <summary>Example output</summary>

```bash
# opencli admin off
Disabling the OpenAdmin...
× OpenAdmin is disabled. To enable it run 'opencli admin on'
```
</details>

To enable access to the OpenAdmin panel:

```bash
opencli admin on
```

<details>
  <summary>Example output</summary>

```bash
# opencli admin on
Enabling the OpenAdmin...
● OpenAdmin is running and is available on: https://server.example.com:2087/
```
</details>

### List Admin users

To view all admin accounts:

```bash
opencli admin list
```

Each line shows the username, role (`admin`, `user` or `reseller`) and whether the account is active (`1`) or suspended (`0`).

<details>
  <summary>Example output</summary>

```bash
# opencli admin list
stefan|admin|1
support|user|1
reseller1|reseller|1
olduser|user|0
```
</details>

### Create new Admin

To create new admin accounts:

```bash
opencli admin new <username> <password>
```

<details>
  <summary>Example output</summary>

```bash
# opencli admin new support SuperStrong1
Admin User 'support' created.
```
</details>

The username must be 5-30 letters, numbers or underscores, and the same rule applies to the new name in `admin rename`. The password must be 6-30 characters without spaces, the same rule OpenAdmin uses, and can't start with `$$`, also for `admin password`.

<details>
  <summary>Example output</summary>

```bash
# opencli admin new support abc
ERROR: Password is invalid. It must be between 6 and 30 characters and can't contain spaces.
       docs: https://openpanel.com/docs/opencli/admin/#create-new-admin
```
</details>


### Create new Reseller

To create new reseller accounts:

```bash
opencli admin new <username> <password> --reseller
```

<details>
  <summary>Example output</summary>

```bash
# opencli admin new reseller1 SuperStrong1 --reseller
Reseller user 'reseller1' created.
```
</details>

To create the reseller on a [Reseller Package](/docs/admin/plans/reseller_packages) add `--plan=<package>`:

```bash
opencli admin new <username> <password> --reseller --plan=<package>
```

<details>
  <summary>Example output</summary>

```bash
# opencli admin new reseller1 SuperStrong1 --reseller --plan=reseller_basic
Reseller user 'reseller1' created.
Reseller reseller1 updated successfully.
```
</details>

### Create Super Admin

To create the super admin account (the `admin` role). Only one super admin can exist:

```bash
opencli admin new <username> <password> --super
```

<details>
  <summary>Example output</summary>

```bash
# opencli admin new stefan SuperStrong1 --super
Super Administrator 'stefan' created.
```
</details>

### Update Reseller

To set allowed plans and limits for a reseller account. Only the flags that are passed are changed:

```bash
opencli admin update <username> --allowed_plans=<id1,id2> --max_accounts=<NUMBER> --max_disk_blocks=<NUMBER>
```

To move the reseller to a [Reseller Package](/docs/admin/plans/reseller_packages) pass `--plan=<package>`. It sets Max Accounts, Max Disk Usage and allowed plans from the package, other flags passed together with it take precedence over the package's values. Moving to a package with fewer accounts or less disk than the reseller already uses is refused:

```bash
opencli admin update <username> --plan=<package>
```


<details>
  <summary>Example output</summary>

```bash
# opencli admin update reseller1 --allowed_plans=1,2 --max_accounts=10
Reseller reseller1 updated successfully.

# opencli admin update reseller1 --plan=reseller_small
Error: Reseller 'reseller1' has 12 accounts, plan 'reseller_small' allows only 10. Remove accounts first.
```
</details>

### Reseller Branding, Nameservers and Theme

These apply to every account the reseller owns. An empty value, for example `--logo_url=`, goes back to the server's:

```bash
opencli admin update <username> --brand_name=<NAME> --logo_url=<URL> --logo_dark_url=<URL> --favicon_url=<URL> --support_url=<URL>
opencli admin update <username> --ns1=<HOSTNAME> --ns2=<HOSTNAME> [--ns3=<HOSTNAME>] [--ns4=<HOSTNAME>]
opencli admin update <username> --theme=<FOLDER>
```

`ns1` and `ns2` have to be set together. The nameservers are used for new domains, for existing ones run [`opencli domains-update_ns --reseller=<name>`](/docs/opencli/domains). `--theme` takes the folder of an installed theme, or `default` for the built-in one.

<details>
  <summary>Example output</summary>

```bash
# opencli admin update reseller1 --brand_name="Example Agency"
Reseller reseller1 updated successfully.

# opencli admin update reseller1 --ns1=ns1.example.com --ns2=ns2.example.com
Reseller reseller1 updated successfully.
Warning: nameserver ns2.example.com doesn't resolve yet, add its A record and glue record at the domain registrar.
```
</details>

The settings are saved in each account. After changing an account's owner directly in the database, save them again:

```bash
opencli admin sync-account <username>
opencli admin sync-account --reseller=<name>
```

To see the nameservers an account gets from its reseller, nothing is printed when it uses the server's:

```bash
opencli admin nameservers <username>
```

<details>
  <summary>Example output</summary>

```bash
# opencli admin nameservers stefan
ns1.example.com
ns2.example.com
```
</details>

### Reset Admin Password

To reset the password for an admin user:

```bash
opencli admin password <username> <new_password>
```

<details>
  <summary>Example output</summary>

```bash
# opencli admin password stefan SuperStrong2
Password for user 'stefan' changed.

===============================================================
● OpenAdmin is running and is available on: https://server.example.com:2087/

- username: stefan
- password: SuperStrong2

===============================================================
```
</details>

### Rename Admin User

To rename an existing admin user:

```bash
opencli admin rename <old_username> <new_username>
```

<details>
  <summary>Example output</summary>

```bash
# opencli admin rename support helpdesk
User 'support' renamed to 'helpdesk'.
```
</details>

### Suspend Admin User

To suspend an existing admin user:

```bash
opencli admin suspend <username>
```

<details>
  <summary>Example output</summary>

```bash
# opencli admin suspend helpdesk
User 'helpdesk' suspended successfully.
```
</details>

### Unsuspend Admin User

To unsuspend an existing admin user:

```bash
opencli admin unsuspend <username>
```

<details>
  <summary>Example output</summary>

```bash
# opencli admin unsuspend helpdesk
User 'helpdesk' unsuspended successfully.
```
</details>

### Delete Admin User

To delete an existing admin user:

```bash
opencli admin delete <username>
```

<details>
  <summary>Example output</summary>

```bash
# opencli admin delete helpdesk
User 'helpdesk' deleted successfully.
```
</details>

:::info
Note: User with 'admin' role can not be deleted.
:::

Deleting a user also removes their passkeys and saved settings. On a multi-server master it also removes the `cluster_<username>` account made for them on every server. A server that can't be reached is listed in a warning:

<details>
  <summary>Example output</summary>

```bash
# opencli admin delete helpdesk
User 'helpdesk' deleted successfully.
Warning: could not remove cluster_helpdesk from these servers:
server2.example.com: Post "https://server2.example.com:2087/_cluster/rpc": dial tcp: i/o timeout
```
</details>



## Notifications

`opencli admin notifications` allows you to change the notification preferences.

Settings are stored in `/etc/openpanel/openadmin/config/notifications.ini` file. However, it is recommended not to modify this file directly. Instead, it's best to utilize the opencli commands.

#### Get

The `get` parameter allows you to view current notification settings.

```bash
opencli admin notifications get <OPTION>
```


<details>
  <summary>Example output</summary>

```bash
# opencli admin notifications get reboot
yes
```
</details>

#### Update

The `update` parameter allows you to change the notification settings.


```bash
opencli admin notifications update <OPTION> <NEW-VALUE>
```


<details>
  <summary>Example output</summary>

```bash
# opencli admin notifications update load 10
Updated load to 10
```
</details>

#### Check

Run all checks now and write notifications (same as running `opencli sentinel`):

```bash
opencli admin notifications check
```

<details>
  <summary>Example output</summary>

```bash
# opencli admin notifications check
--------------------------------------------------------------------------------
  Sentinel - OpenPanel server health monitor
--------------------------------------------------------------------------------
Checking services:
[✔] openpanel is active and responding.
[✔] admin is active.
[✔] caddy is active and responding.
[✔] podman.socket is active.
[✔] MariaDB container active and responding.
[✔] csf is active.
[✔] phpmyadmin container is active.
[✔] No OOM errors detected.
--------------------------------------------------------------------------------
Checking traffic:
[✔] No unusual traffic detected on web ports (80|443).
--------------------------------------------------------------------------------
Checking logins, resources, and DNS...
[✔] No new logins to OpenAdmin.
[✔] No active SSH sessions.
[✔] Disk 41% < threshold 85%
[✔] Load 0.42 < threshold 20.
[✔] RAM 38% < threshold 85%
[✔] CPU 7% < threshold 90%
[✔] No SWAP configured.
[✔] All nameservers resolve to local IPs.
[✔] No dead user containers found (checked in 2s).
--------------------------------------------------------------------------------
All Tests Passed!
--------------------------------------------------------------------------------
18 PASS  0 WARN  0 FAIL
--------------------------------------------------------------------------------
```
</details>

#### Options

Any option from `notifications.ini` can be read or updated, `update` only changes options that are already in the file, so add a missing one to the file first. The main options are:

| Option        | Description                                                        | Default |
|---------------|--------------------------------------------------------------------|---------|
| `reboot`      | Notify when the server is rebooted.                                | `yes`   |
| `attack`      | Notify on unusual traffic or SYN flood (DDoS) attacks.             | `yes`   |
| `limit`       | Notify on Out of Memory (OOM) errors in the last 24 hours.         | `yes`   |
| `update`      | Notify when a new OpenPanel update is available.                   | `yes`   |
| `dns`         | Notify when the panel domain or nameservers don't resolve to this server. | `no` |
| `login`       | Notify on OpenAdmin logins from a new IP address.                  | `yes`   |
| `ssh`         | Notify on root SSH logins from a new IP address.                   | `yes`   |
| `services`    | Comma-separated list of services to monitor.                       | `panel,admin,caddy,podman,mysql,csf,phpmyadmin` |
| `load`        | Notify when server load is above this value.                       | `20`    |
| `cpu`         | Notify when CPU usage (%) is above this value.                     | `90`    |
| `ram`         | Notify when RAM usage (%) is above this value.                     | `85`    |
| `du`          | Notify when disk usage (%) is above this value.                    | `85`    |
| `swap`        | Notify when SWAP usage (%) is above this value.                    | `85`    |
| `webhook_url` | Also send notifications to these webhooks (e.g. Discord), multiple URLs are separated by spaces. | empty   |
| `ratelimit`   | Notify when visitors were blocked by the request rate limits, checked every 6 hours. | `no` |
| `max_total_conn` | Notify when total connections to ports 80/443 are above this value. | `5000` |
| `max_conn_per_ip` | Notify when one IP has more connections to port 80 or 443 than this value. | `200` |

The `[ACTIONS]` section of the file has a `yes`/`no` option for each OpenCLI action that sends a notification, for example `user_create`, `domains_add`, `admin_api` or `docker_backup` (sent when `opencli docker-backup` fails).


### Port

View the current OpenAdmin port:

```bash
opencli admin port
```

<details>
  <summary>Example output</summary>

```bash
# opencli admin port
2087
```
</details>

Change the OpenAdmin port (must be greater than 443). The port is opened in the firewall and OpenAdmin is restarted:

```bash
opencli admin port <NUMBER>
```

<details>
  <summary>Example output</summary>

```bash
# opencli admin port 8443
Changing port to: 8443
Opening port on firewall..
Restarting OpenAdmin..
Done
```
</details>

Add `--no-restart` to skip opening the port in the firewall and restarting OpenAdmin:
```bash
opencli admin port <NUMBER> --no-restart
```

<details>
  <summary>Example output</summary>

```bash
# opencli admin port 8443 --no-restart
Changing port to: 8443
Make sure to open the new port on Firewall and restart OpenAdmin service to apply new port.
Done
```
</details>


### View OpenAdmin logs

To view [all OpenAdmin logs](/docs/admin/services/logs/) live in split panes with `multitail` (press `q` to exit):

```bash
opencli admin logs
```


To tail OpenAdmin error log:

```bash
opencli admin log
```

<details>
  <summary>Example output</summary>

```bash
# opencli admin log
Restarting OpenAdmin service:
tail -f 25 /var/log/openpanel/admin/error.log

(last 25 lines of /var/log/openpanel/admin/error.log)
```
</details>




