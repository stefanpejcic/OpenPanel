---
sidebar_label: "Manually Update"
---

# How to Manually Update OpenPanel

When a new update is available, you will receive a notification in the OpenAdmin panel.

<Tabs>
  <TabItem value="openadmin-admin-update-now" label="With OpenAdmin" default>

To manually update OpenPanel, navigate to **OpenAdmin > Settings > Updates** and click on the "Update Now" button.

![Current version section with the installed and latest version and the changelog link](/img/openadmin-screenshots/settings/updates-current.png#gh-light-mode-only)
![Current version section with the installed and latest version and the changelog link](/img/openadmin-screenshots/settings/updates-current_dark.png#gh-dark-mode-only)

NOTE: update is visible only if newer version is available.

The same page also turns auto updates on or off, shows the update history and rolls back an update, see [Settings > Updates](/docs/admin/settings/updates/).

  </TabItem>
  <TabItem value="CLI-update-now" label="With OpenCLI">

To update OpenPanel manually from the terminal, run the following command:

```bash
opencli update --force
```
[Documentation for `opencli update` command](/docs/opencli/update/)

  </TabItem>
  
</Tabs>
