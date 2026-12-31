---
sidebar_position: 37
---

# ClamAV

`opencli clamav` shows the state of the ClamAV malware scanner and starts it.

ClamAV needs about 1 GB of memory while it runs, so it runs only while files are scanned. Every scan starts it: from the [Malware Scanner](/docs/panel/security/malware-scanner/) page in OpenPanel, the API, [`opencli files-malware_scan`](/docs/opencli/files/) and the weekly cron. The scan waits until ClamAV is ready, usually less than half a minute. If ClamAV can't be started, the scan reports an error and no file is marked as clean.

This is the scanner for website files. The mail server has its own ClamAV, which these commands don't change.

## Status

```bash
opencli clamav status
```

<details>
  <summary>Example output</summary>

```bash
# opencli clamav status
ClamAV: stopped, starts when a scan needs it
Stops: 10 minutes after the last scan
In use: no
Signatures from: 2026-12-31 16:54:58
```
</details>

As JSON:

```bash
opencli clamav status --json
```

<details>
  <summary>Example output</summary>

```bash
# opencli clamav status --json
{
  "state": "running",
  "on_demand": true,
  "idle_stop_minutes": 10,
  "in_use": false,
  "signatures": "2026-12-31 16:54:58"
}
```
</details>

| `state` | Meaning |
|---|---|
| `running` | ClamAV runs and takes scans. |
| `starting` | The container runs, but the signatures are still loading. |
| `stopped` | Nothing is scanned, the next scan starts it. |
| `down` | It should run all the time (`CLAMAV_IDLE_STOP=0`), but it doesn't. The next scan starts it. |
| `off` | The Malware Scanner module is off, or an administrator turned ClamAV off. Scans don't start it, `reason` says why. |

## Start

Starts ClamAV and waits until it's ready. Scans do this on their own, so this is only useful to download the image and the signatures in advance:

```bash
opencli clamav start
```

<details>
  <summary>Example output</summary>

```bash
# opencli clamav start
Updating malware signatures...
Starting ClamAV, it only runs while files are scanned...
Loading malware signatures...
ClamAV is running, it stops 10 minutes after the last scan.
```
</details>

## When it stops

ClamAV stops 10 minutes after the last scan. A scan that takes longer is never interrupted, and ClamAV keeps running for as long as [real-time scanning](/docs/opencli/malware-realtime/) uses it.

To change the number of minutes, set `CLAMAV_IDLE_STOP` in `/root/.env`. With `0` ClamAV isn't stopped:

```bash
CLAMAV_IDLE_STOP=0
```

A systemd timer that exists only while ClamAV runs checks this every minute with:

```bash
opencli clamav idle-stop
```

<details>
  <summary>Example output</summary>

```bash
# opencli clamav idle-stop
ClamAV stopped, nothing is being scanned. The next scan starts it again.
```
</details>

There is no output when ClamAV is still needed or already stopped.

## Turn it off

To keep ClamAV off, so that scans don't start it either:

```bash
podman update --restart=no clamav && podman stop clamav
```

To allow it again:

```bash
podman update --restart=unless-stopped clamav
```

## Signatures

While ClamAV runs, it updates its signatures daily. When a scan starts it after a pause, the signatures are updated first, at most once a day. If the update fails, for example because the server has no internet access, the scan uses the signatures it already has. ClamAV without a network (`network_mode: none`) is never updated.
