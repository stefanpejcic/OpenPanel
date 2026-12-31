---
sidebar_label: "Upgrade to Enterprise"
---

# How to Upgrade to Enterprise and Activate a License Key

OpenPanel is available in two editions:

- **Community** - free, for your own VPS and private use, with up to 3 user accounts and 50 domains.
- **Enterprise** - no account limits, plus email, FTP, resellers, the API, multi-server and billing integrations, for web hosting providers.

More information: [OpenPanel Community VS Enterprise edition](/enterprise)

## Purchase License

The fastest way is from OpenAdmin: open **License & Support** and click **Try 30 days free** or **Buy a license**, there is no key to copy. See [Trial or license from OpenAdmin](/docs/admin/license/#trial-or-license-from-openadmin).

To purchase a license for the OpenPanel Enterprise edition [click here](https://my.openpanel.com/cart.php?a=add&pid=1). New customers can [try Enterprise free for 30 days](/blog/openpanel-enterprise-free-trial/) first.

After payment, the license key is issued automatically and you will see it under **Licenses > My Licenses**:

![license key](/img/guides/add_license.png)

## Add License Key

### To existing installation:

- From OpenAdmin:
  If you already have OpenPanel Community edition installed, navigate to **OpenAdmin > License & Support** and add the key into the form:
  
  ![add license key](/img/guides/add_key.png)

- From terminal:
  ```bash
  opencli license enterprise-XXX
  ```
  Replace `enterprise-XXX` with your license key.
  
  ![opencli license](/img/guides/key_command.png)

### To new installation:

To install OpenPanel Enterprise on a new server, add your key to the install command:

```bash
bash <(curl -sSL https://openpanel.org) --key=enterprise-XXX
```

Replace `enterprise-XXX` with your license key. The [install command generator](/install) can add the key and your other options for you.
