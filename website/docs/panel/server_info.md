---
sidebar_position: 19
---

# Server Information

View current server specification, your hosting plan and panel details. The page has three tabs: **Server**, **Hosting plan** and **Panel**. In the Graphite theme, click the page name in the top bar to switch between them. Only what your account can use is listed, for example database ports and limits are left out when your plan has no databases. Each tab has its own link, so you can share or bookmark it: `/server/info#server`, `/server/info#plan` and `/server/info#panel`.

## Server

- Hostname
- Average Load
- Uptime
- IP Address
- Ports of MySQL, PostgreSQL and MongoDB (if the feature is enabled, remote ports need the Remote access feature)
- OS
- Release
- Version
- Processor, with the number of cores from your plan (only the model if the plan has no CPU limit)
- Nameservers (if the Domains or DNS feature is enabled)

![Server tab of the Server Information page with hostname, load, uptime, IP address, ports and operating system](/img/openpanel-screenshots/advanced/server_info-page.png#gh-light-mode-only)
![Server tab of the Server Information page with hostname, load, uptime, IP address, ports and operating system](/img/openpanel-screenshots/advanced/server_info-page_dark.png#gh-dark-mode-only)

## Hosting Plan

- Plan Name
- Description
- Context
- Bandwidth Limit
- CPU Limit
- Memory Limit
- Database Limit (if MySQL, PostgreSQL or MongoDB is enabled)
- Websites Limit (if any application that makes a website is enabled)
- Disk Limit
- Domains Limit (if the Domains module is enabled)
- Email Limit (if the Email module is enabled)
- FTP Limit (if the FTP module is enabled)
- Inodes Limit
- MySQL Server (if a MySQL feature is enabled)
- Web Server (if domains, websites or web server settings are enabled)

![Hosting Plan tab of the Server Information page with the plan name and its limits for CPU, memory, disk, domains, websites, databases, email and FTP](/img/openpanel-screenshots/advanced/server_info-plan.png#gh-light-mode-only)
![Hosting Plan tab of the Server Information page with the plan name and its limits for CPU, memory, disk, domains, websites, databases, email and FTP](/img/openpanel-screenshots/advanced/server_info-plan_dark.png#gh-dark-mode-only)

## Panel

- Panel Version
- Enabled Features, each linking to its documentation

![Panel tab of the Server Information page with the panel version and the features enabled for the account](/img/openpanel-screenshots/advanced/server_info-panel.png#gh-light-mode-only)
![Panel tab of the Server Information page with the panel version and the features enabled for the account](/img/openpanel-screenshots/advanced/server_info-panel_dark.png#gh-dark-mode-only)
