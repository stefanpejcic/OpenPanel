---
sidebar_label: "Downgrade License"
---

# How to Downgrade from Enterprise to Community Edition

OpenPanel is available in two editions:

- **Community** - free, for your own VPS and private use, with up to 3 user accounts and 50 domains.
- **Enterprise** - no account limits, plus email, FTP, resellers, the API, multi-server and billing integrations, for web hosting providers.

More information: [OpenPanel Community VS Enterprise edition](/enterprise)

## Downgrade

:::info
Downgrading from the Enterprise to the Community edition will immediately remove all Enterprise features and modules from the OpenPanel UI. Existing enterprise services - such as FTP and email - will continue running, but you will no longer have the ability to manage them from the OpenPanel interface.
:::

To downgrade from Enterprise edition to Community:

- From OpenAdmin:
  Navigate to **OpenAdmin > License & Support** and click on the 'Downgrade' button:
  
  ![remove license key](/img/guides/downgrade_license.png)

- From terminal:
  ```bash
  opencli license delete
  ```
