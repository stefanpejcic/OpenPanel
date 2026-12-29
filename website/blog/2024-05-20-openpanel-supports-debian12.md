---
title: OpenPanel supports Debian
description: OpenPanel now supports Debian12 🎉
slug: openpanel-supports-debian12
authors: stefanpejcic
tags: [OpenPanel, debian, news]
hide_table_of_contents: true
is_featured: false
---

OpenPanel 0.2.0 supports Debian 🚀

<!--truncate-->

:::info This post is from 2024
The versions below are the ones supported at the time. OpenPanel now supports Ubuntu 22.04, 24.04 and 26.04, Debian 10-13, AlmaLinux 9.5 and 10, Rocky Linux 9.6 and 10, and CentOS 9.5. See the [current system requirements](/docs/articles/install-update/system-requirements/).
:::

Ever since our [launch in late February](/blog/openpanel-public-beta-released), I've received questions like: "Why Ubuntu and not Debian?" The truth is, I'm more accustomed to Ubuntu, and haven't worked extensively with Debian to feel as comfortable managing and maintaining it as I do with Ubuntu.

However, with the overwhelming demand from our users on GitHub, forums, and Discord to add Debian support, I've accepted the challenge and began working on the integration.

After a few months of development and some adjustments to our existing logic, I'm thrilled to announce that OpenPanel 0.2.0 now fully supports Debian! 🎉

We will support all current LTS versions of Debian, at this moment those are Debian11 and Debian12:

![debian eol](/img/blog/debian-eol-2024.png)


While there are still a few minor issues remaining—ones that 99.9% of users will likely never encounter—I'm committed to resolving them as swiftly as possible.


Please [give it a try](https://openpanel.com/install) and don't hesitate to reach out if you encounter any bugs. Your feedback is invaluable in improving OpenPanel!

---

**Note:** As OpenPanel 0.2.0 is the first version to support Debian, attempting to install older versions of OpenPanel on Debian, such as `--version=0.1.8`, will fail.

RHEL-based distributions followed a few months later: [OpenPanel supports AlmaLinux, Rocky Linux and CentOS](/blog/openpanel-rhel-support).
