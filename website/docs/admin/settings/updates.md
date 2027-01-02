---
sidebar_position: 8
---

# Updates

The **Settings > Updates** page lets you manage and control how OpenPanel updates are applied. It is organized into sections: Current version, Automatic updates, Update history and Rollback.

## Current version
The version that runs on this server and whether it is up to date, the latest version with a link to its changelog, when the last update ran and what is installed automatically.

![Current version section with the installed and latest version, the last update and automatic updates](/img/openadmin-screenshots/settings/updates-current.png#gh-light-mode-only)
![Current version section with the installed and latest version, the last update and automatic updates](/img/openadmin-screenshots/settings/updates-current_dark.png#gh-dark-mode-only)

If the installed version matches the latest version, OpenPanel is fully up to date. If not, click **Update now** to upgrade to the latest version.

You can keep working in OpenAdmin during the update: it switches to the new version without a restart, you stay logged in and an open web terminal keeps running. OpenPanel does the same for its users. Sometimes the OpenPanel container has to be recreated (the first update from a version older than 2.0.39, or when system packages inside it change), then restart it from the notice at the top of the page when it suits you. The first update from a version older than 2.0.39 also needs a restart of OpenAdmin.

A notice above the sections says when the installed version needs attention, with a link to the changelog:

- **Older than the minimum supported version** (error): versions below 2.0.22 miss a lot of security improvements, update as soon as you can.
- **A major version behind** (error): older major versions stop getting fixes, plan the update.
- **Behind the latest minor version** (warning): a newer minor version is out with fixes and new features.

## All servers of the cluster

On the master of a [Multi-server](/docs/admin/multi-server/manage-servers/#update) cluster this section updates the other servers too: one goes first, and the rest follow when it works.

## Automatic updates
What OpenPanel installs on its own. Pick one and click **Save**:

- **All versions:** bug fixes, security patches and new features.
- **Minor versions only:** bug fixes and security patches. You install new features yourself.
- **Major versions only:** new features. You install bug fixes and security patches yourself.
- **Never:** you install every update yourself.

![Automatic updates section with the four choices](/img/openadmin-screenshots/settings/updates-auto.png#gh-light-mode-only)
![Automatic updates section with the four choices](/img/openadmin-screenshots/settings/updates-auto_dark.png#gh-dark-mode-only)

Choosing the appropriate auto-update setting ensures that OpenPanel remains as stable, secure, and feature-rich as you need it to be.

A recommendation is shown under the list for the two options that skip security patches:

- **Never:** update manually at least once a month.
- **Major versions only:** update manually at least once a quarter, to get the minor versions with bug fixes and security patches.

Both link to [how to update manually](/docs/opencli/update/), and also say how many days ago the last update ran when that's over a month (Never) or 90 days (Major versions only).

## Update history
Every update that ran on this server, newest first, with the version, how it ended and when. **Completed** means everything went well. For an update with errors the first error is shown under the version, and **Failed** means the new version was not installed. Click an update to open it: every step with the time it took, and the errors and warnings in red and yellow. The full log can be searched, copied, downloaded or deleted.

![Update history section with the version, result and time of each update](/img/openadmin-screenshots/settings/updates-logs.png#gh-light-mode-only)
![Update history section with the version, result and time of each update](/img/openadmin-screenshots/settings/updates-logs_dark.png#gh-dark-mode-only)

## Rollback
The Rollback section lets you revert the OpenPanel UI to an earlier version. Pick a version from the list, newest first, and click **Roll back**. OpenAdmin asks you to confirm, and turns automatic updates off so OpenPanel doesn't update again on its own.

![Rollback section for returning to a previous version](/img/openadmin-screenshots/settings/updates-rollback.png#gh-light-mode-only)
![Rollback section for returning to a previous version](/img/openadmin-screenshots/settings/updates-rollback_dark.png#gh-dark-mode-only)

## Control updates
For more information about updates, check:
- [How to Enable Automatic Updates for OpenPanel](/docs/articles/install-update/how-to-enable-auto-update-openpanel/)
- [How to Disable Automatic Updates for OpenPanel](/docs/articles/install-update/how-to-disable-auto-update-openpanel/)
- [How to Manually Update OpenPanel](/docs/articles/install-update/how-to-enable-auto-update-openpanel/)
- [How to Skip a Specific OpenPanel Version Update](/docs/articles/install-update/skip-specific-openpanel-version-update)
- [How to Check OpenPanel Version from Terminal](/docs/articles/install-update/how-to-check-openpanel-version)
