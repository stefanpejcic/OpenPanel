---
sidebar_position: 3
---

# ImunifyAV

[ImunifyAV](https://cloudlinux.zendesk.com/hc/en-us/articles/4716287786396-Imunify360-Standalone-installation-guide-with-integration-conf-examples) enhances your server’s security by allowing you to scan user website files for malicious content.

> Note: Imunify, its trademarks, and all related assets are the property of [CloudLinux Zug GmbH](https://cloudlinux.com/).

## Install

ImunifyAV isn't installed by default. Install it during OpenPanel installation with the `--imunifyav` flag, or later with:

```bash
opencli imunify install
```

This command installs the latest PHP version, the *imunify360-agent*, and configures access through OpenAdmin.

If ImunifyAV is not installed, opening the ImunifyAV page in OpenAdmin says *Imunify service is not installed.* with instructions to run this command.

## Start

When the ImunifyAV GUI isn't running, opening its page in OpenAdmin starts it and shows *Starting ImunifyAV…*. The page opens by itself once the GUI is up, which usually takes a few seconds. If it doesn't come up within a minute, the page says *ImunifyAV did not start* with the log and a **Retry** button. You can also start it manually from the terminal:

```bash
opencli imunify start
```

![ImunifyAV page telling that the GUI is not running yet, with the command to start it](/img/openadmin-screenshots/security/imunify-not-running.png#gh-light-mode-only)
![ImunifyAV page telling that the GUI is not running yet, with the command to start it](/img/openadmin-screenshots/security/imunify-not-running_dark.png#gh-dark-mode-only)

## Login

Access the ImunifyAV GUI from **Security > ImunifyAV**. OpenAdmin automatically logs you in using a generated token; if token generation fails, a warning is shown and you'll need to log in manually using the server's SSH username and password.

## Manage

Imunify allows you to scan user files and detect any malicious content.

----

> For more usage examples refer to [How-to Guides > Setting Up ImunifyAV](/docs/articles/security/setup-imunifyav/).

