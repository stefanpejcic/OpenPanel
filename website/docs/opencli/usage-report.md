---
sidebar_position: 36
---

# Usage report

`opencli usage-report` sends last week's anonymous [usage stats](/docs/articles/security/outside-services/#usage-stats) to the OpenPanel project. It sends one report a week and nothing unless both `usage_stats` and `usage_stats_share` are `on`, which they are by default. Nothing is sent in the week sharing starts, the first report goes out next week.

The [cron job](/docs/admin/advanced/crons/) runs daily, so if the server was off on Monday or the report could not be delivered, it goes out on the next day.

## See the report

`--dry-run` prints the next report without sending it, with the numbers of this week so far. It also works while sharing is off:

```bash
opencli usage-report --dry-run
```

<details>
  <summary>Example output</summary>

```bash
# opencli usage-report --dry-run
{
  "schema": 1,
  "install_id": "random, made with the first report",
  "week": "2026-12-21",
  "version": "2.0.41",
  "edition": "enterprise",
  "totals": {
    "users": 1,
    "resellers": 0,
    "plans": 2,
    "domains": 1,
    "websites": 1,
    "mail_server": true,
    "mailboxes": 0,
    "cluster": "standalone",
    "os": "debian 13",
    ...
    "site_types": {
      "wordpress": 1
    },
    ...
  },
  "active_users": 1,
  "opted_out": 0,
  "enabled": [
    "dns",
    "wordpress"
  ],
  "features": {
    "dns": {
      "users": 1,
      "uses": 3,
      "writes": 1,
      "errors": 0,
      "via": {
        "session": 3
      }
    }
  }
}
```
</details>

## Send it

```bash
opencli usage-report
```

<details>
  <summary>Example output</summary>

```bash
# opencli usage-report
Sent the usage report for the week of 2026-12-21.
```
</details>

When last week's report is already sent:

```bash
opencli usage-report
```

<details>
  <summary>Example output</summary>

```bash
# opencli usage-report
The report for the week of 2026-12-21 is already sent, the next one goes out next week.
```
</details>

While sharing is off:

```bash
opencli usage-report
```

<details>
  <summary>Example output</summary>

```bash
# opencli usage-report
Sharing usage stats is off, nothing sent.
```
</details>

`--wait` waits a random time of up to 30 minutes first. The cron job uses it so that servers don't all report at the same moment.
