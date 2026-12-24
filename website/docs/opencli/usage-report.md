---
sidebar_position: 36
---

# Usage report

`opencli usage-report` sends yesterday's anonymous [usage stats](/docs/admin/settings/general/#share-usage-stats-with-the-openpanel-project) to the OpenPanel project. It runs daily from [cron](/docs/admin/advanced/crons/) and sends nothing unless both `usage_stats` and `usage_stats_share` are `on`.

If the server was off or the report could not be delivered, the next run sends the missed days, up to 7.

## See the report

`--dry-run` prints the report for yesterday without sending it, also while sharing is off:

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
  "day": "2026-12-21",
  "version": "2.0.40",
  "edition": "enterprise",
  "accounts": "1-20",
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
Sent 1 usage report(s).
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
