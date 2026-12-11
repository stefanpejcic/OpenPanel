---
sidebar_position: 3.5
---

# ImunifyAV

When your hosting provider runs [ImunifyAV](/docs/admin/security/imunify/) on the server and it's included in your plan, **Security > ImunifyAV** shows the malware ImunifyAV found in your files and the scans of your account.

:::info
Imunify, its trademarks, and all related assets are the property of [CloudLinux Zug GmbH](https://cloudlinux.com/).
:::

## Summary

The **Summary** shows:

- **Status**: *Clean*, the number of infected files, *Scanning* while a scan runs, or *Not scanned yet*.
- **Last scan**: when your files were last scanned, or *Never*.
- **What to do**: when malware was found, remove or replace the infected files, then scan again. Contact your hosting provider if you need help cleaning them.

ImunifyAV also scans the server on its own schedule, so you don't have to start scans yourself.

## Scan your files

Click **Scan my files** to scan your home folder. While it runs the button shows *Scan running…*. If your provider turned off scans started by users, the page says *Starting scans is turned off on this server.*

## Infected files

**Infected files** lists each file with malware, with the **Signature** that matched and when it was **Detected**. Remove or replace these files, for example from the [File Manager](/docs/panel/files/files/), then scan again.

## Scans

**Scans** lists the scans you started and the scheduled scans of your account with when they **Started**, how long they took, how many **Files** were checked and the **Result**: *Clean*, the number of infected files, *Running*, *Failed* or *Stopped early*.

## Full ImunifyAV

When your provider makes it available, **Open full ImunifyAV** opens the ImunifyAV interface itself.

If ImunifyAV isn't installed or running, the page says *ImunifyAV isn't available right now*. Contact your hosting provider if you expected it there.

For scans with ClamAV, see the [Malware Scanner](/docs/panel/security/malware-scanner/).
