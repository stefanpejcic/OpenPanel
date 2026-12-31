---
sidebar_label: "Disable Terminal within OpenPanel"
---

# How to Disable the Web Terminal for Hosting Users

If for some reason, you want to disable command-line access through **OpenPanel > Containers > Terminal** page, you can do that on your server.

There is no setting in OpenAdmin to do so, but you can manually create a file that will disable this feature:

1. Log in to the server as root via SSH.
2. Execute the following command:
   ```bash
   touch /etc/openpanel/disable_openpanel_terminal_ui
   ```

The Terminal page then says that the terminal is turned off. To show your own text there, write it to the file:

```bash
echo "The terminal is off during maintenance, back on Monday." > /etc/openpanel/disable_openpanel_terminal_ui
```

To turn the terminal on again, delete the file.
