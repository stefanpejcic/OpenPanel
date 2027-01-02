---
sidebar_position: 2
---

# Add servers

On the master open **Dashboard > Multi-server** and click **Add server**. Choose **New server** for an empty VPS, or **Existing server** for one that already runs OpenPanel.

![The Add a server window with the install command for a new server](/img/openadmin-screenshots/multi-server/add-server.png#gh-light-mode-only)
![The Add a server window with the install command for a new server](/img/openadmin-screenshots/multi-server/add-server_dark.png#gh-dark-mode-only)

## Add an existing server

1. On the server you want to add, open **Dashboard > Multi-server** and click **Generate join code**. You can also run this over SSH:
   ```bash
   /usr/local/admin/openadmin-amd64 cluster-join-code
   ```
2. On the master click **Add server** and choose **Existing server**. Enter the address of its OpenAdmin (for example `https://203.0.113.10:2087`), paste the code, and give it a name if you don't want to use its hostname.

The code is valid for 30 minutes and works once. The first server you add makes the current server the master.

## Install a new server straight into the cluster

1. On the master click **Add server**, choose **New server** and click **Generate install command**.
2. Run the command on the new VPS, with your Enterprise key in place of `YOUR_ENTERPRISE_KEY`:
   ```bash
   bash <(curl -sSL https://openpanel.org) --key=YOUR_ENTERPRISE_KEY --join-cluster=opinvite-...
   ```

The window waits for the server and says when it joined. You can also close it, the server shows up in the list by itself.

When the installation finishes, the new server contacts the master, the master adds it as a slave and syncs its settings to it. A server added this way follows the master, so later changes on the master reach it within 5 minutes. The install output ends with the result, for example:

```
Added to stefan.openpanel.org as server2.example.com.
Settings synced: 21 setting(s) applied, 0 pinned and kept
```

Each install command adds one server and is valid for 24 hours. If joining fails, the installation itself still completes, and you can add the server with a join code afterwards.

The server is named after `--domain` when it's set, otherwise after its hostname. You can combine `--join-cluster` with the other [install options](/docs/articles/install-update/install).

## What the master needs

- The master calls the new server on its public IP and admin port, so that port must be open to the master.
- The new server must reach the master on its admin port.
