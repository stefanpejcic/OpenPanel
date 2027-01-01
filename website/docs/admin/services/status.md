---
sidebar_position: 1
---

# Service status

The Service Status section allows you to view and control the status of system services and containers running on your server.

![Services page with the number of running and stopped services, and the services in groups with their status on each server](/img/openadmin-screenshots/services/status-list.png#gh-light-mode-only)
![Services page with the number of running and stopped services, and the services in groups with their status on each server](/img/openadmin-screenshots/services/status-list_dark.png#gh-dark-mode-only)

The numbers at the top show how many services are **Running**, **Stopped**, **Start when needed** and **Need attention**. Click one to show only those.

Services are in groups: **Panel**, **Websites and DNS**, **Databases and files**, **Email**, **Security** and **System**. Each one shows:

* **Service** – Display name of the service. Below it are its internal service or container name (e.g., admin for OpenAdmin) and the type, a `system` process or a container.
* **Status** – If the service is active (running) or inactive, and for how long. On a [multi-server](/docs/admin/multi-server/) master there is a column for each server.
* **Monitoring** – Shows whether the service is actively being monitored and logged.
* **Actions** – Start, stop or restart the service, and **Logs** to open its log.

When a start, stop or restart fails, the notice says in one sentence what went wrong, for the common cases: an old container that other containers still depend on, a name or IP address that is still taken, a port in use, a full disk, an image that can't be pulled or a missing container. For a leftover container it includes the command that fixes it, and when another running container holds the service's IP address it names that container so you can stop it. **Show details** opens podman's full output with a **Copy** button.

## Bulk actions

Tick the checkbox of one or more services, or the checkbox in the table header to select all services shown by the current search. A bar appears at the bottom of the page with the number selected, a **Clear** link and these actions:

![Two services selected with the bulk actions bar offering Start, Stop and Restart](/img/openadmin-screenshots/services/status-bulk.png#gh-light-mode-only)
![Two services selected with the bulk actions bar offering Start, Stop and Restart](/img/openadmin-screenshots/services/status-bulk_dark.png#gh-dark-mode-only)

| Action | What it does |
|---|---|
| **Start** | Starts the selected services, running ones are skipped. |
| **Stop** | Stops the selected services, stopped ones are skipped. |
| **Restart** | Restarts the selected services. |

OpenAdmin itself (`admin`) can only be started from here, stopping or restarting it would end the request that runs the bulk action.

Restarting a container from `/root/docker-compose.yml` recreates it, so it picks up any change in `/root/.env`, together with the containers that depend on it. Restarting redis or mysql also recreates openpanel.

Click an action, confirm it, and it runs on the selected services one after another. When it's done the page reloads with a notice listing the services it worked for, or which ones failed and why.

## Edit services

You can customize which services appear and are manageable from this section by clicking the **Edit services** button.

![Edit Services page for changing which services are shown and monitored](/img/openadmin-screenshots/services/status-edit.png#gh-light-mode-only)
![Edit Services page for changing which services are shown and monitored](/img/openadmin-screenshots/services/status-edit_dark.png#gh-dark-mode-only)

Services are configured in JSON format:

* **name** – Display name for the service.
* **type** – Either `system` or `docker` (services of type `docker` are labeled "container" in the table).
* **real_name** – Internal service or container identifier.

Core services (as listed under the **Monitoring** column) are tracked and, when one of them becomes unresponsive, an alert is sent to administrators. If you intentionally stop a monitored service, remember to disable the corresponding alert via the [OpenAdmin Notifications](/docs/admin/notifications/) page to avoid unnecessary alerts.

