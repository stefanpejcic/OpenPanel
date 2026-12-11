---
sidebar_position: 1
---

# Web Server Settings

The **Web server config > Server settings** page enables OpenPanel users to edit the primary webserver configuration file directly using a text editor. Above the editor it shows the **Config file:**, the web server **Version:** and **Uptime:**.

![Web server configuration editor with the Restore Default and Save Changes buttons](/img/openpanel-screenshots/advanced/webserver_settings-editor.png#gh-light-mode-only)
![Web server configuration editor with the Restore Default and Save Changes buttons](/img/openpanel-screenshots/advanced/webserver_settings-editor_dark.png#gh-dark-mode-only)

These settings are **global** and apply to **all domains** (i.e., affect the virtual hosts configuration).

> ⚠️ **Important:** Always create a backup of the configuration file before making any changes.

- For **Apache**, you can edit the `httpd.conf` file.  
- For **Nginx** and **OpenResty**, you can edit the `nginx.conf` file.
- For **OpenLiteSpeed**, you can edit the `openlitespeed.conf` file.
- For **LiteSpeed**, you can edit the `litespeed.conf` file, an Apache style config LiteSpeed reads.

After making your changes, click **Save changes** to write the file. If the webserver container is running, the new configuration is tested before it is applied - if it fails the syntax check, the previous content is restored and the save is rejected. When the configuration is valid (or the container isn't running), the file is saved and the webserver container is restarted automatically.

Click **Test config** to check the current file without saving it. The result shows **Syntax OK** or **Config test failed** with the errors, a link to the line with the error, and when the error is in a domain's file, a link to open that domain's VirtualHost file. If a save is rejected, the page says *Not saved* with what the config test reported.

If a default configuration template is available for your webserver, a **Restore default** button is also shown, letting you overwrite the current file with the stock configuration and restart the service.

:::tip Unsaved changes
Unsaved edits in this editor are kept as a copy in your browser. If you leave the page, close the tab or the save fails, the next time you open the editor a notice shows when that copy was made, with three options:

- **View changes** shows what's different from the saved file, line by line.
- **Restore** puts the copy back in the editor, then you can save it.
- **Discard** deletes the copy.

The copy stays only in that browser and is removed once the file is saved. Leaving the page with unsaved edits also asks you to confirm first.
:::

## LiteSpeed license

When your web server is **LiteSpeed**, the page also shows its license above the editor: a trial license with the days it has left, or your serial number.

- To use your own license, enter the serial number and click **Save serial**. It's registered with LiteSpeed and the web server restarts with it. If LiteSpeed can't register it, the error is shown and the serial number stays saved, so LiteSpeed won't start with the trial again.
- To remove your serial number and go back to a trial license, click **Use trial**.
