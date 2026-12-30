---
sidebar_label: "Setup FTP"
---

# How to Enable FTP Access for Hosting Users

[OpenPanel Enterprise](https://openpanel.com/enterprise/) supports FTP access. Once enabled, a shared FTP server becomes available for all users.

Follow these steps to enable FTP in OpenPanel:

---

## 1. Activate the Enterprise License

Ensure that you're running the **Enterprise Edition** of OpenPanel. FTP support is only available in this version.

[Upgrading to OpenPanel Enterprise and activating License](/docs/articles/license/upgrade_to_openpanel_enterprise_and-activate_license/)

---

## 2. Enable the FTP Module

OpenPanel uses a modular system where features can be individually enabled or disabled.

To enable the FTP module:

* Go to **OpenAdmin > Settings > Modules**
* Turn on the **FTP** module and click **Save changes**

![FTP Module Activation](/img/docs-content/zGBwhJVz-2025-07-09-11-34.png)

---

## 3. Start the FTP Service

The FTP feature uses the `vsftpd` server.

To start it:

* Navigate to **OpenAdmin > Services > FTP**
* Click **Install the FTP server** if it isn't installed yet, and wait for it to finish. If it's installed but stopped, click **Start FTP server**

![Start FTP Server](/img/docs-content/pdMTHCNw-2025-07-09-11-35.png)

---

## 4. Enable the FTP Feature in Hosting Plans

FTP access must be explicitly enabled in the hosting plan's feature set.

To do this:

* Go to **OpenAdmin > Hosting plans > Feature manager**
* Select the feature set you want to modify
* Enable the **ftp** feature

![Enable FTP Feature](/img/docs-content/mrSbGGy9-2025-07-09-11-38.png)

---

## 5. Restart OpenPanel

Restarting OpenPanel ensures that the newly enabled module and feature sets take effect immediately for all users.

To restart:

* Go to **OpenAdmin > Services > Service status**
* Click **Restart** next to **OpenPanel**

![Restart OpenPanel](/img/docs-content/pd1PdJ3V-2025-07-09-11-40.png)

---

## FTP Setup Complete

FTP is now enabled for all hosting plans that include the **ftp** feature. Affected users can access it under **OpenPanel > Files > FTP accounts**.

[![2025-07-09-11-42.png](/img/docs-content/rsjn8QYQ-2025-07-09-11-42.png)](pathname:///img/docs-content/rsjn8QYQ-2025-07-09-11-42.png)

---

## Troubleshooting

If a user sees the following error:

> `FTP service is not yet started, please contact Administrator to enable it.`

It means the FTP service is not running. Revisit **Step 3: Start the FTP Service** to resolve this.
