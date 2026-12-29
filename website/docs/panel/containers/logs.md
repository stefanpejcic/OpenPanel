---
sidebar_position: 3
---

# Logs

The **Containers > Logs** page allows you to view container logs (`podman logs`) directly from the OpenPanel interface.

## Requirements

To access this feature:

- The **Docker** module must be enabled **server-wide** by an Administrator.
- Your account must have the **Docker** feature enabled.

## Accessing Logs

1. In the OpenPanel menu, go to **Containers > Logs**.
2. Click on **Select a container** to display a list of all available services.
3. Select the service you want to view logs for.
4. The log output for the selected container will appear below.

![Container Logs page showing the last lines of the mariadb container log](/img/openpanel-screenshots/containers/logs-page.png#gh-light-mode-only)
![Container Logs page showing the last lines of the mariadb container log](/img/openpanel-screenshots/containers/logs-page_dark.png#gh-dark-mode-only)

You can adjust the number of log lines shown (20 to 2000, 1000 by default, or **All lines**) using the dropdown menu in the top-right corner of the logs panel. **Change view** switches between the **Formatted view** and the **Raw view**, and the log can be copied with **Copy to clipboard** or opened with **Open log in new tab**.

> 💡 Logs are fetched using `podman logs` and show the real-time output of the container’s stdout and stderr streams.


:::tip
Pages that manage a single service, like **MySQL**, **Redis** or **Web server config**, also have **Terminal** and **Logs** tabs that open that service's logs directly, without leaving the page's section.
:::
