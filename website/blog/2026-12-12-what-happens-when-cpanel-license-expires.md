---
title: "What Happens When Your cPanel License Expires (and What to Do Next)"
description: "What stops working when a cPanel license expires: WHM, cPanel and Webmail logins, updates and AutoSSL. What keeps running, how long you have to renew, how to check the license expiry date, how to fix a \"license expired\" error on a paid license, and how to leave cPanel without losing data."
slug: what-happens-when-cpanel-license-expires
authors: stefanpejcic
tags: [cPanel, cPanel license, WHM, cPanel alternative, Licensing, OpenPanel]
hide_table_of_contents: false
---

**Short answer:** when a cPanel license expires, your websites keep loading and incoming email is still delivered, but the WHM, cPanel and Webmail interfaces stop accepting logins, the server gets no more cPanel updates, and AutoSSL can't renew SSL certificates. You can reactivate the license by paying the open invoice within **30 days** of expiry. After 30 days you have to buy a new license.

This guide explains what keeps working and what doesn't, how to check when your license expires, how to fix a "license expired" error on a license you have paid for, and what your options are if you don't want to renew.

<!-- truncate -->

## What keeps working and what stops

An expired license doesn't stop the server. Apache or LiteSpeed, MySQL, Exim, Dovecot and the DNS server are regular system services, and they keep running. What stops is everything that cPanel itself provides:

| | After the license expires |
|---|---|
| Websites and databases | Keep running |
| Incoming email | Still delivered to the mailboxes |
| SSH and root access to the server | Work as before |
| WHM (root and resellers) | No logins |
| cPanel (your customers) | No logins |
| Webmail | No logins |
| Email apps (Outlook, Thunderbird, phones) | Can stop logging in, so mail arrives but nobody can read it |
| cPanel updates and security fixes | Stop |
| AutoSSL | Stops renewing certificates |
| cPanel support | Needs an active license |

The table looks harmless at first, since the sites stay online. The problems come over the next weeks:

- **Nobody can manage anything.** Customers can't add a domain, reset an email password or restore a backup, and you can't do it for them from WHM. Everything has to be done over SSH.
- **SSL certificates run out.** AutoSSL certificates last 90 days or less, and without renewal each site starts showing a browser security warning when its certificate expires.
- **The server stops getting security fixes.** cPanel ships fixes for Exim, Dovecot, Apache and PHP through its own updates. Without them the server falls behind a little more every week.

## How long do you have to renew?

According to cPanel's documentation, a license that [expired or was canceled less than 30 days ago](https://docs.cpanel.net/knowledge-base/cpanel-product/how-to-renew-a-canceled-or-expired-cpanel-license/) can be renewed by paying the existing invoice in the cPanel Store, and it activates right away. If it expired more than 30 days ago, you have to purchase a new license.

There is no documented grace period during which WHM and cPanel keep working after the due date. If you bought the license through your hosting provider or a cPanel partner, renew it with them, and ask about their own deadlines, which can be shorter.

## How to check when your cPanel license expires

**From your provider**: the due date is on the invoice from whoever sold you the license, cPanel's own store, your hosting provider or a cPanel partner.

**From the cPanel license verification page**, enter the server's IP at [verify.cpanel.net](https://verify.cpanel.net/). To find the IP that cPanel sees, run this on the server:

```bash
curl -w '\n' -s http://myip.cpanel.net/v1.0/
```

**From the terminal**, refresh the license file and see whether it succeeds:

```bash
/usr/local/cpanel/cpkeyclt
```

When the license is valid, the command finishes in a few seconds with no error. If it takes longer, the server probably can't reach cPanel's license servers (see the next section). The result of each check is logged in `/usr/local/cpanel/logs/license_log`.

## "License expired" on a license you have paid for

Sometimes WHM says the license is expired or invalid, but the verification page shows it as active. Then the license is fine and the server just can't refresh its local copy. The usual causes:

- **The server's IP changed.** A cPanel license is tied to one IP. After moving the server or adding a new main IP, the license has to be moved to the new address with your provider.
- **Port 2089 is blocked.** The license check connects out on TCP port 2089. A firewall rule that blocks outgoing connections will make it fail.
- **DNS doesn't work.** Check that the server can resolve cPanel's license server with `host auth.cpanel.net`.
- **The clock is wrong.** A server date far off from the real time breaks the check. Look at it with `date`, and turn on time sync.

After fixing the cause, run `/usr/local/cpanel/cpkeyclt` again. If the license is active, WHM and cPanel work again right away.

## Your options if you don't want to renew

Many hosts let a cPanel license expire on purpose: the renewal price went up again, or they host fewer accounts than they pay for. There are three ways out.

### 1. Renew, but on a smaller tier

cPanel licenses are priced by the number of accounts. If you pay for 100 accounts and host 25, moving to a lower tier at renewal can cut the bill. The price per account still goes up year after year, so it only buys time.

### 2. Move to another control panel before the license expires

This is the cheapest way to leave, and timing matters. With a valid license you can still create full account backups from WHM and give customers access to their own backups, so the whole migration goes through the normal tools.

Leaving after the license has expired is possible, but harder: without WHM, all the work goes through SSH. If you're close to the due date, pay for one more month, migrate, and cancel. The [step-by-step guide to migrating from cPanel to another control panel](/blog/migrate-from-cpanel-to-another-control-panel) covers the whole process, from the full backups to switching DNS without downtime.

### 3. Already expired? Your data is still on the server

The files, databases and email are all still there, and you can copy them over SSH:

- **Website files** are in `/home/username/public_html` and the folders of the addon domains.
- **Databases** can be exported with `mysqldump`, since MySQL keeps running.
- **Email** is in `/home/username/mail/`, one folder per domain and mailbox.
- **DNS zones** are in `/var/named/` on most servers.

Copy them to the new server with `rsync`, import the databases and recreate the accounts there. It's more manual work than importing full backups, but nothing is lost.

## What happens when an OpenPanel license expires

If you're comparing panels because of renewal costs, it's worth checking what each one does when you stop paying.

With [OpenPanel](/), an expired or suspended Enterprise license [doesn't lock anyone out](/docs/articles/license/what_happens_when_openpanel_enterprise_license_expires/). The server switches to the free Community Edition: Enterprise features such as email and FTP management, resellers, the API and multi-server are turned off, but the server, the user accounts and their websites keep running, and users can still log in to their panel. Once the invoice is paid, the Enterprise features come back.

OpenAdmin also shows a warning three days before the due date, so the renewal doesn't come as a surprise.

| | cPanel | OpenPanel |
|---|---|---|
| Websites after the license expires | Keep running | Keep running |
| Admin panel | No logins | Works, as Community Edition |
| User panel | No logins | Works, users can still log in |
| Free edition to fall back to | No | Yes, Community Edition |
| Pricing | Per account, goes up every year | €14.95 per server per month or €149.50 per year, [fixed](/pricing/) |

Each OpenPanel account runs in its own isolated containers, with its own web server, PHP and database service, and full cPanel backups can be [imported directly](/docs/admin/backups/cpanel/). With an annual Enterprise license, [we migrate up to 20 accounts for free](/migrations/).

## Frequently asked questions

### Will my websites go down if my cPanel license expires?

No. Websites, databases and incoming email keep running, because they are separate system services. What stops are the WHM, cPanel and Webmail logins, cPanel updates and AutoSSL renewals.

### Is there a grace period after a cPanel license expires?

There is no documented grace period for the interfaces: WHM and cPanel logins stop when the license is no longer valid. There is a 30-day window for renewal: within 30 days you can pay the existing invoice, after that you need a new license.

### Can I still back up my accounts after the cPanel license expires?

Not from WHM, since you can't log in. All the data stays on the server, though, and you can copy files, databases, email and DNS zones over SSH. It's much easier to take full account backups while the license is still valid.

### Why does WHM say my license expired when I paid for it?

The server can't refresh its local license file. Check that the IP on the license matches the server's IP, that outgoing port 2089 is open, that `host auth.cpanel.net` resolves and that the server's clock is right. Then run `/usr/local/cpanel/cpkeyclt`.

### How do I check my cPanel license expiry date?

Enter the server's IP on [verify.cpanel.net](https://verify.cpanel.net/), or look at your invoices with the provider you bought the license from. On the server, `/usr/local/cpanel/cpkeyclt` checks whether the license is currently valid.

### Does SSL stop working when the cPanel license expires?

Not immediately. Existing certificates stay valid until their own expiry date, but AutoSSL can't renew them, so within 90 days or less sites start showing browser warnings.

## Summary

An expired cPanel license doesn't take your sites offline, but it locks you and your customers out of WHM, cPanel and Webmail, stops updates and lets SSL certificates run out. Renew within 30 days by paying the open invoice, or plan your move before the due date, while you can still take full backups from WHM.

If the renewal invoice is why you're reading this, see [why hosting operators are switching to OpenPanel](/blog/honest-cpanel-alternative-openpanel) and the [cPanel vs OpenPanel comparison](/cpanel-alternative/).
