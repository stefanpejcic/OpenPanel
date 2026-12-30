---
sidebar_position: 4
---

# Change Image Tag

The **Containers > Software versions** page allows you to update the Docker image tag (version) used by your services.

## Requirements

- Your hosting plan must include the **Change Image Tag** (`change_image`) feature.

## Usage

1. In the OpenPanel menu, go to **Containers > Software versions**. The table lists each service with its **Image**, **Tag** and **Status**. Use the search box to find a service or image, and **Floating tags only** to show only services on tags like `latest` or `alpine` that move to a new version on the next pull (marked **floating**).
2. Click **Change** next to the service. Services whose tag is written directly in `docker-compose.yml` show **Set in compose file** instead and are changed there.
3. Click the **New image tag** field. It opens a list of the image's tags from Docker Hub, most recently updated first, with the tag you use now marked **(current)**.
4. Start typing to search the list, for example `alpine` or `8.8`, and click the tag you want. To use a tag that isn't listed, type it in full and pick **Use &lt;tag&gt;**, or press Enter.
5. Click **Change tag** to apply the change.

![Change image tag for redis with the tag dropdown open, searching the redis tags from Docker Hub for 8.8](/img/openpanel-screenshots/containers/change-form.png#gh-light-mode-only)
![Change image tag for redis with the tag dropdown open, searching the redis tags from Docker Hub for 8.8](/img/openpanel-screenshots/containers/change-form_dark.png#gh-dark-mode-only)

The image name in the table, and the **Docker Hub** link in the dialog, open the tags page of that image on Docker Hub, so you can read the release notes before switching. Services that keep data files, such as databases, are marked *Keeps data files, a major upgrade rewrites them.*, and picking another tag for them shows a reminder to back up the databases first.

The tag list is loaded from Docker Hub once and then reused for 12 hours. Services whose image isn't on Docker Hub, or doesn't have a changeable tag, don't show a list, you can still type a tag.

The internal **cron**, **backup** and **docker-proxy** services and the PHP services are not listed, their images are managed by OpenPanel. Your hosting provider can also pin the version of a service, a new tag then has no effect for that service.

After confirmation:

- The new tag is saved to the service's image variable in `.env`.
- A service that was running is stopped and started again on the new version. The new image is pulled first, so this can take a minute.
- A service that was stopped stays stopped, and runs on the new version the next time it starts.

> ⚠️ Make sure the new tag is compatible with your current configuration and data to avoid service disruption. For example a newer major version of a database may not start on data created by an older one.
