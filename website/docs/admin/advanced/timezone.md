---
sidebar_position: 9
---

# Server time

Use the **Server > Server time** page to update the system-wide timezone for both the host operating system and the OpenPanel user interface.

Changing the timezone ensures that logs, scheduled tasks, and UI timestamps align with your desired regional time settings.

The page shows the time on the server now and its place on a map. Click another place on the map, or type a city (for example *Tbilisi*) and pick it from the list. You see what the time will be there and how much it changes, then click the button to save it. A message confirms the change, and errors are shown on the page.

![Server time page with the current timezone, the timezone search and the timezone list](/img/openadmin-screenshots/advanced/timezone-page.png#gh-light-mode-only)
![Server time page with the current timezone, the timezone search and the timezone list](/img/openadmin-screenshots/advanced/timezone-page_dark.png#gh-dark-mode-only)

:::info
After changing timezone, we recommend to restart the server or at least the OpenAdmin and Cron services: `systemctl restart admin cron`.
:::
