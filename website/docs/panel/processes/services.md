---
sidebar_position: 1
---

# Services

The Services page allows you to view current real-time resource usage for your services and manage them.

:::info
The Services page appears only if the 'services' module is enabled on the server and included as a feature in your hosting plan.
:::

Go to **Processes & services > Services**. The **Summary** at the top shows how many services are **Running** and **Stopped**, and your **Stack** (the web server, database and other main services of your account).

The table lists each **Service** with its **Status** and **Uptime**. Use the search box to find one. The **Actions** menu of a service has:

- **Manage** – opens the single service page.
- **Start**, **Stop** and **Restart** – stopping a service asks you to confirm first.
- **View logs** – shows the service's container log.

On the single service page you can view:

- current service status, with a button to start or stop the service
- the **Name** for accessing the service from other containers
- resource usage (CPU usage, Memory usage, Memory %, Network I/O, Block I/O, PIDs), with **Edit limits** to change the service's limits on the [Containers](/docs/panel/containers/) page
- container logs, with **View container log**
