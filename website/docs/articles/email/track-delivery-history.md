---
sidebar_label: "Track Delivery: Keep Emails Longer or Shorter"
description: "How long OpenPanel keeps the email history in Track Delivery, how to change the number of days, what happens when you lower it, and how old emails are deleted."
---

# How to Change How Long Track Delivery Keeps Emails

[Track delivery](/docs/panel/emails/track_delivery/) shows users their sent and received emails. The history is kept for **10 days** by default. Administrators can change that for the whole server, from 1 to 365 days.

## Turn It On

Track delivery is off by default and needs an Enterprise license.

1. Enable the *Track Delivery* module in **OpenAdmin > Settings > Modules**.
2. Enable the feature for the feature sets of the hosting plans that should have it in the [Feature Manager](/docs/admin/plans/feature-manager/). The *default* feature set of new servers already has it.

The first run reads the current and the last rotated mail log, so users see some older emails right away.

## Check the Current Period

```bash
opencli config get email_track_days
```

You can also change it in **OpenAdmin > Emails > [Track delivery](/docs/admin/emails/track_delivery)**, next to **Keep email logs for**.

## Keep Emails Longer

```bash
opencli config update email_track_days 30
```

The change is picked up within a minute. Emails that were already deleted do not come back by themselves, so the history grows day by day until it reaches 30 days.

To bring back what the mail server still has in its logs, usually one to two weeks:

```bash
opencli email-track rebuild
```

This deletes the history of **all** users and reads it again from the current and the last rotated mail log. Don't run it when the saved history goes further back than those logs.

## Keep Emails Shorter

```bash
opencli config update email_track_days 5
```

Emails older than 5 days are deleted for all users within a minute, and the space on disk is freed. This can't be undone.

## How Old Emails Are Deleted

- Emails older than the set number of days are deleted once an hour.
- Each user can have at most 200,000 emails in the history, 20,000 of them rejected incoming ones. The oldest are deleted first, so a spam attack can't fill the disk.
- When a user is deleted, their history is deleted too.
- When the module is turned off, new emails are not saved and the old ones are still deleted as they expire.

Delete the history yourself at any time:

```bash
opencli email-track clear --user=<USERNAME>
opencli email-track clear --all
```

This deletes only the history, not the emails in mailboxes.

## Check Disk Usage

Each user has their own SQLite database: `/etc/openpanel/openpanel/core/users/<USERNAME>/email_track.db`. It does not count towards the disk quota of the user.

```bash
opencli email-track status
```

```
Module: enabled
History: 10 days
Last sync: 2026-12-18 12:44:01

USER                    EMAILS        SIZE  OLDEST
stefan                      56      0.1 MB  2026-12-09
```

A server with a lot of email needs more space for a longer period. If the size grows too much, lower `email_track_days`.

## The History Is Empty

- Check that the module is enabled and that *Last sync* is not older than a few minutes: `opencli email-track status`
- Run the sync by hand and look for errors: `opencli email-track sync`
- Check that the cron job exists: `grep email-track /etc/cron.d/openpanel`
