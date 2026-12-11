---
sidebar_position: 2
---

# IP Blocker

Using the IP Blocker page you can block a range of IP addresses to prevent them from accessing your websites.

![IP Blocker page with a text area for IP addresses and CIDR ranges to block](/img/openpanel-screenshots/advanced/ip-blocker-form.png#gh-light-mode-only)
![IP Blocker page with a text area for IP addresses and CIDR ranges to block](/img/openpanel-screenshots/advanced/ip-blocker-form_dark.png#gh-dark-mode-only)

Go to **Security > IP blocker** and enter the IPv4 or IPv6 addresses or CIDR ranges you want to block under **IP addresses or ranges**, one per line (e.g. `192.168.1.1`, `10.0.0.0/24`), then click **Save changes**. Visitors from these addresses can't reach any of your websites. A line that isn't a valid IP or CIDR range is reported with its line number, and nothing is saved until it's fixed.

:::info
To unblock all previously blocked IPs, clear the textarea and click **Save changes**.
:::
